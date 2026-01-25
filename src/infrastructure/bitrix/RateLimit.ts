export const getRetryDelayMs = (
  status: number,
  errorCode: string | null,
  headers: Headers
): number | null => {
  const retryAfter: string | null = headers.get("retry-after");
  if (retryAfter) {
    const seconds: number = Number(retryAfter);
    if (!Number.isNaN(seconds) && seconds >= 0) {
      return Math.round(seconds * 1000);
    }
  }
  if (status === 429) {
    return 1000;
  }
  if (errorCode === "QUERY_LIMIT_EXCEEDED") {
    return 1000;
  }
  if (status >= 500 && status <= 599) {
    return 500;
  }
  return null;
};
