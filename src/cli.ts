#!/usr/bin/env node
import { StdioTransport } from "./mcp/transport/stdio.js";
import { McpServer } from "./mcp/server.js";
import { ToolRegistry } from "./mcp/registry/tools.js";
import { TaskService } from "./domain/services/TaskService.js";
import { GroupService } from "./domain/services/GroupService.js";
import { UserService } from "./domain/services/UserService.js";
import { BitrixClient } from "./infrastructure/bitrix/BitrixClient.js";
import { getWebhookUrl } from "./infrastructure/bitrix/Auth.js";
import { createTaskTool } from "./adapters/tools/createTask.js";
import { listTasksTool } from "./adapters/tools/listTasks.js";
import { createGroupTool } from "./adapters/tools/createGroup.js";
import { listGroupsTool } from "./adapters/tools/listGroups.js";
import { updateTaskTool } from "./adapters/tools/updateTask.js";
import { closeTaskTool } from "./adapters/tools/closeTask.js";
import { reopenTaskTool } from "./adapters/tools/reopenTask.js";
import { getTaskFieldsTool } from "./adapters/tools/getTaskFields.js";
import { listTaskHistoryTool } from "./adapters/tools/listTaskHistory.js";
import { listUsersTool } from "./adapters/tools/listUsers.js";
import { getUserFieldsTool } from "./adapters/tools/getUserFields.js";
import { getCurrentUserTool } from "./adapters/tools/getCurrentUser.js";

const main = async (): Promise<void> => {
  const webhookUrl: string = getWebhookUrl();
  const gateway = new BitrixClient(webhookUrl);
  const taskService = new TaskService(gateway);
  const groupService = new GroupService(gateway);
  const userService = new UserService(gateway);
  const registry = new ToolRegistry();
  registry.register(createTaskTool(taskService));
  registry.register(updateTaskTool(taskService));
  registry.register(closeTaskTool(taskService));
  registry.register(reopenTaskTool(taskService));
  registry.register(getTaskFieldsTool(taskService));
  registry.register(listTaskHistoryTool(taskService));
  registry.register(listTasksTool(taskService));
  registry.register(listUsersTool(userService));
  registry.register(getUserFieldsTool(userService));
  registry.register(getCurrentUserTool(userService));
  registry.register(createGroupTool(groupService));
  registry.register(listGroupsTool(groupService));
  const transport = new StdioTransport();
  const server = new McpServer(transport, registry);
  server.start();
};

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  process.stderr.write(`${message}\n`);
  process.exit(1);
});
