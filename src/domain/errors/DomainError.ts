export type DomainErrorCode =
  | "UPSTREAM_ERROR"
  | "RATE_LIMIT"
  | "NETWORK_ERROR"
  | "INVALID_RESPONSE"
  | "UNAUTHORIZED"
  | "FORBIDDEN";

export class DomainError extends Error {
  public readonly code: DomainErrorCode;
  public readonly data?: Record<string, unknown>;

  public constructor(code: DomainErrorCode, message: string, data?: Record<string, unknown>) {
    super(message);
    this.code = code;
    this.data = data;
  }
}
