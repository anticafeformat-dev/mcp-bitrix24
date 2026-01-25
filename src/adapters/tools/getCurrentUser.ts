import { z } from "zod";
import { UserService } from "../../domain/services/UserService.js";
import { DomainError } from "../../domain/errors/DomainError.js";
import { User } from "../../domain/entities/User.js";
import { ToolDefinition } from "../../mcp/registry/tools.js";
import { McpError, jsonRpcErrorCodes } from "../../mcp/protocol/errors.js";
import { mapDomainError } from "./mapDomainError.js";

const inputSchema = z.object({});

export const getCurrentUserTool = (service: UserService): ToolDefinition => {
  return {
    name: "get_current_user",
    description: "Returns current user info",
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false
    },
    handler: async (input: unknown): Promise<{ user: { id: number; name: string; last_name: string; email?: string; active: boolean } }> => {
      const parsed = inputSchema.safeParse(input ?? {});
      if (!parsed.success) {
        throw new McpError(jsonRpcErrorCodes.invalidParams, "Invalid params", {
          issues: parsed.error.issues
        });
      }
      try {
        const user = await service.getCurrentUser();
        return {
          user: {
            id: user.id,
            name: user.name,
            last_name: user.lastName,
            email: user.email,
            active: user.active
          }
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
