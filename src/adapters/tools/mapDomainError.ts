import { DomainError, DomainErrorCode } from "../../domain/errors/DomainError.js";
import { McpError, jsonRpcErrorCodes } from "../../mcp/protocol/errors.js";

const codeMap: Record<DomainErrorCode, number> = {
  UPSTREAM_ERROR: -32001,
  RATE_LIMIT: -32002,
  NETWORK_ERROR: -32003,
  INVALID_RESPONSE: -32004,
  UNAUTHORIZED: -32005,
  FORBIDDEN: -32006
};

export const mapDomainError = (error: DomainError): McpError => {
  const code: number = codeMap[error.code] ?? jsonRpcErrorCodes.serverError;
  const data: Record<string, unknown> | undefined = error.data
    ? { ...error.data, domainCode: error.code }
    : { domainCode: error.code };
  return new McpError(code, error.message, data);
};
