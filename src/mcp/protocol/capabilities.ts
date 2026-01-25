export type Capabilities = {
  tools: boolean;
  resources: boolean;
  prompts: boolean;
};

export const capabilities: Capabilities = {
  tools: true,
  resources: false,
  prompts: false
};
