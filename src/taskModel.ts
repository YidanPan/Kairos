import type { Priority, Task, SortMode } from './taskContract';
export type * from './taskContract';
export type Section = 'Today' | 'Upcoming' | 'No Date';
export const sections: readonly Section[] = ['Today', 'Upcoming', 'No Date'];
export const priorities: readonly Priority[] = ['high', 'medium', 'low'];
export interface BoardView {
  archive?: 'completed' | 'trash' | 'skipped';
  offset: number;
  query: string;
  day: string;
  detail?: string;
  statistics: boolean;
}
export interface TaskFilters {
  categoryId: string;
  priority: Priority | '';
  scheduledDate: string;
  dueDate: string;
  overdue: '' | 'yes' | 'no';
}

export const emptyFilters: TaskFilters = { categoryId: '', priority: '', scheduledDate: '', dueDate: '', overdue: '' };

export function localDay(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

export function deadline(task: Task) {
  return task.dueDate ? new Date(`${task.dueDate}T${task.dueTime ?? '23:59'}:00`).getTime() : Infinity;
}

export function isOverdue(task: Task, now: Date) {
  return !task.completedAt && deadline(task) <= now.getTime();
}

export function activeTasks(tasks: Task[]) {
  return tasks.filter((task) => !task.completedAt && !task.trashedAt && !task.skippedAt);
}

export function filterTasks(tasks: Task[], query: string, filters: TaskFilters, now: Date) {
  const searchable = (value: string) => value.normalize('NFKC').toLocaleLowerCase();
  const term = searchable(query.trim());
  return activeTasks(tasks).filter(
    (task) =>
      (!term || searchable(task.title).includes(term) || searchable(task.notes).includes(term)) &&
      (!filters.categoryId || task.categoryId === filters.categoryId) &&
      (!filters.priority || task.priority === filters.priority) &&
      (!filters.scheduledDate || task.scheduledDate === filters.scheduledDate) &&
      (!filters.dueDate || task.dueDate === filters.dueDate) &&
      (!filters.overdue || isOverdue(task, now) === (filters.overdue === 'yes')),
  );
}

export function taskSection(task: Task, now: Date, today = localDay(now)): Section {
  if (isOverdue(task, now) || (task.scheduledDate && task.scheduledDate <= today)) return 'Today';
  return task.scheduledDate ? 'Upcoming' : 'No Date';
}

export function taskStatus(task: Task, now: Date, today = localDay(now)) {
  if (isOverdue(task, now) && task.dueDate) {
    const days = Math.round((Date.parse(today) - Date.parse(task.dueDate)) / 86_400_000);
    return { kind: 'overdue', days } as const;
  }
  if (task.rescheduledOn === today || (task.scheduledDate && task.scheduledDate < today)) return { kind: 'rescheduled' } as const;
  return null;
}

export function groupTasks(tasks: Task[], mode: SortMode, now: Date) {
  const grouped: Record<Section, Task[]> = { Today: [], Upcoming: [], 'No Date': [] };
  const today = localDay(now);
  for (const task of tasks) grouped[taskSection(task, now, today)].push(task);

  for (const section of sections)
    grouped[section].sort((left, right) => {
      const overdue = Number(isOverdue(right, now)) - Number(isOverdue(left, now));
      if (overdue) return overdue;
      if (mode === 'manual') return left.manualOrder - right.manualOrder;
      if (section === 'Upcoming' && left.scheduledDate !== right.scheduledDate) {
        return (left.scheduledDate ?? '').localeCompare(right.scheduledDate ?? '');
      }
      const leftDeadline = deadline(left);
      const rightDeadline = deadline(right);
      if (leftDeadline !== rightDeadline) return leftDeadline < rightDeadline ? -1 : 1;
      return (
        priorities.indexOf(left.priority) - priorities.indexOf(right.priority) || left.manualOrder - right.manualOrder
      );
    });
  return grouped;
}

export function moveTask(tasks: Task[], source: string, target: string, now: Date) {
  const from = tasks.findIndex((task) => task.id === source);
  const to = tasks.findIndex((task) => task.id === target);
  if (from < 0 || to < 0 || from === to || isOverdue(tasks[from], now) !== isOverdue(tasks[to], now)) return null;
  const ordered = tasks.map((task) => task.id);
  const [id] = ordered.splice(from, 1);
  ordered.splice(to, 0, id);
  return ordered;
}
