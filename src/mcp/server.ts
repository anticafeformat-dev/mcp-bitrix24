import { StdioTransport } from "./transport/stdio.js";
import { ToolRegistry, ToolDefinition } from "./registry/tools.js";
import { McpError, jsonRpcErrorCodes } from "./protocol/errors.js";
import { capabilities } from "./protocol/capabilities.js";
import { createInitializeResult } from "./protocol/handshake.js";

type JsonRpcId = string | number | null;

type JsonRpcRequest = {
  jsonrpc: "2.0";
  method: string;
  params?: unknown;
  id?: JsonRpcId;
};

type JsonRpcResponse = {
  jsonrpc: "2.0";
  id: JsonRpcId;
  result?: unknown;
  error?: {
    code: number;
    message: string;
    data?: unknown;
  };
};

export class McpServer {
  private readonly transport: StdioTransport;
  private readonly tools: ToolRegistry;

  public constructor(transport: StdioTransport, tools: ToolRegistry) {
    this.transport = transport;
    this.tools = tools;
  }

  public start(): void {
    this.transport.start((line: string) => {
      void this.handleLine(line);
    });
  }

  private async handleLine(line: string): Promise<void> {
    if (line.trim() === "") {
      return;
    }
    let message: unknown;
    try {
      message = JSON.parse(line) as unknown;
    } catch (error: unknown) {
      this.sendError(null, new McpError(jsonRpcErrorCodes.parseError, "Parse error"));
      return;
    }
    await this.handleMessage(message);
  }

  private async handleMessage(message: unknown): Promise<void> {
    if (!this.isObject(message)) {
      this.sendError(null, new McpError(jsonRpcErrorCodes.invalidRequest, "Invalid Request"));
      return;
    }
    const request = message as Record<string, unknown>;
    if (request.jsonrpc !== "2.0" || typeof request.method !== "string") {
      this.sendError(null, new McpError(jsonRpcErrorCodes.invalidRequest, "Invalid Request"));
      return;
    }
    const idInfo = this.extractId(request);
    if (idInfo.invalid) {
      this.sendError(null, new McpError(jsonRpcErrorCodes.invalidRequest, "Invalid Request"));
      return;
    }
    const id: JsonRpcId | undefined = idInfo.id;
    const isNotification: boolean = typeof id === "undefined";
    try {
      const result: unknown = await this.routeRequest(request as JsonRpcRequest);
      if (!isNotification) {
        this.sendResult(id ?? null, result);
      }
    } catch (error: unknown) {
      if (isNotification) {
        return;
      }
      if (error instanceof McpError) {
        this.sendError(id ?? null, error);
        return;
      }
      this.sendError(id ?? null, new McpError(jsonRpcErrorCodes.internalError, "Internal error"));
    }
  }

  private async routeRequest(request: JsonRpcRequest): Promise<unknown> {
    if (request.method === "initialize") {
      return createInitializeResult({ name: "mcp-bitrix24", version: "0.1.0" }, capabilities);
    }
    if (request.method === "tools/list") {
      return { tools: this.listTools() };
    }
    if (request.method === "tools/call") {
      return this.callTool(request.params);
    }
    throw new McpError(jsonRpcErrorCodes.methodNotFound, "Method not found");
  }

  private listTools(): { name: string; description: string; inputSchema: unknown }[] {
    return this.tools.list().map((tool: ToolDefinition) => ({
      name: tool.name,
      description: tool.description,
      inputSchema: tool.inputSchema
    }));
  }

  private async callTool(params: unknown): Promise<unknown> {
    if (!this.isObject(params)) {
      throw new McpError(jsonRpcErrorCodes.invalidParams, "Invalid params");
    }
    const record = params as Record<string, unknown>;
    const name = record.name;
    if (typeof name !== "string") {
      throw new McpError(jsonRpcErrorCodes.invalidParams, "Invalid params");
    }
    const tool: ToolDefinition | undefined = this.tools.get(name);
    if (!tool) {
      throw new McpError(jsonRpcErrorCodes.invalidParams, "Unknown tool", { name });
    }
    const args: unknown = record.arguments ?? {};
    const result: unknown = await tool.handler(args);
    return {
      content: [{ type: "text", text: JSON.stringify(result) }]
    };
  }

  private sendResult(id: JsonRpcId, result: unknown): void {
    const response: JsonRpcResponse = {
      jsonrpc: "2.0",
      id,
      result
    };
    this.transport.send(response);
  }

  private sendError(id: JsonRpcId, error: McpError): void {
    const response: JsonRpcResponse = {
      jsonrpc: "2.0",
      id,
      error: {
        code: error.code,
        message: error.message,
        data: error.data ?? undefined
      }
    };
    this.transport.send(response);
  }

  private isObject(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null;
  }

  private extractId(message: Record<string, unknown>): { id?: JsonRpcId; invalid: boolean } {
    if (!("id" in message)) {
      return { invalid: false };
    }
    const idValue: unknown = message.id;
    if (idValue === null || typeof idValue === "string" || typeof idValue === "number") {
      return { id: idValue, invalid: false };
    }
    return { invalid: true };
  }
}
