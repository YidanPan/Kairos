import { mockIPC } from '@tauri-apps/api/mocks';
import { localDay } from './taskModel';
import type { Task, TaskAction } from './taskModel';
import { shiftDay } from './planning';
import { browserLanguage } from './i18n/core.js';

export function startDemo() {
  const zh = browserLanguage(localStorage, navigator.language).locale === 'zh-CN';
  const now = new Date(),
    today = localDay(now);
  const titles = zh
    ? ['修改论文摘要', '整理实验数据', '午饭后去散步', '准备周会提纲', '给阳台的植物浇水', '周末阅读清单']
    : [
        'Revise the abstract',
        'Organize research notes',
        'Take a walk after lunch',
        'Outline the weekly review',
        'Water the balcony plants',
        'Weekend reading list',
      ];
  const tasks: Task[] = titles.map((title, i) => ({
    title,
    id: String(i),
    notes: '',
    categoryId: i < 2 ? '1' : null,
    priority: i === 0 ? 'high' : 'medium',
    scheduledDate: i < 3 ? today : i === 5 ? null : shiftDay(now, i - 2),
    dueDate: i === 0 ? today : null,
    dueTime: i === 0 ? '18:00' : null,
    createdAt: now.toISOString(),
    completedAt: null,
    trashedAt: null,
    skippedAt: null,
    seriesId: null,
    originSeriesId: null,
    occurrenceOn: null,
    recurrence: null,
    manualOrder: i,
    rescheduledOn: i === 1 ? today : null,
    carryCount: i === 1 ? 2 : 0,
  }));
  const activity = Array.from({ length: 28 }, (_, i) => ({ date: shiftDay(now, i - 27), completed: (i * 7) % 5 }));
  const categories = [{ id: '1', name: zh ? '科研' : 'Research', color: '#367f71' }];
  let sortMode = 'automatic',
    restDays: number[] = [];
  mockIPC(
    (cmd, args) => {
      if (cmd === 'storage_info') return { schemaVersion: 9, dailyGreeting: null };
      if (cmd === 'integration_status') return null;
      if (cmd === 'pending_notification_actions') return [];
      if (cmd === 'reminder_state')
        return {
          notices: [],
          preferences: { manualDnd: 'off', periods: [], sound: 'silent' },
          task: { rules: [], allowDuringDnd: false, overrides: false },
          categoryOffsets: [],
        };
      if (cmd !== 'task_board') return;
      const action = (args as { action?: TaskAction }).action;
      if (action) {
        const task = 'id' in action ? tasks.find((t) => t.id === action.id) : undefined;
        if (action.kind === 'addTasks')
          for (const item of action.items) {
            if (item.category && !categories.some((c) => c.name === item.category))
              categories.push({ name: item.category, id: crypto.randomUUID(), color: '#367f71' });
            tasks.unshift({
              ...tasks[0],
              ...item,
              categoryId: categories.find((c) => c.name === item.category)?.id ?? null,
              recurrence: item.recurrence ?? null,
              completedAt: null,
              carryCount: 0,
              rescheduledOn: null,
              notes: item.notes ?? '',
            });
          }
        else if (action.kind === 'planTasks')
          tasks
            .filter((t) => action.ids.includes(t.id))
            .forEach((t) => {
              t.scheduledDate = action.date;
              t.rescheduledOn = null;
            });
        else if (action.kind === 'undoCompletion' && task) task.completedAt = null;
        else if (action.kind === 'setCompleted' && task) task.completedAt = action.completed ? now.toISOString() : null;
        else if (action.kind === 'edit' && task && action.change.field === 'title')
          task.title = action.change.value;
        else if (action.kind === 'edit' && task && action.change.field === 'priority')
          task.priority = action.change.value;
        else if (action.kind === 'confirmTaskEdits' && task) {
          for (const change of action.changes) {
            if (change.field === 'deadline') {
              task.dueDate = change.value.date;
              task.dueTime = change.value.time;
            } else Object.assign(task, { [change.field === 'category' ? 'categoryId' : change.field]: change.value });
          }
        } else if (action.kind === 'setSort') sortMode = action.mode;
        else if (action.kind === 'setRestDays') restDays = action.days;
        else throw new Error('Desktop only');
      }
      return structuredClone({
        tasks,
        subtasks: [],
        categories,
        sortMode,
        scheduleHistory: [],
        hasMore: false,
        hasSkipped: false,
        statistics: {
          activity,
          restDays,
          week: activity.slice(-7),
          weeklyTotal: 14,
          completedToday: 2 + tasks.filter((t) => t.completedAt).length,
          currentStreak: 3,
          bestStreak: 9,
          planned: 27,
          met: 22,
          onTime: 12,
          deadlines: 15,
          carried: 5,
          categories: [[categories[0].name, 12]],
        },
      });
    },
    { shouldMockEvents: true },
  );
}
