import { useI18n } from './i18n/context.js';
import { useId, useState } from 'react';
import { Modal } from './TaskModal';
import type { Statistics, TaskAction } from './taskModel';

const shortDay = { weekday: 'short' } as const;
const fullDay = { weekday: 'long' } as const;

export function DailyProgress({ completed, total }: { completed: number; total: number }) {
  const { t, number } = useI18n();
  const id = useId();
  const percent = number(total ? completed / total : 0, { style: 'percent' });
  return <div className="daily-progress">
    <label htmlFor={id}>{t('today')}{' '}<strong>{t('progressComplete', { completed, total })}</strong> <span>{percent}</span></label>
    <progress id={id} value={completed} max={total || 1} />
  </div>;
}

export function TaskStatistics({ statistics, totalToday, run, onClose }: {
  statistics: Statistics; totalToday: number; run: (action: TaskAction) => Promise<boolean>; onClose: () => void;
}) {
  const { t, calendar, number } = useI18n();
  const [restDays, setRestDays] = useState(statistics.restDays);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const peak = Math.max(1, ...statistics.week.map((day) => day.completed));
  const dirty = restDays.length !== statistics.restDays.length || restDays.some((day) => !statistics.restDays.includes(day));

  async function save() {
    setSaving(true);
    setFailed(!(await run({ kind: 'setRestDays', days: restDays })));
    setSaving(false);
  }

  return <Modal title={t('statistics')} onClose={onClose}>
    <div className="task-statistics">
      <DailyProgress completed={statistics.completedToday} total={totalToday} />
      <section aria-labelledby="weekly-statistics-heading">
        <h3 id="weekly-statistics-heading">{t('thisWeek')}{' '}<span>{t('completedCount', { count: statistics.weeklyTotal })}</span></h3>
        <ul className="statistics-week">
          {statistics.week.map((day) => {
            return <li key={day.date} aria-label={t('statisticsDay', { date: calendar(day.date, fullDay), completed: t('completedCount', { count: day.completed }) })}>
              <span>{number(day.completed)}</span>
              <div className="statistics-bar-track" aria-hidden="true"><i style={{ height: `${day.completed / peak * 100}%` }} /></div>
              <time dateTime={day.date}>{calendar(day.date, shortDay)}</time>
            </li>;
          })}
        </ul>
      </section>
      <dl className="statistics-streak">
        <div><dt>{t('currentStreak')}</dt><dd>{t('streakDays', { count: statistics.currentStreak })}</dd></div>
        <div><dt>{t('bestStreak')}</dt><dd>{t('streakDays', { count: statistics.bestStreak })}</dd></div>
      </dl>
      <form className="task-form" onSubmit={(event) => { event.preventDefault(); void save(); }}>
        <fieldset disabled={saving} className="statistics-rest-days">
          <legend>{t('weeklyRestDays')}</legend>
          {statistics.week.map((day, index) => {
            return <label key={index}>
              <input type="checkbox" aria-label={calendar(day.date, fullDay)} checked={restDays.includes(index)}
                onChange={(event) => setRestDays(event.target.checked ? [...restDays, index] : restDays.filter((value) => value !== index))} />
              {calendar(day.date, shortDay)}
            </label>;
          })}
        </fieldset>
        <div className="task-actions"><button className="task-primary" type="submit" disabled={saving || !dirty}>{t('saveRestDays')}</button></div>
        {failed && <p className="task-hint" role="alert">{t('restDaysFailed')}</p>}
      </form>
    </div>
  </Modal>;
}
