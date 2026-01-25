import { z } from "zod";
import { TaskService } from "../../domain/services/TaskService.js";
import { DomainError } from "../../domain/errors/DomainError.js";
import { Task } from "../../domain/entities/Task.js";
import { ToolDefinition } from "../../mcp/registry/tools.js";
import { McpError, jsonRpcErrorCodes } from "../../mcp/protocol/errors.js";
import { mapDomainError } from "./mapDomainError.js";

const inputSchema = z.object({
  responsible_id: z.number().int().optional(),
  group_id: z.number().int().optional(),
  start: z.number().int().nonnegative().optional(),
  limit: z.number().int().positive().optional()
});

export const listTasksTool = (service: TaskService): ToolDefinition => {
  return {
    name: "list_tasks",
    description: "Lists tasks with basic filtering",
    inputSchema: {
      type: "object",
      properties: {
        responsible_id: { type: "number" },
        group_id: { type: "number" },
        start: { type: "number" },
        limit: { type: "number" }
      },
      additionalProperties: false
    },
    handler: async (input: unknown): Promise<{ tasks: { id: number; title: string; status: string }[] }> => {
      const parsed = inputSchema.safeParse(input ?? {});
      if (!parsed.success) {
        throw new McpError(jsonRpcErrorCodes.invalidParams, "Invalid params", {
          issues: parsed.error.issues
        });
      }
      try {
        const tasks = await service.listTasks({
          responsibleId: parsed.data.responsible_id,
          groupId: parsed.data.group_id,
          start: parsed.data.start,
          limit: parsed.data.limit
        });
        return {
          tasks: tasks.map((task: Task) => ({
            id: task.id,
            title: task.title,
            status: task.status
          }))
        };
      } catch (error: unknown) {
        if (error instanceof DomainError) {
          throw mapDomainError(error);
        }
        throw new McpError(jsonRpcErrorCodes.internalError, "Internal error");
      }
    }
  };
};
