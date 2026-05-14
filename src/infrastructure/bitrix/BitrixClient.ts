import {
  BitrixGateway,
  CloseTaskInput,
  CreateGroupInput,
  CreateTaskInput,
  GetTaskInput,
  ListGroupsInput,
  ListTaskHistoryInput,
  ListTasksInput,
  ListUsersInput,
  ReopenTaskInput,
  TaskFields,
  UserFields,
  UpdateTaskInput
} from "../../domain/ports/BitrixGateway.js";
import { Group } from "../../domain/entities/Group.js";
import { Task } from "../../domain/entities/Task.js";
import { TaskHistoryItem, TaskHistoryUser, TaskHistoryValue } from "../../domain/entities/TaskHistory.js";
import { User } from "../../domain/entities/User.js";
import { DomainError } from "../../domain/errors/DomainError.js";
import { getRetryDelayMs } from "./RateLimit.js";

type BitrixErrorResponse = {
  error: string;
  error_description?: string;
  error_trace?: string;
};

type BitrixSuccessResponse<T> = {
  result: T;
  total?: number;
  time?: unknown;
};

type BitrixResponse<T> = BitrixSuccessResponse<T> | BitrixErrorResponse;

export class BitrixClient implements BitrixGateway {
  private readonly webhookUrl: string;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;

  public constructor(webhookUrl: string, maxRetries: number = 3, baseDelayMs: number = 300) {
    this.webhookUrl = webhookUrl;
    this.maxRetries = maxRetries;
    this.baseDelayMs = baseDelayMs;
  }

  public async createTask(input: CreateTaskInput): Promise<number> {
    const fields: Record<string, unknown> = {
      ...(input.fields ? { ...input.fields } : {}),
      TITLE: input.title
    };
    if (input.description) {
      fields.DESCRIPTION = input.description;
    }
    if (input.responsibleId !== undefined) {
      fields.RESPONSIBLE_ID = input.responsibleId;
    }
    if (input.groupId !== undefined) {
      fields.GROUP_ID = input.groupId;
    }
    const result: unknown = await this.callApi<unknown>("tasks.task.add", { fields });
    return this.parseTaskId(result);
  }

  public async getTaskFields(): Promise<TaskFields> {
    const result: unknown = await this.callApi<unknown>("tasks.task.getFields", {});
    return this.parseTaskFields(result);
  }

  public async getUserFields(): Promise<UserFields> {
    const result: unknown = await this.callApi<unknown>("user.fields", {});
    return this.parseUserFields(result);
  }

  public async getCurrentUser(): Promise<User> {
    const result: unknown = await this.callApi<unknown>("user.current", {});
    return this.parseUser(result);
  }

  public async updateTask(input: UpdateTaskInput): Promise<number> {
    const fields: Record<string, unknown> = {};
    if (input.title !== undefined) {
      fields.TITLE = input.title;
    }
    if (input.description !== undefined) {
      fields.DESCRIPTION = input.description;
    }
    if (input.responsibleId !== undefined) {
      fields.RESPONSIBLE_ID = input.responsibleId;
    }
    if (input.groupId !== undefined) {
      fields.GROUP_ID = input.groupId;
    }
    const result: unknown = await this.callApi<unknown>("tasks.task.update", {
      taskId: input.taskId,
      fields
    });
    return this.parseTaskActionResult(result, "update", input.taskId);
  }

  public async closeTask(input: CloseTaskInput): Promise<number> {
    const result: unknown = await this.callApi<unknown>("tasks.task.complete", {
      taskId: input.taskId
    });
    return this.parseTaskActionResult(result, "close", input.taskId);
  }

  public async reopenTask(input: ReopenTaskInput): Promise<number> {
    const result: unknown = await this.callApi<unknown>("tasks.task.renew", {
      taskId: input.taskId
    });
    return this.parseTaskActionResult(result, "reopen", input.taskId);
  }

  public async listTasks(input: ListTasksInput): Promise<Task[]> {
    const filter: Record<string, unknown> = {};
    if (input.responsibleId !== undefined) {
      filter.RESPONSIBLE_ID = input.responsibleId;
    }
    if (input.groupId !== undefined) {
      filter.GROUP_ID = input.groupId;
    }
    const params: Record<string, unknown> = {
      filter,
      select: [
        "ID",
        "TITLE",
        "STATUS",
        "DEADLINE",
        "RESPONSIBLE_ID",
        "GROUP_ID",
        "CREATED_DATE",
        "CLOSED_DATE",
        "PRIORITY",
        "DESCRIPTION"
      ]
    };
    if (input.start !== undefined) {
      params.start = input.start;
    }
    const result: unknown = await this.callApi<unknown>("tasks.task.list", params);
    return this.parseTaskList(result, input.start, input.limit);
  }

  public async getTask(input: GetTaskInput): Promise<Task> {
    const result: unknown = await this.callApi<unknown>("tasks.task.get", { taskId: input.taskId });
    return this.parseTaskGet(result);
  }

  public async listTaskHistory(input: ListTaskHistoryInput): Promise<TaskHistoryItem[]> {
    const params: Record<string, unknown> = {
      taskId: input.taskId
    };
    if (input.filter) {
      params.filter = input.filter;
    }
    if (input.order) {
      params.order = input.order;
    }
    const result: unknown = await this.callApi<unknown>("tasks.task.history.list", params);
    return this.parseTaskHistoryList(result);
  }

  public async listUsers(input: ListUsersInput): Promise<User[]> {
    const params: Record<string, unknown> = {
      FILTER: input.filter ?? {}
    };
    if (input.sort) {
      params.sort = input.sort;
    }
    if (input.order) {
      params.order = input.order;
    }
    if (input.adminMode !== undefined) {
      params.ADMIN_MODE = input.adminMode;
    }
    if (input.start !== undefined) {
      params.start = input.start;
    }
    const result: unknown = await this.callApi<unknown>("user.get", params);
    return this.parseUserList(result, input.limit);
  }

  public async createGroup(input: CreateGroupInput): Promise<number> {
    const fields: Record<string, unknown> = {
      NAME: input.name
    };
    if (input.description) {
      fields.DESCRIPTION = input.description;
    }
    const result: unknown = await this.callApi<unknown>("sonet_group.create", { fields });
    return this.parseGroupId(result);
  }

  public async listGroups(input: ListGroupsInput): Promise<Group[]> {
    const params: Record<string, unknown> = {
      FILTER: {}
    };
    if (input.limit !== undefined) {
      params.NAV_PARAMS = { nPageSize: input.limit };
    }
    const result: unknown = await this.callApi<unknown>("sonet_group.get", params);
    return this.parseGroupList(result, input.limit);
  }

  private async callApi<T>(method: string, params: Record<string, unknown>): Promise<T> {
    const url: string = new URL(`${method}.json`, this.webhookUrl).toString();
    return this.request<T>(url, params);
  }

  private async request<T>(url: string, params: Record<string, unknown>): Promise<T> {
    let lastError: unknown = null;
    for (let attempt: number = 0; attempt <= this.maxRetries; attempt += 1) {
      try {
        const response: Response = await fetch(url, {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify(params)
        });
        const bodyText: string = await response.text();
        const parsedBody: unknown = this.parseBody(bodyText);
        const errorCode: string | null = this.getErrorCode(parsedBody);
        const retryDelay: number | null = getRetryDelayMs(response.status, errorCode, response.headers);
        if (retryDelay !== null && attempt < this.maxRetries) {
          await this.sleep(retryDelay);
          continue;
        }
        if (!response.ok) {
          throw this.httpError(response.status, parsedBody);
        }
        if (this.isErrorResponse(parsedBody)) {
          throw this.bitrixError(parsedBody);
        }
        if (this.isSuccessResponse<T>(parsedBody)) {
          return parsedBody.result;
        }
        throw new DomainError("INVALID_RESPONSE", "Invalid response from Bitrix24");
      } catch (error: unknown) {
        if (error instanceof DomainError) {
          lastError = error;
          if (this.isRetryableDomainError(error) && attempt < this.maxRetries) {
            const delay: number = this.getBackoffDelay(attempt);
            await this.sleep(delay);
            continue;
          }
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          const delay: number = this.getBackoffDelay(attempt);
          await this.sleep(delay);
          continue;
        }
        throw new DomainError("NETWORK_ERROR", "Network error", { cause: this.serializeError(error) });
      }
    }
    throw new DomainError("NETWORK_ERROR", "Request failed", { cause: this.serializeError(lastError) });
  }

  private parseBody(bodyText: string): unknown {
    if (bodyText.trim() === "") {
      return null;
    }
    try {
      return JSON.parse(bodyText) as unknown;
    } catch (error: unknown) {
      throw new DomainError("INVALID_RESPONSE", "Invalid JSON from Bitrix24", {
        cause: this.serializeError(error)
      });
    }
  }

  private isErrorResponse(body: unknown): body is BitrixErrorResponse {
    if (!body || typeof body !== "object") {
      return false;
    }
    const record = body as Record<string, unknown>;
    return typeof record.error === "string";
  }

  private isSuccessResponse<T>(body: unknown): body is BitrixSuccessResponse<T> {
    if (!body || typeof body !== "object") {
      return false;
    }
    const record = body as Record<string, unknown>;
    return "result" in record;
  }

  private getErrorCode(body: unknown): string | null {
    if (!body || typeof body !== "object") {
      return null;
    }
    const record = body as Record<string, unknown>;
    if (typeof record.error === "string") {
      return record.error;
    }
    return null;
  }

  private httpError(status: number, body: unknown): DomainError {
    if (status === 401) {
      return new DomainError("UNAUTHORIZED", "Unauthorized", { status, body });
    }
    if (status === 403) {
      return new DomainError("FORBIDDEN", "Forbidden", { status, body });
    }
    if (status === 429) {
      return new DomainError("RATE_LIMIT", "Rate limit exceeded", { status, body });
    }
    if (status >= 500 && status <= 599) {
      return new DomainError("UPSTREAM_ERROR", "Upstream error", { status, body });
    }
    return new DomainError("UPSTREAM_ERROR", "Request failed", { status, body });
  }

  private bitrixError(body: BitrixErrorResponse): DomainError {
    if (body.error === "QUERY_LIMIT_EXCEEDED") {
      return new DomainError("RATE_LIMIT", body.error_description ?? "Rate limit exceeded", body);
    }
    return new DomainError("UPSTREAM_ERROR", body.error_description ?? body.error, body);
  }

  private isRetryableDomainError(error: DomainError): boolean {
    if (error.code === "RATE_LIMIT") {
      return true;
    }
    if (error.code === "NETWORK_ERROR") {
      return true;
    }
    if (error.code === "UPSTREAM_ERROR") {
      return true;
    }
    if (error.code === "INVALID_RESPONSE") {
      return false;
    }
    return false;
  }

  private getBackoffDelay(attempt: number): number {
    const multiplier: number = attempt + 1;
    return this.baseDelayMs * multiplier;
  }

  private async sleep(ms: number): Promise<void> {
    await new Promise<void>((resolve: () => void) => {
      setTimeout(resolve, ms);
    });
  }

  private parseTaskId(result: unknown): number {
    if (typeof result === "number") {
      return result;
    }
    if (typeof result === "string") {
      return this.toNumber(result, "task_id");
    }
    if (!result || typeof result !== "object") {
      throw new DomainError("INVALID_RESPONSE", "Invalid task response", { result });
    }
    const record = result as Record<string, unknown>;
    if (record.task && typeof record.task === "object") {
      const taskRecord = record.task as Record<string, unknown>;
      if ("id" in taskRecord) {
        return this.toNumber(taskRecord.id, "task_id");
      }
      if ("ID" in taskRecord) {
        return this.toNumber(taskRecord.ID, "task_id");
      }
    }
    if ("id" in record) {
      return this.toNumber(record.id, "task_id");
    }
    if ("ID" in record) {
      return this.toNumber(record.ID, "task_id");
    }
    if ("taskId" in record) {
      return this.toNumber(record.taskId, "task_id");
    }
    throw new DomainError("INVALID_RESPONSE", "Invalid task response", { result });
  }

  private parseGroupId(result: unknown): number {
    if (typeof result === "number") {
      return result;
    }
    if (typeof result === "string") {
      return this.toNumber(result, "group_id");
    }
    if (!result || typeof result !== "object") {
      throw new DomainError("INVALID_RESPONSE", "Invalid group response", { result });
    }
    const record = result as Record<string, unknown>;
    if ("id" in record) {
      return this.toNumber(record.id, "group_id");
    }
    if ("ID" in record) {
      return this.toNumber(record.ID, "group_id");
    }
    if ("GROUP_ID" in record) {
      return this.toNumber(record.GROUP_ID, "group_id");
    }
    throw new DomainError("INVALID_RESPONSE", "Invalid group response", { result });
  }

  private parseTaskActionResult(result: unknown, action: string, taskId: number): number {
    if (result === true || result === "true" || result === 1 || result === "1") {
      return taskId;
    }
    if (typeof result === "number") {
      return result;
    }
    if (typeof result === "string") {
      return this.toNumber(result, "task_id");
    }
    if (result && typeof result === "object") {
      const record = result as Record<string, unknown>;
      if ("task" in record) {
        const taskValue: unknown = record.task;
        return this.parseTaskId(taskValue);
      }
      if ("result" in record) {
        return this.parseTaskActionResult(record.result, action, taskId);
      }
      if ("id" in record) {
        return this.toNumber(record.id, "task_id");
      }
      if ("ID" in record) {
        return this.toNumber(record.ID, "task_id");
      }
      if ("taskId" in record) {
        return this.toNumber(record.taskId, "task_id");
      }
    }
    throw new DomainError("INVALID_RESPONSE", `Invalid ${action} response`, { result });
  }

  private parseTaskGet(result: unknown): Task {
    if (typeof result !== "object" || result === null) {
      throw new Error("Unexpected response shape from tasks.task.get");
    }
    const record = result as Record<string, unknown>;
    return this.parseTask(record.task);
  }

  private parseTaskList(result: unknown, start?: number, limit?: number): Task[] {
    const items: unknown[] = this.extractArray(result, ["tasks", "items"]);
    let tasks: Task[] = items.map((item: unknown) => this.parseTask(item));
    const offset = start ?? 0;
    if (offset > 0 || limit !== undefined) {
      const end = limit !== undefined ? offset + limit : undefined;
      tasks = tasks.slice(offset, end);
    }
    return tasks;
  }

  private parseTaskHistoryList(result: unknown): TaskHistoryItem[] {
    const items: unknown[] = this.extractArray(result, ["list", "items"]);
    return items.map((item: unknown) => this.parseTaskHistoryItem(item));
  }

  private parseUserList(result: unknown, limit?: number): User[] {
    const items: unknown[] = this.extractArray(result, ["users", "items"]);
    const users: User[] = items.map((item: unknown) => this.parseUser(item));
    if (limit !== undefined) {
      return users.slice(0, limit);
    }
    return users;
  }

  private parseTaskFields(result: unknown): TaskFields {
    if (!result || typeof result !== "object" || Array.isArray(result)) {
      throw new DomainError("INVALID_RESPONSE", "Invalid task fields response", { result });
    }
    const record = result as Record<string, unknown>;
    const fields: TaskFields = {};
    for (const [key, value] of Object.entries(record)) {
      if (!value || typeof value !== "object" || Array.isArray(value)) {
        throw new DomainError("INVALID_RESPONSE", "Invalid task field definition", { key, value });
      }
      fields[key] = value as Record<string, unknown>;
    }
    return fields;
  }

  private parseUserFields(result: unknown): UserFields {
    if (!result || typeof result !== "object" || Array.isArray(result)) {
      throw new DomainError("INVALID_RESPONSE", "Invalid user fields response", { result });
    }
    const record = result as Record<string, unknown>;
    const fields: UserFields = {};
    for (const [key, value] of Object.entries(record)) {
      if (typeof value !== "string") {
        throw new DomainError("INVALID_RESPONSE", "Invalid user field title", { key, value });
      }
      fields[key] = value;
    }
    return fields;
  }

  private parseGroupList(result: unknown, limit?: number): Group[] {
    const items: unknown[] = this.extractArray(result, ["groups", "items"]);
    const groups: Group[] = items.map((item: unknown) => this.parseGroup(item));
    if (limit !== undefined) {
      return groups.slice(0, limit);
    }
    return groups;
  }

  private extractArray(result: unknown, keys: string[]): unknown[] {
    if (Array.isArray(result)) {
      return result;
    }
    if (!result || typeof result !== "object") {
      throw new DomainError("INVALID_RESPONSE", "Invalid list response", { result });
    }
    const record = result as Record<string, unknown>;
    for (const key of keys) {
      const value = record[key];
      if (Array.isArray(value)) {
        return value;
      }
    }
    throw new DomainError("INVALID_RESPONSE", "Invalid list response", { result });
  }

  private parseTask(item: unknown): Task {
    if (!item || typeof item !== "object") {
      throw new DomainError("INVALID_RESPONSE", "Invalid task item", { item });
    }
    const record = item as Record<string, unknown>;
    const id: number = this.toNumber(record.ID ?? record.id, "task_id");
    const titleValue: unknown = record.TITLE ?? record.title;
    const statusValue: unknown = record.STATUS ?? record.status ?? record.STATUS_ID ?? record.status_id;
    if (typeof titleValue !== "string") {
      throw new DomainError("INVALID_RESPONSE", "Invalid task title", { item });
    }
    if (statusValue === undefined || statusValue === null) {
      throw new DomainError("INVALID_RESPONSE", "Invalid task status", { item });
    }
    const status: string = String(statusValue);
    const task: Task = { id, title: titleValue, status };

    const description: unknown = record.DESCRIPTION ?? record.description;
    if (typeof description === "string" && description.length > 0) {
      task.description = description;
    }

    const deadline: unknown = record.DEADLINE ?? record.deadline;
    if (typeof deadline === "string" && deadline.length > 0) {
      task.deadline = deadline;
    }

    const responsibleId: unknown = record.RESPONSIBLE_ID ?? record.responsibleId;
    if (responsibleId !== undefined && responsibleId !== null && responsibleId !== "") {
      const parsed = Number(responsibleId);
      if (Number.isFinite(parsed)) {
        task.responsible_id = parsed;
      }
    }

    const groupId: unknown = record.GROUP_ID ?? record.groupId;
    if (groupId !== undefined && groupId !== null) {
      const parsed = Number(groupId);
      if (Number.isFinite(parsed)) {
        task.group_id = parsed === 0 ? null : parsed;
      }
    }

    const createdDate: unknown = record.CREATED_DATE ?? record.createdDate;
    if (typeof createdDate === "string" && createdDate.length > 0) {
      task.created_date = createdDate;
    }

    const closedDate: unknown = record.CLOSED_DATE ?? record.closedDate;
    if (typeof closedDate === "string" && closedDate.length > 0) {
      task.closed_date = closedDate;
    } else if (closedDate === null) {
      task.closed_date = null;
    }

    const priority: unknown = record.PRIORITY ?? record.priority;
    if (priority !== undefined && priority !== null && priority !== "") {
      task.priority = String(priority);
    }

    return task;
  }

  private parseTaskHistoryItem(item: unknown): TaskHistoryItem {
    if (!item || typeof item !== "object") {
      throw new DomainError("INVALID_RESPONSE", "Invalid task history item", { item });
    }
    const record = item as Record<string, unknown>;
    const id: number = this.toNumber(record.id ?? record.ID, "history_id");
    const createdDateValue: unknown = record.createdDate ?? record.CREATED_DATE ?? record.CREATED_DATE;
    const fieldValue: unknown = record.field ?? record.FIELD;
    const valueValue: unknown = record.value ?? record.VALUE;
    const userValue: unknown = record.user ?? record.USER;
    if (typeof createdDateValue !== "string") {
      throw new DomainError("INVALID_RESPONSE", "Invalid task history createdDate", { item });
    }
    if (typeof fieldValue !== "string") {
      throw new DomainError("INVALID_RESPONSE", "Invalid task history field", { item });
    }
    const value = this.parseTaskHistoryValue(valueValue);
    const user = this.parseTaskHistoryUser(userValue);
    return {
      id,
      createdDate: createdDateValue,
      field: fieldValue,
      value,
      user
    };
  }

  private parseTaskHistoryValue(value: unknown): TaskHistoryValue {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      throw new DomainError("INVALID_RESPONSE", "Invalid task history value", { value });
    }
    const record = value as Record<string, unknown>;
    return {
      from: record.from ?? null,
      to: record.to ?? null
    };
  }

  private parseTaskHistoryUser(user: unknown): TaskHistoryUser {
    if (!user || typeof user !== "object" || Array.isArray(user)) {
      throw new DomainError("INVALID_RESPONSE", "Invalid task history user", { user });
    }
    const record = user as Record<string, unknown>;
    const id: number = this.toNumber(record.id ?? record.ID, "user_id");
    const nameValue: unknown = record.name ?? record.NAME;
    const lastNameValue: unknown = record.lastName ?? record.LAST_NAME;
    const secondNameValue: unknown = record.secondName ?? record.SECOND_NAME;
    const loginValue: unknown = record.login ?? record.LOGIN;
    if (typeof nameValue !== "string") {
      throw new DomainError("INVALID_RESPONSE", "Invalid task history user name", { user });
    }
    if (typeof lastNameValue !== "string") {
      throw new DomainError("INVALID_RESPONSE", "Invalid task history user last name", { user });
    }
    let secondName: string | undefined;
    if (secondNameValue !== undefined && secondNameValue !== null && secondNameValue !== "") {
      if (typeof secondNameValue !== "string") {
        throw new DomainError("INVALID_RESPONSE", "Invalid task history user second name", { user });
      }
      secondName = secondNameValue;
    }
    let login: string | undefined;
    if (loginValue !== undefined && loginValue !== null && loginValue !== "") {
      if (typeof loginValue !== "string") {
        throw new DomainError("INVALID_RESPONSE", "Invalid task history user login", { user });
      }
      login = loginValue;
    }
    return { id, name: nameValue, lastName: lastNameValue, secondName, login };
  }

  private parseUser(item: unknown): User {
    if (!item || typeof item !== "object") {
      throw new DomainError("INVALID_RESPONSE", "Invalid user item", { item });
    }
    const record = item as Record<string, unknown>;
    const id: number = this.toNumber(record.ID ?? record.id, "user_id");
    const nameValue: unknown = record.NAME ?? record.name;
    const lastNameValue: unknown = record.LAST_NAME ?? record.last_name;
    const emailValue: unknown = record.EMAIL ?? record.email;
    const activeValue: unknown = record.ACTIVE ?? record.active;
    if (typeof nameValue !== "string") {
      throw new DomainError("INVALID_RESPONSE", "Invalid user name", { item });
    }
    if (typeof lastNameValue !== "string") {
      throw new DomainError("INVALID_RESPONSE", "Invalid user last name", { item });
    }
    if (activeValue === undefined || activeValue === null) {
      throw new DomainError("INVALID_RESPONSE", "Invalid user active flag", { item });
    }
    const active =
      activeValue === true ||
      activeValue === "Y" ||
      activeValue === 1 ||
      activeValue === "1";
    if (
      activeValue !== false &&
      activeValue !== "N" &&
      activeValue !== 0 &&
      activeValue !== "0" &&
      activeValue !== true &&
      activeValue !== "Y" &&
      activeValue !== 1 &&
      activeValue !== "1"
    ) {
      throw new DomainError("INVALID_RESPONSE", "Invalid user active flag", { item });
    }
    let email: string | undefined;
    if (emailValue !== undefined && emailValue !== null) {
      if (typeof emailValue !== "string") {
        throw new DomainError("INVALID_RESPONSE", "Invalid user email", { item });
      }
      email = emailValue;
    }
    return {
      id,
      name: nameValue,
      lastName: lastNameValue,
      email,
      active
    };
  }

  private parseGroup(item: unknown): Group {
    if (!item || typeof item !== "object") {
      throw new DomainError("INVALID_RESPONSE", "Invalid group item", { item });
    }
    const record = item as Record<string, unknown>;
    const id: number = this.toNumber(record.ID ?? record.id, "group_id");
    const nameValue: unknown = record.NAME ?? record.name;
    if (typeof nameValue !== "string") {
      throw new DomainError("INVALID_RESPONSE", "Invalid group name", { item });
    }
    return { id, name: nameValue };
  }

  private toNumber(value: unknown, field: string): number {
    if (typeof value === "number" && !Number.isNaN(value)) {
      return value;
    }
    if (typeof value === "string" && value.trim() !== "") {
      const parsed: number = Number(value);
      if (!Number.isNaN(parsed)) {
        return parsed;
      }
    }
    throw new DomainError("INVALID_RESPONSE", "Invalid numeric field", { field, value });
  }

  private serializeError(error: unknown): Record<string, unknown> {
    if (error instanceof Error) {
      return { name: error.name, message: error.message };
    }
    return { error };
  }
}
