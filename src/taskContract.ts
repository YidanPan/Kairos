// Generated from Rust by typescript_contract_matches_rust. Do not edit.
export type Priority = "high" | "medium" | "low";
export type SortMode = "automatic" | "manual";
export type EditScope = "this" | "future" | "entire";
export type Frequency = "days" | "weeks" | "months";
export type RecurrenceRule = { frequency: Frequency, interval: number, weekdays: Array<number>, monthDay: number | null, endDate: string | null, };
export type Task = { id: string, title: string, categoryId: string | null, priority: Priority, scheduledDate: string | null, dueDate: string | null, dueTime: string | null, notes: string, createdAt: string, completedAt: string | null, trashedAt: string | null, rescheduledOn: string | null, manualOrder: number, seriesId: string | null, originSeriesId: string | null, occurrenceOn: string | null, skippedAt: string | null, recurrence: RecurrenceRule | null, carryCount: number, };
export type Category = { id: string, name: string, color: string, };
export type ScheduleChange = { taskId: string, previousDate: string, nextDate: string | null, changedAt: string, automatic: boolean, };
export type Subtask = { id: string, taskId: string, title: string, completedAt: string | null, };
export type Day = { date: string, completed: number, };
export type Statistics = { completedToday: number, week: Array<Day>, weeklyTotal: number, currentStreak: number, bestStreak: number, restDays: Array<number>, activity: Array<Day>, planned: number, met: number, deadlines: number, onTime: number, carried: number, categories: Array<[string, number]>, };
export type Board = { tasks: Array<Task>, categories: Array<Category>, scheduleHistory: Array<ScheduleChange>, sortMode: SortMode, subtasks: Array<Subtask>, statistics: Statistics, hasMore: boolean, hasSkipped: boolean, };
export type Deadline = { date: string | null, time: string | null, };
export type Change = { "field": "title", "value": string } | { "field": "category", "value": string | null } | { "field": "priority", "value": Priority } | { "field": "scheduledDate", "value": string | null } | { "field": "deadline", "value": Deadline } | { "field": "notes", "value": string };
export type ReminderRule = { "kind": "offset", minutes: number, } |
  { "kind": "custom", at: string, };
export type TaskReminderPreferences = { overrides: boolean, allowDuringDnd: boolean, rules: Array<ReminderRule>, };
export type RepeatEdit = { rule: RecurrenceRule | null, scope: EditScope, };
export type NewTask = { id: string, title: string, scheduledDate: string | null, dueDate: string | null, dueTime: string | null, priority: Priority, category: string | null, recurrence?: RecurrenceRule, notes?: string, reminders?: TaskReminderPreferences, };
export type TaskEdits = { id: string, scope: EditScope, changes: Array<Change>, repeat?: RepeatEdit, reminders?: TaskReminderPreferences, subtasks: SubtaskAction[], };
export type TaskAction = { "kind": "undoCompletion", id: string, } |
  { "kind": "addTasks", items: Array<NewTask>, } |
  { "kind": "planTasks", ids: Array<string>, date: string | null, } |
  { "kind": "create", id: string, title: string, } |
  { "kind": "edit", id: string, change: Change, } |
  { "kind": "confirmTaskEdits" } & TaskEdits |
  { "kind": "setCompleted", id: string, completed: boolean, } |
  { "kind": "saveCategory", id: string, name: string, color: string, } |
  { "kind": "deleteCategory", id: string, replacement: string | null, } |
  { "kind": "setSort", mode: SortMode, } |
  { "kind": "setRestDays", days: Array<number>, } |
  { "kind": "reorder", ids: Array<string>, } |
  { "kind": "editOccurrence", id: string, change: Change, scope: EditScope, } |
  { "kind": "saveRecurrence", id: string, rule: RecurrenceRule | null, scope: EditScope, } |
  { "kind": "skipOccurrence", id: string, } |
  { "kind": "trashTask", id: string, scope: EditScope, } |
  { "kind": "trashCompleted", ids: Array<string> | null, } |
  { "kind": "restoreTrash", ids: Array<string>, } |
  { "kind": "purgeTrash", ids: Array<string> | null, } |
  { "kind": "saveSubtask", taskId: string, id: string, title: string, } |
  { "kind": "setSubtaskCompleted", taskId: string, id: string, completed: boolean, } |
  { "kind": "removeSubtask", taskId: string, id: string, } |
  { "kind": "moveSubtask", taskId: string, id: string, neighborId: string, };
export type SubtaskAction = Extract<TaskAction, {kind:'saveSubtask'|'setSubtaskCompleted'|'removeSubtask'|'moveSubtask'}>;
