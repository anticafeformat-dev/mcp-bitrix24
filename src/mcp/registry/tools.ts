export type JsonSchema = {
  type: string;
  properties?: Record<string, JsonSchema>;
  items?: JsonSchema;
  required?: string[];
  additionalProperties?: boolean;
};

export type ToolDefinition = {
  name: string;
  description: string;
  inputSchema: JsonSchema;
  handler: (input: unknown) => Promise<unknown>;
};

export class ToolRegistry {
  private readonly tools: Map<string, ToolDefinition>;

  public constructor() {
    this.tools = new Map<string, ToolDefinition>();
  }

  public register(tool: ToolDefinition): void {
    this.tools.set(tool.name, tool);
  }

  public list(): ToolDefinition[] {
    return Array.from(this.tools.values());
  }

  public get(name: string): ToolDefinition | undefined {
    return this.tools.get(name);
  }
}
