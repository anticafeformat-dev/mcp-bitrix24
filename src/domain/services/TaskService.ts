import {
  BitrixGateway,
  CloseTaskInput,
  CreateTaskInput,
  ListTaskHistoryInput,
  ListTasksInput,
  ReopenTaskInput,
  TaskFields,
  UpdateTaskInput
} from "../ports/BitrixGateway.js";
import { Task } from "../entities/Task.js";
import { TaskHistoryItem } from "../entities/TaskHistory.js";

export class TaskService {
  private readonly gateway: BitrixGateway;

  public constructor(gateway: BitrixGateway) {
    this.gateway = gateway;
  }

  public getTaskFields(): Promise<TaskFields> {
    return this.gateway.getTaskFields();
  }

  public createTask(input: CreateTaskInput): Promise<number> {
    return this.gateway.createTask(input);
  }

  public updateTask(input: UpdateTaskInput): Promise<number> {
    return this.gateway.updateTask(input);
  }

  public closeTask(input: CloseTaskInput): Promise<number> {
    return this.gateway.closeTask(input);
  }

  public reopenTask(input: ReopenTaskInput): Promise<number> {
    return this.gateway.reopenTask(input);
  }

  public listTasks(input: ListTasksInput): Promise<Task[]> {
    return this.gateway.listTasks(input);
  }

  public listTaskHistory(input: ListTaskHistoryInput): Promise<TaskHistoryItem[]> {
    return this.gateway.listTaskHistory(input);
  }
}
