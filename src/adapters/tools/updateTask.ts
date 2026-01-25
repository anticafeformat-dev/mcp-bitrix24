import { z } from "zod";
import { TaskService } from "../../domain/services/TaskService.js";
import { DomainError } from "../../domain/errors/DomainError.js";
import { ToolDefinition } from "../../mcp/registry/tools.js";
import { McpError, jsonRpcErrorCodes } from "../../mcp/protocol/errors.js";
import { mapDomainError } from "./mapDomainError.js";

const inputSchema = z
  .object({
    task_id: z.number().int().positive(),
    title: z.string().min(1).optional(),
    description: z.string().optional(),
    responsible_id: z.number().int().optional(),
    group_id: z.number().int().optional()
  })
  .refine(
    (data) =>
      data.title !== undefined ||
      data.description !== undefined ||
      data.responsible_id !== undefined ||
      data.group_id !== undefined,
    {
      message: "At least one field must be provided"
    }
  );

export const updateTaskTool = (service: TaskService): ToolDefinition => {
  return {
    name: "update_task",
    description: "Updates a task in Bitrix24",
    inputSchema: {
      type: "object",
      properties: {
        task_id: { type: "number" },
        title: { type: "string" },
        description: { type: "string" },
        responsible_id: { type: "number" },
        group_id: { type: "number" }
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
        const taskId: number = await service.updateTask({
          taskId: parsed.data.task_id,
          title: parsed.data.title,
          description: parsed.data.description,
          responsibleId: parsed.data.responsible_id,
          groupId: parsed.data.group_id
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
