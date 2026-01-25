import { z } from "zod";
import { TaskService } from "../../domain/services/TaskService.js";
import { DomainError } from "../../domain/errors/DomainError.js";
import { ToolDefinition } from "../../mcp/registry/tools.js";
import { McpError, jsonRpcErrorCodes } from "../../mcp/protocol/errors.js";
import { mapDomainError } from "./mapDomainError.js";

const inputSchema = z.object({
  task_id: z.number().int().positive()
});

export const closeTaskTool = (service: TaskService): ToolDefinition => {
  return {
    name: "close_task",
    description: "Closes a task in Bitrix24",
    inputSchema: {
      type: "object",
      properties: {
        task_id: { type: "number" }
      },
      required: ["task_id"],
      additionalProperties: false
    },
    handler: async (input: unknown): Promise<{ task_id: number }> => {
      const parsed = inputSchema.safeParse(input);
      if (!parsed.success) {
        throw new McpError(jsonRpcErrorCodes.invalidParams, "Invalid params", {
          issues: parsed.error.issues
        });
      }
      try {
        const taskId: number = await service.closeTask({
          taskId: parsed.data.task_id
        });
        return { task_id: taskId };
      } catch (error: unknown) {
        if (error instanceof DomainError) {
          throw mapDomainError(error);
        }
        throw new McpError(jsonRpcErrorCodes.internalError, "Internal error");
      }
    }
  };
};
