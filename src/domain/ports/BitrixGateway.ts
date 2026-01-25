import { Group } from "../entities/Group.js";
import { Task } from "../entities/Task.js";
import { TaskHistoryItem } from "../entities/TaskHistory.js";
import { User } from "../entities/User.js";

export type CreateTaskInput = {
  title: string;
  description?: string;
  responsibleId?: number;
  groupId?: number;
  fields?: Record<string, unknown>;
};

export type UpdateTaskInput = {
  taskId: number;
  title?: string;
  description?: string;
  responsibleId?: number;
  groupId?: number;
};

export type CloseTaskInput = {
  taskId: number;
};

export type ReopenTaskInput = {
  taskId: number;
};

export type ListTasksInput = {
  responsibleId?: number;
  groupId?: number;
  start?: number;
  limit?: number;
};

export type ListTaskHistoryInput = {
  taskId: number;
  filter?: Record<string, unknown>;
  order?: Record<string, unknown>;
};

export type CreateGroupInput = {
  name: string;
  description?: string;
};

export type ListGroupsInput = {
  limit?: number;
};

export type ListUsersInput = {
  filter?: Record<string, unknown>;
  sort?: string;
  order?: "ASC" | "DESC";
  adminMode?: boolean;
  start?: number;
  limit?: number;
};

export type TaskFieldDefinition = Record<string, unknown>;
export type TaskFields = Record<string, TaskFieldDefinition>;
export type UserFields = Record<string, string>;

export interface BitrixGateway {
  getTaskFields(): Promise<TaskFields>;
  getUserFields(): Promise<UserFields>;
  getCurrentUser(): Promise<User>;
  createTask(input: CreateTaskInput): Promise<number>;
  updateTask(input: UpdateTaskInput): Promise<number>;
  closeTask(input: CloseTaskInput): Promise<number>;
  reopenTask(input: ReopenTaskInput): Promise<number>;
  listTasks(input: ListTasksInput): Promise<Task[]>;
  listTaskHistory(input: ListTaskHistoryInput): Promise<TaskHistoryItem[]>;
  listUsers(input: ListUsersInput): Promise<User[]>;
  createGroup(input: CreateGroupInput): Promise<number>;
  listGroups(input: ListGroupsInput): Promise<Group[]>;
}
