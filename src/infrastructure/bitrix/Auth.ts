import { DomainError } from "../../domain/errors/DomainError.js";

export const getWebhookUrl = (): string => {
  const rawUrl: string | undefined = process.env.BITRIX24_WEBHOOK_URL;
  if (!rawUrl || rawUrl.trim() === "") {
    throw new DomainError("UNAUTHORIZED", "Missing BITRIX24_WEBHOOK_URL");
  }
  const trimmed: string = rawUrl.trim();
  return trimmed.endsWith("/") ? trimmed : `${trimmed}/`;
};
