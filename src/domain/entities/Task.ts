export type Task = {
  id: number;
  title: string;
  status: string;
  description?: string;
  deadline?: string;
  responsible_id?: number;
  group_id?: number | null;
  created_date?: string;
  closed_date?: string | null;
  priority?: string;
};
