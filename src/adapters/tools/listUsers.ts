import { z } from "zod";
import { UserService } from "../../domain/services/UserService.js";
import { DomainError } from "../../domain/errors/DomainError.js";
import { User } from "../../domain/entities/User.js";
import { ToolDefinition } from "../../mcp/registry/tools.js";
import { McpError, jsonRpcErrorCodes } from "../../mcp/protocol/errors.js";
import { mapDomainError } from "./mapDomainError.js";

const inputSchema = z.object({
  sort: z.string().min(1).optional(),
  order: z.enum(["ASC", "DESC"]).optional(),
  filter: z.record(z.unknown()).optional(),
  admin_mode: z.boolean().optional(),
  start: z.number().int().nonnegative().optional(),
  limit: z.number().int().positive().optional()
});

export const listUsersTool = (service: UserService): ToolDefinition => {
  return {
    name: "list_users",
    description: "Lists users with optional filtering",
    inputSchema: {
      type: "object",
      properties: {
        sort: { type: "string" },
        order: { type: "string" },
        filter: { type: "object", additionalProperties: true },
        admin_mode: { type: "boolean" },
        start: { type: "number" },
        limit: { type: "number" }
      },
      additionalProperties: false
    },
    handler: async (input: unknown): Promise<{ users: { id: number; name: string; last_name: string; email?: string; active: boolean }[] }> => {
      const parsed = inputSchema.safeParse(input ?? {});
      if (!parsed.success) {
        throw new McpError(jsonRpcErrorCodes.invalidParams, "Invalid params", {
          issues: parsed.error.issues
        });
      }
      try {
        const users = await service.listUsers({
          sort: parsed.data.sort,
          order: parsed.data.order,
          filter: parsed.data.filter,
          adminMode: parsed.data.admin_mode,
          start: parsed.data.start,
          limit: parsed.data.limit
        });
        return {
          users: users.map((user: User) => ({
            id: user.id,
            name: user.name,
            last_name: user.lastName,
            email: user.email,
            active: user.active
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
