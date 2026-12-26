import { useI18n } from './i18n/context.js';
import { useId, useState } from 'react';
import { Modal } from './TaskModal';
import type { Statistics, TaskAction } from './taskModel';

export function DailyProgress({ completed, total, compact = false }: { completed: number; total: number; compact?: boolean }) {
  const { t } = useI18n();
  const id = useId();
  const percent = total ? Math.round((100 * completed) / total) : 0;
  return (
    <div className="daily-progress">
      <label htmlFor={id}>
        {t('today')}{' '}
        <strong>
          {completed}/{total} <span className={compact ? 'sr-only' : undefined}>{t('completeLabel')}</span>
        </strong>{' '}
        {!compact && <span>{percent}%</span>}
      </label>
      <progress id={id} value={completed} max={total || 1} />
    </div>
  );
}

export function TaskStatistics({
  statistics,
  totalToday,
  run,
  onClose,
}: {
  statistics: Statistics;
  totalToday: number;
  run: (action: TaskAction) => Promise<boolean>;
  onClose: () => void;
}) {
  const { t, locale } = useI18n();
  const shortDay = new Intl.DateTimeFormat(locale, { weekday: 'short' });
  const fullDay = new Intl.DateTimeFormat(locale, { weekday: 'long' });
  const [restDays, setRestDays] = useState(statistics.restDays);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const peak = Math.max(1, ...statistics.week.map((day) => day.completed));
  const dirty =
    restDays.length !== statistics.restDays.length || restDays.some((day) => !statistics.restDays.includes(day));

  async function save() {
    setSaving(true);
    setFailed(!(await run({ kind: 'setRestDays', days: restDays })));
    setSaving(false);
  }

  return (
    <Modal title={t('statistics')} onClose={onClose}>
      <div className="task-statistics">
        <DailyProgress completed={statistics.completedToday} total={totalToday} />
        <section aria-labelledby="weekly-statistics-heading">
          <h3 id="weekly-statistics-heading">
            {t('thisWeek')}{' '}
            <span>
              {statistics.weeklyTotal} {t('completedLabel')}
            </span>
          </h3>
          <ul className="statistics-week">
            {statistics.week.map((day) => {
              const timestamp = new Date(`${day.date}T12:00:00`);
              return (
                <li key={day.date} aria-label={`${fullDay.format(timestamp)}, ${day.completed} completed`}>
                  <span>{day.completed}</span>
                  <div className="statistics-bar-track" aria-hidden="true">
                    <i style={{ height: `${(day.completed / peak) * 100}%` }} />
                  </div>
                  <time dateTime={day.date}>{shortDay.format(timestamp)}</time>
                </li>
              );
            })}
          </ul>
        </section>
        <dl className="statistics-streak">
          <div>
            <dt>{t('planStreak')}</dt>
            <dd>
              {statistics.currentStreak} {t('daysLabel')}
            </dd>
          </div>
          <div>
            <dt>{t('bestStreak')}</dt>
            <dd>
              {statistics.bestStreak} {t('daysLabel')}
            </dd>
          </div>
        </dl>
        <section>
          <h3>{t('last28Days')}</h3>
          <div className="activity">
            {statistics.activity.map((day) => (
              <span
                key={day.date}
                data-level={Math.min(day.completed, 4)}
                title={day.date + ' · ' + day.completed}
                aria-label={day.date + ' · ' + day.completed}
              />
            ))}
          </div>
          <dl className="metrics">
            <div>
              <dt>{t('activeDays')}</dt>
              <dd>{statistics.activity.filter((d) => d.completed).length} / 28</dd>
            </div>
            <div>
              <dt>{t('plansMet')}</dt>
              <dd>{statistics.planned ? Math.round((100 * statistics.met) / statistics.planned) + '%' : '—'}</dd>
            </div>
            <div>
              <dt>{t('completedOnTime')}</dt>
              <dd>{statistics.deadlines ? Math.round((100 * statistics.onTime) / statistics.deadlines) + '%' : '—'}</dd>
            </div>
            <div>
              <dt>{t('automaticCarryovers')}</dt>
              <dd>{statistics.carried}</dd>
            </div>
          </dl>
          <p className="task-hint">{t('daysWithoutPlansCountTowardYour')}</p>
          {statistics.categories.length > 0 && (
            <details>
              <summary>{t('completionsByCategory')}</summary>
              {statistics.categories.map(([name, count]) => (
                <div className="category-total" key={name}>
                  <span>{name || t('none')}</span>
                  <b>{count}</b>
                </div>
              ))}
            </details>
          )}
        </section>
        <form
          className="task-form"
          onSubmit={(event) => {
            event.preventDefault();
            void save();
          }}
        >
          <fieldset disabled={saving} className="statistics-rest-days">
            <legend>{t('weeklyRestDays')}</legend>
            {statistics.week.map((day, index) => {
              const timestamp = new Date(`${day.date}T12:00:00`);
              return (
                <label key={index}>
                  <input
                    type="checkbox"
                    aria-label={fullDay.format(timestamp)}
                    checked={restDays.includes(index)}
                    onChange={(event) =>
                      setRestDays(
                        event.target.checked ? [...restDays, index] : restDays.filter((value) => value !== index),
                      )
                    }
                  />
                  {shortDay.format(timestamp)}
                </label>
              );
            })}
          </fieldset>
          <div className="task-actions">
            <button className="task-primary" type="submit" disabled={saving || !dirty}>
              {t('saveRestDays')}
            </button>
          </div>
          {failed && (
            <p className="task-hint" role="alert">
              {t('restDaysFailed')}
            </p>
          )}
        </form>
      </div>
    </Modal>
  );
}
