import { deadline, localDay, taskSection } from './taskModel.js';
import type { NewTask, RecurrenceRule, Task } from './taskModel.js';

export function shiftDay(now: Date, offset: number) {
  return localDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset, 12));
}
export function dueSoon(tasks: Task[], now: Date) {
  return tasks
    .filter(
      (t) => taskSection(t, now) !== 'Today' && deadline(t) > now.getTime() && deadline(t) <= now.getTime() + 86400000,
    )
    .sort((a, b) => deadline(a) - deadline(b));
}

export type TokenKind = 'date' | 'time' | 'priority' | 'category' | 'repeat';
export type TimeIntent = 'deadline' | 'reminder';
const numerals: Record<string, number> = {
  一: 1,
  二: 2,
  两: 2,
  三: 3,
  四: 4,
  五: 5,
  六: 6,
  七: 7,
  八: 8,
  九: 9,
  十: 10,
  十一: 11,
  十二: 12,
};
const weekdays = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
function weekday(text: string) {
  return Math.max(
    weekdays.indexOf(text.toLowerCase().slice(0, 3)),
    '一二三四五六日天'.indexOf(text) === 7 ? 6 : '一二三四五六日'.indexOf(text),
  );
}
export function parseQuick(input: string, now: Date, ignored: TokenKind[] = [], intent: TimeIntent = 'deadline') {
  let title = input.trim();
  const tokens: { kind: TokenKind; value: string }[] = [];
  const task: NewTask = {
    id: '',
    title: '',
    priority: 'medium',
    scheduledDate: localDay(now),
    dueDate: null,
    dueTime: null,
    category: null,
  };
  function take(kind: TokenKind, pattern: RegExp, apply: (match: RegExpMatchArray) => string | undefined) {
    if (ignored.includes(kind)) return;
    const match = title.match(pattern);
    if (!match) return;
    const value = apply(match);
    if (!value) return;
    tokens.push({ kind, value });
    title = title.replace(pattern, ' ').trim();
  }
  const next = (day: number) => shiftDay(now, (day - ((now.getDay() + 6) % 7) + 7) % 7);
  take(
    'priority',
    /(?:^|\s)!([123])(?=\s|$)/,
    (m) => (task.priority = (['high', 'medium', 'low'] as const)[Number(m[1]) - 1]),
  );
  take('category', /(?:^|\s)#([^\s#]+)/, (m) => (task.category = m[1]));
  take(
    'repeat',
    /每天|每周([一二三四五六日天])|\bdaily\b|\bevery (mon(?:day)?|tue(?:sday)?|wed(?:nesday)?|thu(?:rsday)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?)\b/i,
    (m) => {
      const day = weekday(m[1] || m[2] || '-');
      const recurrence: RecurrenceRule = {
        frequency: day < 0 ? 'days' : 'weeks',
        interval: 1,
        weekdays: day < 0 ? [] : [day],
        monthDay: null,
        endDate: null,
      };
      task.recurrence = recurrence;
      if (day >= 0) task.scheduledDate = next(day);
      return m[0];
    },
  );
  take(
    'date',
    /(?:\bby\s+)?(今天|明天|后天|(?<!每)周[一二三四五六日天]|\btoday\b|\btomorrow\b|(?<!every )\b(?:mon(?:day)?|tue(?:sday)?|wed(?:nesday)?|thu(?:rsday)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?)\b|\b\d{4}-\d\d-\d\d\b|\/later\b)(前|截止)?/i,
    (m) => {
      const val = m[1].toLowerCase();
      if (val === '/later') {
        if (task.recurrence) return;
        task.scheduledDate = null;
        return 'No Date';
      }
      const day = weekday(val.replace('周', ''));
      const date = /^\d/.test(val)
        ? val
        : day >= 0
          ? next(day)
          : shiftDay(now, val === '后天' ? 2 : ['明天', 'tomorrow'].includes(val) ? 1 : 0);
      if (localDay(new Date(date + 'T12:00:00')) !== date) return;
      const due = Boolean(m[2]) || /^by /i.test(m[0]);
      if (due) task.dueDate = date;
      else task.scheduledDate = date;
      return (due ? 'Due ' : '') + date;
    },
  );
  take(
    'time',
    /(?<!\d)(?:上午|下午|晚上|中午)?([一二两三四五六七八九十]{1,2}|\d{1,2})(?:点(半|\d{1,2}分?)?|[:：](\d\d))(?!\d)/,
    (m) => {
      let hour = numerals[m[1]] ?? Number(m[1]);
      const minutes = m[2] === '半' ? 30 : parseInt(m[2] || m[3] || '0');
      if (hour < 12 && /^(下午|晚上|中午)/.test(m[0])) hour += 12;
      if (hour === 12 && m[0].startsWith('上午')) hour = 0;
      if (!Number.isInteger(hour) || hour > 23 || minutes > 59) return;
      const time = String(hour).padStart(2, '0') + ':' + String(minutes).padStart(2, '0');
      const date = task.dueDate ?? task.scheduledDate ?? localDay(now);
      if (intent === 'reminder')
        task.reminders = { overrides: true, allowDuringDnd: false, rules: [{ kind: 'custom', at: date + 'T' + time }] };
      else {
        task.dueDate = date;
        task.dueTime = time;
      }
      return time;
    },
  );
  task.title = tokens.length ? title.replace(/\s{2,}/g, ' ') : title;
  if (!task.title && tokens.length)
    return {
      task: {
        ...task,
        title: input.trim(),
        scheduledDate: localDay(now),
        priority: 'medium' as const,
        category: null,
        dueDate: null,
        dueTime: null,
        reminders: undefined,
        recurrence: undefined,
      },
      tokens: [],
    };
  return { task, tokens };
}
