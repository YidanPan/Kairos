import { priorityKeys } from './i18n/taskLabels.js';
import { useI18n } from './i18n/context.js';
import { isOverdue, localDay, priorities, taskStatus } from './taskModel';
import type { Category, Priority, Section, Subtask, Task } from './taskModel';
import { shiftDay } from './planning';
import { TaskTitle } from './TaskTitle';

async function slideOut(row: HTMLLIElement) {
  if (!row.isConnected || document.hidden || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const height = row.offsetHeight + 'px';
  const closingHeight = row.parentElement?.childElementCount === 1 ? height : '0px';
  // The title strikes first. Collapse the measured height only as the row leaves.
  const exit = row.animate(
    [
      { height, minHeight: '0px', transform: 'translateX(0)', opacity: 1, easing: 'cubic-bezier(.45,0,.65,1)' },
      { height, transform: 'translateX(-48%)', opacity: 0.65, offset: 0.45, easing: 'ease-out' },
      { height: closingHeight, minHeight: '0px', transform: 'translateX(-100%)', opacity: 0 },
    ],
    { delay: 130, duration: 230, fill: 'both' },
  );
  await exit.finished.catch(() => undefined);
  exit.cancel();
}

export function TaskRow({
  task,
  category,
  subtasks,
  now,
  manual,
  onOpen,
  onRename,
  added,
  completing,
  onToggle,
  onDrop,
  onMove,
  onPlan,
  onFocus,
  onPriority,
  section,
}: {
  onPriority: (value: Priority) => void;
  section?: Section;
  onPlan: () => void;
  onFocus: () => void;
  task: Task;
  category?: Category;
  subtasks: Subtask[];
  now: Date;
  manual: boolean;
  onOpen: () => void;
  onRename: (title: string, fail: (message: string) => void) => Promise<boolean>;
  added: boolean;
  completing: boolean;
  onToggle: (slideOut: () => Promise<void>) => void;
  onDrop: (id: string) => void;
  onMove: (offset: number) => void;
}) {
  const { t, locale, calendar } = useI18n();
  const zh = locale === 'zh-CN';
  const readableDate = (value: string | null) => (value ? calendar(value) : '');
  const status = taskStatus(task, now);
  const date =
    task.dueDate === localDay(now) && !isOverdue(task, now)
      ? (task.dueTime ?? '23:59')
      : section === 'Upcoming'
        ? task.scheduledDate === shiftDay(now, 1)
          ? t('tomorrow')
          : readableDate(task.scheduledDate)
        : task.dueDate && !status
          ? readableDate(task.dueDate)
          : '';
  return (
    <li
      className="task-row"
      data-priority={task.priority}
      data-completing={completing || undefined}
      data-added={added || undefined}
      inert={completing}
      draggable={manual && !completing}
      onDragStart={(event) => {
        event.dataTransfer.setData('text/plain', task.id);
        event.dataTransfer.effectAllowed = 'move';
      }}
      onDragOver={(event) => {
        if (manual) event.preventDefault();
      }}
      onDrop={(event) => {
        if (!manual) return;
        event.preventDefault();
        onDrop(event.dataTransfer.getData('text/plain'));
      }}
    >
      <input
        className="task-check"
        type="checkbox"
        checked={completing || Boolean(task.completedAt)}
        aria-label={`${task.completedAt ? t('restore') : t('complete')} ${task.title}`}
        onChange={(event) => {
          const row = event.currentTarget.closest('li');
          if (!row || completing) return;
          if (event.currentTarget.matches(':focus-visible')) {
            const adjacent = row.nextElementSibling ?? row.previousElementSibling;
            adjacent?.querySelector<HTMLInputElement>('.task-check')?.focus({ preventScroll: true });
          }
          onToggle(() => slideOut(row));
        }}
      />
      <TaskTitle title={task.title} open={onOpen} rename={onRename} />
      <div className="task-indicators">
        {date && <span className="task-state">{date}</span>}
        {status && (
          <span className="task-state" data-overdue={isOverdue(task, now)}>
            {status.kind === 'rescheduled'
              ? <span className="rescheduled" title={t('rescheduled')}><span>{t('rescheduled')}</span></span>
              : status.days > 0
                ? t('overdueDays', { count: status.days })
                : t('overdue')}
          </span>
        )}
        {subtasks.length > 0 && (
          <span className="task-state" aria-label={t('subtaskProgress')}>
            {subtasks.filter((item) => item.completedAt).length}/{subtasks.length}
          </span>
        )}
      </div>
      {manual && (
        <div className="task-reorder">
          <button
            type="button"
            aria-label={zh ? `上移 ${task.title}` : `Move ${task.title} up`}
            onClick={() => onMove(-1)}
          >
            ↑
          </button>
          <button
            type="button"
            aria-label={zh ? `下移 ${task.title}` : `Move ${task.title} down`}
            onClick={() => onMove(1)}
          >
            ↓
          </button>
        </div>
      )}
      <div className="row-actions">
        <label className="row-priority" title={t('priority')}>
          <svg aria-hidden="true" width="15" height="15" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7">
            <path d="M4 18V3c4-3 8 3 12 0v9c-4 3-8-3-12 0" />
          </svg>
          <select
            aria-label={t('priority')}
            value={task.priority}
            onChange={(e) => onPriority(e.target.value as Priority)}
          >
            {priorities.map((key) => (
              <option key={key} value={key}>
                {t(priorityKeys[key])}
              </option>
            ))}
          </select>
        </label>
        <button type="button" aria-label={t('reschedule')} title={t('reschedule')} onClick={onPlan}>
          ↗
        </button>
        <button type="button" aria-label={t('focus')} title={t('focus')} onClick={onFocus}>
          ◎
        </button>
      </div>
      <div className="task-metadata">
        <span data-priority={task.priority}>{t(priorityKeys[task.priority])}</span>
        {category && (
          <span>
            <i className="category-dot" style={{ backgroundColor: category.color }} />
            {category.name}
          </span>
        )}
        {task.scheduledDate && (
          <span>
            {t('scheduled')} {readableDate(task.scheduledDate)}
          </span>
        )}
        {task.dueDate && (
          <span>
            {t('due')} {readableDate(task.dueDate)} · {task.dueTime ?? '23:59'}
          </span>
        )}
      </div>
    </li>
  );
}
