export type TaskHistoryValue = {
  from: unknown;
  to: unknown;
};

export type TaskHistoryUser = {
  id: number;
  name: string;
  lastName: string;
  secondName?: string;
  login?: string;
};

export type TaskHistoryItem = {
  id: number;
  createdDate: string;
  field: string;
  value: TaskHistoryValue;
  user: TaskHistoryUser;
};
