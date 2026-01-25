import { z } from "zod";
import { TaskService } from "../../domain/services/TaskService.js";
import { TaskHistoryItem } from "../../domain/entities/TaskHistory.js";
import { DomainError } from "../../domain/errors/DomainError.js";
import { ToolDefinition } from "../../mcp/registry/tools.js";
import { McpError, jsonRpcErrorCodes } from "../../mcp/protocol/errors.js";
import { mapDomainError } from "./mapDomainError.js";

const inputSchema = z.object({
  task_id: z.number().int().positive(),
  filter: z.record(z.unknown()).optional(),
  order: z.record(z.unknown()).optional()
});

export const listTaskHistoryTool = (service: TaskService): ToolDefinition => {
  return {
    name: "list_task_history",
    description: "Lists task history events",
    inputSchema: {
      type: "object",
      properties: {
        task_id: { type: "number" },
        filter: { type: "object", additionalProperties: true },
        order: { type: "object", additionalProperties: true }
      },
      required: ["task_id"],
      additionalProperties: false
    },
    handler: async (input: unknown): Promise<{ list: TaskHistoryItem[] }> => {
      const parsed = inputSchema.safeParse(input);
      if (!parsed.success) {
        throw new McpError(jsonRpcErrorCodes.invalidParams, "Invalid params", {
          issues: parsed.error.issues
        });
      }
      try {
        const list = await service.listTaskHistory({
          taskId: parsed.data.task_id,
          filter: parsed.data.filter,
          order: parsed.data.order
        });
        return { list };
      } catch (error: unknown) {
        if (error instanceof DomainError) {
          throw mapDomainError(error);
        }
        throw new McpError(jsonRpcErrorCodes.internalError, "Internal error");
      }
    }
  };
};
