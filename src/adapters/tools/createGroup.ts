import { z } from "zod";
import { GroupService } from "../../domain/services/GroupService.js";
import { DomainError } from "../../domain/errors/DomainError.js";
import { ToolDefinition } from "../../mcp/registry/tools.js";
import { McpError, jsonRpcErrorCodes } from "../../mcp/protocol/errors.js";
import { mapDomainError } from "./mapDomainError.js";

const inputSchema = z.object({
  name: z.string().min(1),
  description: z.string().optional()
});

export const createGroupTool = (service: GroupService): ToolDefinition => {
  return {
    name: "create_group",
    description: "Creates a workgroup",
    inputSchema: {
      type: "object",
      properties: {
        name: { type: "string" },
        description: { type: "string" }
      },
      required: ["name"],
      additionalProperties: false
    },
    handler: async (input: unknown): Promise<{ group_id: number }> => {
      const parsed = inputSchema.safeParse(input);
      if (!parsed.success) {
        throw new McpError(jsonRpcErrorCodes.invalidParams, "Invalid params", {
          issues: parsed.error.issues
        });
      }
      try {
        const groupId: number = await service.createGroup({
          name: parsed.data.name,
          description: parsed.data.description
        });
        return { group_id: groupId };
      } catch (error: unknown) {
        if (error instanceof DomainError) {
          throw mapDomainError(error);
        }
        throw new McpError(jsonRpcErrorCodes.internalError, "Internal error");
      }
    }
  };
};
