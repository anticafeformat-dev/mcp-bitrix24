export type McpErrorData = Record<string, unknown> | null | undefined;

export class McpError extends Error {
  public readonly code: number;
  public readonly data?: McpErrorData;

  public constructor(code: number, message: string, data?: McpErrorData) {
    super(message);
    this.code = code;
    this.data = data;
  }
}

export const jsonRpcErrorCodes = {
  parseError: -32700,
  invalidRequest: -32600,
  methodNotFound: -32601,
  invalidParams: -32602,
  internalError: -32603,
  serverError: -32000
} as const;
