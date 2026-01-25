import { z } from "zod";
import { UserService } from "../../domain/services/UserService.js";
import { DomainError } from "../../domain/errors/DomainError.js";
import { UserFields } from "../../domain/ports/BitrixGateway.js";
import { ToolDefinition } from "../../mcp/registry/tools.js";
import { McpError, jsonRpcErrorCodes } from "../../mcp/protocol/errors.js";
import { mapDomainError } from "./mapDomainError.js";

const inputSchema = z.object({});

export const getUserFieldsTool = (service: UserService): ToolDefinition => {
  return {
    name: "get_user_fields",
    description: "Returns available user fields",
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false
    },
    handler: async (input: unknown): Promise<{ fields: UserFields }> => {
      const parsed = inputSchema.safeParse(input ?? {});
      if (!parsed.success) {
        throw new McpError(jsonRpcErrorCodes.invalidParams, "Invalid params", {
          issues: parsed.error.issues
        });
      }
      try {
        const fields = await service.getUserFields();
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
