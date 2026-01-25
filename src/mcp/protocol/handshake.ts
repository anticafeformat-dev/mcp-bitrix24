import { Capabilities } from "./capabilities.js";

export type ServerInfo = {
  name: string;
  version: string;
};

export type InitializeResult = {
  protocolVersion: string;
  serverInfo: ServerInfo;
  capabilities: Capabilities;
};

export const protocolVersion: string = "2024-11-05";

export const createInitializeResult = (serverInfo: ServerInfo, caps: Capabilities): InitializeResult => {
  return {
    protocolVersion,
    serverInfo,
    capabilities: caps
  };
};
