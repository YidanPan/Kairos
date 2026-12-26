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
function durationAmount(text: string) {
  if (/^\d+$/.test(text)) return Number(text);
  if (numerals[text]) return numerals[text];
  const parts = /^([二三四五六七八九]?)十([一二三四五六七八九]?)$/.exec(text);
  return parts ? (numerals[parts[1]] ?? 1) * 10 + (numerals[parts[2]] ?? 0) : 0;
}
const weekdays = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
function weekday(text: string) {
  return Math.max(
    weekdays.indexOf(text.toLowerCase().slice(0, 3)),
    '一二三四五六日天'.indexOf(text) === 7 ? 6 : '一二三四五六日'.indexOf(text),
  );
}
export function parseQuick(input: string, now: Date, ignored: TokenKind[] = [], intent?: TimeIntent) {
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
  const todayIndex = (now.getDay() + 6) % 7;
  const nextOffset = (day: number) => (day - todayIndex + 7) % 7;
  take(
    'priority',
    /(?:^|\s)!([123])(?=\s|$)/,
    (m) => (task.priority = (['high', 'medium', 'low'] as const)[Number(m[1]) - 1]),
  );
  take('category', /(?:^|\s)#([^\s#]+)/, (m) => (task.category = m[1]));
  take(
    'repeat',
    /每天|每(?:个)?工作日|每周([一二三四五六日天](?:\s*[、,，和及]\s*(?:周)?[一二三四五六日天])*)|\bdaily\b|\bevery (mon(?:day)?|tue(?:sday)?|wed(?:nesday)?|thu(?:rsday)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?)\b/i,
    (m) => {
      const days = m[0].endsWith('工作日')
        ? [0, 1, 2, 3, 4]
        : m[1]
          ? [...new Set([...m[1]].map(weekday).filter((day) => day >= 0))].sort()
          : m[2] ? [weekday(m[2])] : [];
      const recurrence: RecurrenceRule = {
        frequency: days.length ? 'weeks' : 'days',
        interval: 1,
        weekdays: days,
        monthDay: null,
        endDate: null,
      };
      task.recurrence = recurrence;
      if (days.length) task.scheduledDate = shiftDay(now, Math.min(...days.map(nextOffset)));
      return m[0];
    },
  );

  let dayPart = '';
  take(
    'date',
    /(?:\bby\s+)?(今天|明天|后天|[今明后][早晚]|本?月底|(?<!每)(?:下下|下|本|这)?(?:周|星期)[一二三四五六日天末]|\btoday\b|\btomorrow\b|(?<!every )\b(?:mon(?:day)?|tue(?:sday)?|wed(?:nesday)?|thu(?:rsday)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?)\b|\b\d{4}-\d\d-\d\d\b|\/later\b)(前(?!往)|截止)?/i,
    (m) => {
      const val = m[1].toLowerCase();
      if (val === '/later') {
        if (task.recurrence) return;
        task.scheduledDate = null;
        return 'No Date';
      }
      const day = weekday(val.replace(/^(?:下下|下|本|这)?(?:周|星期)/, '').replace('末', '六'));
      let date: string;
      if (/^\d/.test(val)) date = val;
      else if (val.endsWith('月底')) date = localDay(new Date(now.getFullYear(), now.getMonth() + 1, 0, 12));
      else if (day >= 0) {
        // Explicit weeks always start on Monday, even when that weekday is still ahead.
        const weeks = val.startsWith('下下') ? 2 : val.startsWith('下') ? 1 : 0;
        date = shiftDay(now, /^(下|本|这)/.test(val) ? weeks * 7 + day - todayIndex : nextOffset(day));
      } else {
        date = shiftDay(now, val.startsWith('后') ? 2 : val.startsWith('明') || val === 'tomorrow' ? 1 : 0);
        if (val.endsWith('晚') || val.endsWith('早')) dayPart = val.slice(-1);
      }
      if (localDay(new Date(date + 'T12:00:00')) !== date) return;
      const due = Boolean(m[2]) || /^by /i.test(m[0]);
      if (due) task.dueDate = date;
      else task.scheduledDate = date;
      return (due ? 'Due ' : '') + date;
    },
  );

  const timeIntent = intent ?? (/提醒我/.test(title) ? 'reminder' : 'deadline');
  const applyTime = (day: string, hour: number, minutes: number) => {
    const time = String(hour).padStart(2, '0') + ':' + String(minutes).padStart(2, '0');
    if (timeIntent === 'reminder') {
      task.reminders = { overrides: true, allowDuringDnd: false, rules: [{ kind: 'custom', at: day + 'T' + time }] };
    } else {
      task.dueDate = day;
      task.dueTime = time;
    }
    return time;
  };
  if (!tokens.some((token) => token.kind === 'date' || token.kind === 'repeat')) {
    take('time', /(?<![\d一二两三四五六七八九十百千])(\d{1,3}|[一二两三四五六七八九十]{1,3})\s*(分钟|小时)后/, (m) => {
      const amount = durationAmount(m[1]);
      if (!amount) return;
      const at = new Date(now.getTime() + amount * (m[2] === '小时' ? 60 : 1) * 60_000);
      task.scheduledDate = localDay(at);
      return applyTime(task.scheduledDate, at.getHours(), at.getMinutes());
    });
  }
  if (!tokens.some((token) => token.kind === 'time')) {
    take(
      'time',
      /(?<![\d一二两三四五六七八九十])(上午|下午|晚上|早上|早晨|中午|凌晨|傍晚)?\s*([一二两三四五六七八九十]{1,2}|\d{1,2})(?:点(半|\d{1,2}分?)?|[:：](\d\d))(?!\d)(前(?!往)|截止)?/,
      (m) => {
        const period = m[1] || dayPart;
        let hour = numerals[m[2]] ?? Number(m[2]);
        const minutes = m[3] === '半' ? 30 : parseInt(m[3] || m[4] || '0');
        if (!Number.isInteger(hour) || hour > 23 || minutes > 59) return;
        if (!period && !m[3] && !m[4] && !m[5]) {
          const rest = title.slice((m.index ?? 0) + m[0].length);
          const before = title.slice(0, m.index).trimEnd();
          // “整理三点建议” and “列出5点” are quantities, not clock times.
          if (/^\s*(建议|意见|要求|问题|原因|说明|想法|结论|内容|计划|注意事项|思考|体会)/.test(rest)
            || /(?:列出|总结|梳理|归纳|整理|提炼|写出|以下|上述)$/.test(before)) return;
        }
        let date = task.dueDate ?? task.scheduledDate ?? localDay(now);
        if (hour === 12 && /^(晚|晚上|傍晚)$/.test(period)) {
          date = shiftDay(new Date(date + 'T12:00:00'), 1);
          hour = 0;
        } else if (hour < 12 && /^(下午|晚|晚上|中午|傍晚)$/.test(period)) hour += 12;
        else if (hour === 12 && period === '凌晨') hour = 0;
        if (m[5] && !task.recurrence && !task.dueDate && task.scheduledDate && timeIntent === 'deadline') {
          const token = tokens.find((item) => item.kind === 'date');
          if (token) token.value = 'Due ' + date;
          task.scheduledDate = localDay(now);
        }
        return applyTime(date, hour, minutes);
      },
    );
  }
  if (tokens.some((token) => token.kind === 'time')) title = title.replace(/提醒我\s*/, '').trim();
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
