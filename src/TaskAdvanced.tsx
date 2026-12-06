import { useI18n } from './i18n/context.js';
import { useState } from 'react';
import { OptionalDateTimeInput } from './OptionalDateTimeInput';
import type { EditScope, Frequency, RecurrenceRule, RepeatEdit, Subtask, Task, TaskAction } from './taskModel';

export type DraftSubtask = Pick<Subtask, 'id' | 'title'> & { completed: boolean };
export type TaskCommand = Extract<TaskAction, { kind: 'skipOccurrence' | 'trashTask' }>;

const weekdays = [0, 1, 2, 3, 4, 5, 6];
const defaultRule: RecurrenceRule = { frequency: 'days', interval: 1, weekdays: [], monthDay: null, endDate: null };
const oncePer = { days: 'daily', weeks: 'weekly', months: 'monthly' } as const;
const intervalKeys = { days: 'everyDays', weeks: 'everyWeeks', months: 'everyMonths' } as const;

export function ScopeOptions({ includeThis = true }: { includeThis?: boolean }) {
  const { t } = useI18n();
  return <>{includeThis && <option value="this">{t('onlyThisTask')}</option>}
    <option value="future">{t('thisAndFuture')}</option><option value="entire">{t('entireSeries')}</option></>;
}

function RepeatForm({ task, repeat, onChange }: { task: Task; repeat: RepeatEdit; onChange: (repeat: RepeatEdit) => void }) {
  const { t, weekday } = useI18n();
  const { rule, scope } = repeat;
  const setRule = (rule: RecurrenceRule) => onChange({ rule, scope });
  return <div className="task-form repeat-form">
    <label className="inline-check"><input type="checkbox" checked={Boolean(rule)} onChange={(event) => {
      onChange({ rule: event.target.checked ? task.recurrence ?? defaultRule : null, scope: scope === 'this' ? 'future' : scope });
    }} />{t('repeatTask')}</label>
    {rule && <>
      {!task.scheduledDate && <p className="task-hint">{t('repeatNeedsDate')}</p>}
      <div className="task-form-pair">
        <label>{t('repeatEvery')}<input type="number" min="1" max="65535" step="1" value={rule.interval || ''} required
          onChange={(event) => setRule({ ...rule, interval: Number(event.target.value) })} /></label>
        <label>{t('frequency')}<select value={rule.frequency} onChange={(event) => {
          const frequency = event.target.value as Frequency;
          setRule({ ...rule, frequency, monthDay: frequency === 'months' ? rule.monthDay : null });
        }}>
          <option value="days">{t('days')}</option><option value="weeks">{t('weeks')}</option><option value="months">{t('months')}</option>
        </select></label>
      </div>
      {rule.frequency === 'weeks' && <fieldset className="weekday-options"><legend>{t('repeatOn')}</legend>
        {weekdays.map((index) => <label key={index}><input type="checkbox" checked={rule.weekdays.includes(index)}
          onChange={(event) => setRule({ ...rule, weekdays: event.target.checked ? [...rule.weekdays, index] : rule.weekdays.filter((day) => day !== index) })} />{weekday(index)}</label>)}
        {!rule.weekdays.length && <p className="task-hint">{t('useScheduledWeekday')}</p>}
      </fieldset>}
      {rule.frequency === 'months' && <label>{t('dayOfMonth')}<input type="number" min="1" max="31" step="1" value={rule.monthDay ?? ''} placeholder={t('scheduledDay')}
        onChange={(event) => setRule({ ...rule, monthDay: event.target.value ? Number(event.target.value) : null })} />
        <small>{t('missingMonthDay')}</small></label>}
      <label>{t('endDate')}<OptionalDateTimeInput type="date" value={rule.endDate ?? ''} emptyText={t('chooseDate')}
        onChange={(value) => setRule({ ...rule, endDate: value || null })} />
        {!rule.endDate && <small>{t('noEndDate')}</small>}</label>
    </>}
    {task.seriesId && <label>{t(rule ? 'changeRepeatFor' : 'removeRepeatFrom')}
      <select value={scope} onChange={(event) => onChange({ rule, scope: event.target.value as EditScope })}>
        <ScopeOptions includeThis={!rule} />
      </select></label>}
  </div>;
}

function SubtaskList({ inactive, items, onChange }: { inactive: boolean; items: DraftSubtask[]; onChange: (items: DraftSubtask[]) => void }) {
  const { t, number } = useI18n();
  const [title, setTitle] = useState('');
  const done = items.filter((item) => item.completed).length;

  return <details className="task-extras">
    <summary>{t('subtasks')}{' '}<span>{number(done)} / {number(items.length)}</span></summary>
    <ol className="subtask-list">
      {items.map((item, index) => <li key={item.id}>
        <input type="checkbox" checked={item.completed} disabled={inactive} aria-label={t('completeSubtask', { title: item.title })}
          onChange={(event) => onChange(items.map((other) => other.id === item.id ? { ...other, completed: event.target.checked } : other))} />
        <input aria-label={t('subtaskTitleIndex', { index: index + 1 })} value={item.title} readOnly={inactive}
          onChange={(event) => onChange(items.map((other) => other.id === item.id ? { ...other, title: event.target.value } : other))} />
        {!inactive && <div className="subtask-actions">
          {[-1, 1].map((offset) => <button key={offset} type="button" disabled={!items[index + offset]}
            aria-label={t(offset < 0 ? 'moveSubtaskUp' : 'moveSubtaskDown', { title: item.title })}
            onClick={() => {
              const next = [...items];
              next[index] = items[index + offset];
              next[index + offset] = item;
              onChange(next);
            }}>{offset < 0 ? '↑' : '↓'}</button>)}
          <button type="button" aria-label={t('removeSubtask', { title: item.title })} onClick={() => onChange(items.filter((other) => other.id !== item.id))}>×</button>
        </div>}
      </li>)}
    </ol>
    {!inactive && <form className="subtask-add" onSubmit={(event) => {
      event.preventDefault();
      if (!title.trim()) return;
      onChange([...items, { id: crypto.randomUUID(), title: title.trim(), completed: false }]);
      setTitle('');
    }}>
      <input aria-label={t('newSubtaskTitle')} placeholder={t('newSubtaskPlaceholder')} value={title} onChange={(event) => setTitle(event.target.value)} />
      <button type="submit" disabled={!title.trim()}>{t('addSubtask')}</button>
    </form>}
  </details>;
}

export function TaskAdvanced({ task, subtasks, onSubtasksChange, repeat, onRepeatChange, onCommand }: {
  task: Task; subtasks: DraftSubtask[]; onSubtasksChange: (items: DraftSubtask[]) => void;
  repeat: RepeatEdit; onRepeatChange: (repeat: RepeatEdit) => void; onCommand: (command: TaskCommand) => void;
}) {
  const { t } = useI18n();
  const inactive = Boolean(task.completedAt || task.trashedAt || task.skippedAt);
  const { rule } = repeat;
  const pattern = rule && (rule.interval === 1 ? t(oncePer[rule.frequency]) : t(intervalKeys[rule.frequency], { count: rule.interval }));

  return <>
    <SubtaskList inactive={inactive} items={subtasks} onChange={onSubtasksChange} />
    {!inactive && <details className="task-extras"><summary>{t('repeat')}{pattern && ` · ${pattern}`}</summary>
      <RepeatForm task={task} repeat={repeat} onChange={onRepeatChange} />
      {task.seriesId && <button className="task-skip" type="button" onClick={() => onCommand({ kind: 'skipOccurrence', id: task.id })}>{t('skipOccurrence')}</button>}
    </details>}
    {!task.trashedAt && !task.skippedAt && <div className="task-actions">
      <button type="button" onClick={() => onCommand({ kind: 'trashTask', id: task.id, scope: 'this' })}>{t('trashActionEllipsis')}</button>
    </div>}
  </>;
}
