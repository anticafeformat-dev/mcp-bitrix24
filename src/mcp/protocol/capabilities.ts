export type Capabilities = {
  tools?: Record<string, never>;
  resources?: Record<string, never>;
  prompts?: Record<string, never>;
};

export const capabilities: Capabilities = {
  tools: {}
};
