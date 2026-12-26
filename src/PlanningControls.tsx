import { useI18n } from './i18n/context.js';
import { useState } from 'react';
import { localDay } from './taskModel';
import type { Task, TaskAction } from './taskModel';
import { Modal } from './TaskModal';
import { shiftDay } from './planning';

export type Mode = 'standard' | 'compact' | 'focus';
export function ModeSwitch({ mode, change }: { mode: Mode; change: (mode: Mode) => void }) {
  const { t } = useI18n();
  return (
    <select
      className="mode-switch"
      value={mode}
      aria-label={t('panelLayout')}
      onChange={(e) => change(e.target.value as Mode)}
    >
      <option value="standard">{t('standard')}</option>
      <option value="compact">{t('compact')}</option>
      <option value="focus">{t('focus')}</option>
    </select>
  );
}

export function Plan({
  tasks,
  now,
  run,
  close,
  defer,
}: {
  tasks: Task[];
  now: Date;
  run: (action: TaskAction) => Promise<boolean>;
  close: () => void;
  defer?: () => void;
}) {
  const { t } = useI18n();
  const [ids, setIds] = useState(() => tasks.map((t) => t.id));
  const [date, setDate] = useState(shiftDay(now, 1));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  async function save(next: string | null) {
    setBusy(true);
    if (await run({ kind: 'planTasks', ids, date: next })) close();
    else {
      setBusy(false);
      setError(true);
    }
  }
  return (
    <Modal
      title={t('planYourDay')}
      onClose={() => {
        if (!busy) close();
      }}
    >
      <fieldset disabled={busy} className="task-form task-detail-fields">
        <p className="task-hint">{t('onlyThePlannedDateChangesDeadlines')}</p>
        {defer && <button type="button" onClick={defer}>{t('later')}</button>}
        {tasks.length > 1 && (
          <button onClick={() => setIds(ids.length === tasks.length ? [] : tasks.map((t) => t.id))}>
            {ids.length === tasks.length ? t('selectNone') : t('selectAll')}
          </button>
        )}
        {tasks.map((task) => (
          <label className="inline-check plan-choice" key={task.id}>
            <input
              type="checkbox"
              checked={ids.includes(task.id)}
              onChange={(e) => setIds(e.target.checked ? [...ids, task.id] : ids.filter((id) => id !== task.id))}
            />
            <span>{task.title}</span>
            {task.carryCount > 0 && <small>↻ {task.carryCount}</small>}
          </label>
        ))}
        <div className="task-actions">
          <button disabled={!ids.length} onClick={() => void save(localDay(now))}>
            {t('today')}
          </button>
          <button disabled={!ids.length} onClick={() => void save(shiftDay(now, 1))}>
            {t('tomorrow')}
          </button>
          <button
            disabled={!ids.length || tasks.some((t) => ids.includes(t.id) && t.seriesId)}
            onClick={() => void save(null)}
          >
            {t('noDate')}
          </button>
        </div>
        <div className="task-actions">
          <input
            type="date"
            aria-label={t('scheduledDate')}
            min={localDay(now)}
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
          <button
            className="task-primary"
            disabled={!ids.length || date < localDay(now)}
            onClick={() => void save(date)}
          >
            {t('reschedule')}
          </button>
        </div>
        {error && <p role="alert">{t('couldNotRescheduleTasks')}</p>}
      </fieldset>
    </Modal>
  );
}
