import { z } from "zod";
import { TaskService } from "../../domain/services/TaskService.js";
import { DomainError } from "../../domain/errors/DomainError.js";
import { ToolDefinition } from "../../mcp/registry/tools.js";
import { McpError, jsonRpcErrorCodes } from "../../mcp/protocol/errors.js";
import { mapDomainError } from "./mapDomainError.js";

const inputSchema = z.object({
  title: z.string().min(1),
  description: z.string().optional(),
  responsible_id: z.number().int().optional(),
  group_id: z.number().int().optional(),
  fields: z.record(z.unknown()).optional()
});

export const createTaskTool = (service: TaskService): ToolDefinition => {
  return {
    name: "create_task",
    description: "Creates a task in Bitrix24",
    inputSchema: {
      type: "object",
      properties: {
        title: { type: "string" },
        description: { type: "string" },
        responsible_id: { type: "number" },
        group_id: { type: "number" },
        fields: { type: "object", additionalProperties: true }
      },
      required: ["title"],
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
        if (parsed.data.fields) {
          const availableFields = await service.getTaskFields();
          const unknownFields = Object.keys(parsed.data.fields).filter(
            (field) => !(field in availableFields)
          );
          if (unknownFields.length > 0) {
            throw new McpError(jsonRpcErrorCodes.invalidParams, "Unknown task fields", {
              unknownFields
            });
          }
        }
        const taskId: number = await service.createTask({
          title: parsed.data.title,
          description: parsed.data.description,
          responsibleId: parsed.data.responsible_id,
          groupId: parsed.data.group_id,
          fields: parsed.data.fields
        });
        return { task_id: taskId };
      } catch (error: unknown) {
        if (error instanceof McpError) {
          throw error;
        }
        if (error instanceof DomainError) {
          throw mapDomainError(error);
        }
        throw new McpError(jsonRpcErrorCodes.internalError, "Internal error");
      }
    }
  };
};
