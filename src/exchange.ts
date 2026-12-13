import type { Board, NewTask } from './taskModel';
import { activeTasks, localDay } from './taskModel.js';
export type Format = 'md' | 'csv' | 'json' | 'ics';
const columns = ['title', 'priority', 'category', 'scheduledDate', 'dueDate', 'dueTime', 'notes'] as const;
const escapeIcs = (s: string) => s.replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/[,;]/g, '\\$&');
function foldLine(line: string) {
  let result = '',
    size = 0;
  for (const c of line) {
    const n = new TextEncoder().encode(c).length;
    if (size + n > 75) {
      result += '\r\n ';
      size = 1;
    }
    result += c;
    size += n;
  }
  return result;
}
function cell(value: string) {
  if (/^[\s]*[=+\-@'\t\r]/.test(value)) value = "'" + value;
  return '"' + value.replace(/"/g, '""') + '"';
}
export function encodeTasks(board: Board, format: Format) {
  const tasks = activeTasks(board.tasks);
  const rows = tasks.map((t) => ({
    title: t.title,
    priority: t.priority,
    category: board.categories.find((c) => c.id === t.categoryId)?.name ?? null,
    scheduledDate: t.scheduledDate,
    dueDate: t.dueDate,
    dueTime: t.dueTime,
    notes: t.notes,
    recurrence: t.recurrence ?? undefined,
  }));
  if (format === 'json') return JSON.stringify(rows, null, 2);
  if (format === 'md') return rows.map((t) => '- [ ] ' + t.title.replace(/[\r\n]+/g, ' ')).join('\n');
  if (format === 'csv')
    return (
      '\uFEFF' + [columns.join(','), ...rows.map((r) => columns.map((k) => cell(r[k] ?? '')).join(','))].join('\r\n')
    );
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Kairos//Tasks//EN'];
  const stamp = new Date().toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
  for (const task of tasks) {
    const day = (task.dueDate ?? task.scheduledDate)?.replaceAll('-', '');
    if (!day) continue;
    const start = task.dueTime
      ? 'DTSTART:' + day + 'T' + task.dueTime.replace(':', '') + '00'
      : 'DTSTART;VALUE=DATE:' + day;
    lines.push(
      'BEGIN:VEVENT',
      'UID:' + escapeIcs(task.id) + '@kairos.local',
      'DTSTAMP:' + stamp,
      start,
      'SUMMARY:' + escapeIcs(task.title),
      'DESCRIPTION:' + escapeIcs(task.notes),
      'END:VEVENT',
    );
  }
  return [...lines, 'END:VCALENDAR', ''].map(foldLine).join('\r\n');
}
function csvRows(source: string) {
  const rows: string[][] = [];
  let row: string[] = [],
    quoted = false,
    value = '';
  for (let i = 0; i <= source.length; i++) {
    const c = source[i] ?? '\n';
    if (c === '"') {
      if (quoted && source[i + 1] === '"') {
        value += '"';
        i++;
      } else quoted = !quoted;
    } else if (!quoted && (c === ',' || c === '\n' || c === '\r')) {
      row.push(value.replace(/^'(?=\s*[=+\-@'\t\r])/, ''));
      value = '';
      if (c !== ',') {
        if (row.some(Boolean)) rows.push(row);
        row = [];
      }
    } else value += c;
  }
  if (quoted) throw new Error('Unclosed CSV field.');
  const header = rows.shift();
  if (!header?.includes('title')) throw new Error('CSV requires a title column.');
  return rows.map((r) => Object.fromEntries(header.map((k, i) => [k, r[i] || null])));
}
function parseCalendar(source: string) {
  const unfold = source.replace(/\r?\n[ \t]/g, '');
  return Array.from(unfold.matchAll(/BEGIN:VEVENT\r?\n([\s\S]*?)END:VEVENT/g), (m) => {
    const title = m[1]
      .match(/^SUMMARY(?:;[^:\r\n]+)?:(.+)$/m)?.[1]
      .replace(/\\([,;\\n])/g, (_, c) => (c === 'n' ? '\n' : c));
    const d = m[1].match(/^DTSTART(?:;VALUE=DATE)?:(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)\d\d(Z)?)?$/m);
    if (!d) throw new Error('Use local, UTC or all-day calendar dates.');
    let day = d[1] + '-' + d[2] + '-' + d[3],
      time = d[4] ? d[4] + ':' + d[5] : null;
    if (d[6]) {
      const stamp = new Date(day + 'T' + time + ':00Z');
      day = localDay(stamp);
      time = stamp.toTimeString().slice(0, 5);
    }
    return { title, scheduledDate: day, dueDate: time ? day : null, dueTime: time };
  });
}
export function decodeTasks(text: string, format: Format): NewTask[] {
  text = text.replace(/^\uFEFF/, '');
  const rows: unknown =
    format === 'json'
      ? JSON.parse(text)
      : format === 'csv'
        ? csvRows(text)
        : format === 'ics'
          ? parseCalendar(text)
          : Array.from(text.matchAll(/^\s*[-*] \[ \] (.+)$/gm), (m) => ({ title: m[1] }));
  if (!Array.isArray(rows) || !rows.length || rows.length > 5000) throw new Error('Choose between 1 and 5000 tasks.');
  return rows.map((r) => {
    if (typeof r?.title !== 'string' || !r.title.trim()) throw new Error('Each task needs a title.');
    const priority = r.priority ?? 'medium';
    if (!['high', 'medium', 'low'].includes(priority)) throw new Error('Invalid priority.');
    return {
      id: crypto.randomUUID(),
      title: r.title.trim(),
      priority,
      notes: r.notes ?? '',
      category: r.category ?? null,
      scheduledDate: r.scheduledDate ?? null,
      dueDate: r.dueDate ?? null,
      dueTime: r.dueTime ?? null,
      recurrence: r.recurrence ?? undefined,
    };
  });
}
