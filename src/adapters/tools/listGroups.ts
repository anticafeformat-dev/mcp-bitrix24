import { z } from "zod";
import { GroupService } from "../../domain/services/GroupService.js";
import { DomainError } from "../../domain/errors/DomainError.js";
import { Group } from "../../domain/entities/Group.js";
import { ToolDefinition } from "../../mcp/registry/tools.js";
import { McpError, jsonRpcErrorCodes } from "../../mcp/protocol/errors.js";
import { mapDomainError } from "./mapDomainError.js";

const inputSchema = z.object({
  limit: z.number().int().positive().optional()
});

export const listGroupsTool = (service: GroupService): ToolDefinition => {
  return {
    name: "list_groups",
    description: "Lists workgroups",
    inputSchema: {
      type: "object",
      properties: {
        limit: { type: "number" }
      },
      additionalProperties: false
    },
    handler: async (input: unknown): Promise<{ groups: { id: number; name: string }[] }> => {
      const parsed = inputSchema.safeParse(input ?? {});
      if (!parsed.success) {
        throw new McpError(jsonRpcErrorCodes.invalidParams, "Invalid params", {
          issues: parsed.error.issues
        });
      }
      try {
        const groups = await service.listGroups({
          limit: parsed.data.limit
        });
        return {
          groups: groups.map((group: Group) => ({
            id: group.id,
            name: group.name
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
