import { z } from "zod";
import { TaskService } from "../../domain/services/TaskService.js";
import { DomainError } from "../../domain/errors/DomainError.js";
import { TaskFields } from "../../domain/ports/BitrixGateway.js";
import { ToolDefinition } from "../../mcp/registry/tools.js";
import { McpError, jsonRpcErrorCodes } from "../../mcp/protocol/errors.js";
import { mapDomainError } from "./mapDomainError.js";

const inputSchema = z.object({});

export const getTaskFieldsTool = (service: TaskService): ToolDefinition => {
  return {
    name: "get_task_fields",
    description: "Returns available task fields (standard and custom)",
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false
    },
    handler: async (input: unknown): Promise<{ fields: TaskFields }> => {
      const parsed = inputSchema.safeParse(input ?? {});
      if (!parsed.success) {
        throw new McpError(jsonRpcErrorCodes.invalidParams, "Invalid params", {
          issues: parsed.error.issues
        });
      }
      try {
        const fields = await service.getTaskFields();
        return { fields };
      } catch (error: unknown) {
        if (error instanceof DomainError) {
          throw mapDomainError(error);
        }
        throw new McpError(jsonRpcErrorCodes.internalError, "Internal error");
      }
    }
  };
};
