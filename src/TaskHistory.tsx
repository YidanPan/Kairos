import type { Key } from './i18n/core.js';
import { useI18n } from './i18n/context.js';
import { useState } from 'react';
import { Modal } from './TaskModal';
import { localDay } from './taskModel';
import type { Task, TaskAction } from './taskModel';

export type HistoryKind = 'completed' | 'trash' | 'skipped';
const headings = { completed: 'completed', trash: 'trash', skipped: 'skipped' } as const;
const searchLabels = { completed: 'searchCompleted', trash: 'searchTrash', skipped: 'searchSkipped' } as const;
const browseLabels = { completed: 'browseCompleted', trash: 'browseTrash', skipped: 'browseSkipped' } as const;
const emptyLabels = { completed: 'noCompleted', trash: 'noTrashed', skipped: 'noSkipped' } as const;
const timestamp = (task: Task, kind: HistoryKind) =>
  kind === 'completed' ? task.completedAt : kind === 'trash' ? task.trashedAt : task.skippedAt;
const timeOptions = { dateStyle: 'medium', timeStyle: 'short' } as const;

interface Confirmation {
  title: Key;
  description: Key;
  label: Key;
  action: TaskAction;
}

export type Page = { offset: number; query: string; day: string };
export const firstPage: Page = { offset: 0, query: '', day: '' };
export function TaskHistory({
  kind,
  items,
  run,
  openTask,
  page = firstPage,
  setPage,
  hasMore,
}: {
  page: Page;
  setPage: (page: Page) => void;
  hasMore: boolean;
  kind: HistoryKind;
  items: Task[];
  run: (action: TaskAction) => Promise<boolean>;
  openTask: (id: string) => void;
}) {
  const { t, date } = useI18n();
  const { query, day, offset } = page;
  const [selected, setSelected] = useState<string[]>([]);
  const [confirmation, setConfirmation] = useState<Confirmation>();
  const [busy, setBusy] = useState(false);
  const search = query.trim().toLocaleLowerCase();
  const visible = items
    .filter((task) => {
      const date = timestamp(task, kind);
      return (
        (!search || [task.title, task.notes].some((value) => value.toLocaleLowerCase().includes(search))) &&
        (!day || (date && localDay(new Date(date)) === day))
      );
    })
    .sort((left, right) => (timestamp(right, kind) ?? '').localeCompare(timestamp(left, kind) ?? ''));
  const selectedVisible = visible.filter((task) => selected.includes(task.id)).map((task) => task.id);

  function toggle(id: string, checked: boolean) {
    setSelected((previous) => (checked ? [...previous, id] : previous.filter((item) => item !== id)));
  }

  async function submit(action: TaskAction) {
    setBusy(true);
    if (await run(action)) {
      setConfirmation(undefined);
      setSelected([]);
    }
    setBusy(false);
  }

  function purge(ids: string[] | null) {
    setConfirmation({
      title: 'confirmDelete',
      description: ids ? 'selectedTasksDeleted' : 'allTrashDeleted',
      label: ids ? 'deletePermanently' : 'emptyTrash',
      action: { kind: 'purgeTrash', ids },
    });
  }

  return (
    <section className="task-section task-archive">
      <h3>{t(headings[kind])}</h3>
      <div className="archive-controls">
        <input
          type="search"
          aria-label={t(searchLabels[kind])}
          placeholder={t('searchTitlesNotes')}
          value={query}
          onChange={(event) => setPage({ ...page, offset: 0, query: event.target.value })}
        />
        <input
          type="date"
          aria-label={t(browseLabels[kind])}
          value={day}
          onChange={(event) => setPage({ ...page, offset: 0, day: event.target.value })}
        />
      </div>
      {visible.length ? (
        <ul>
          {visible.map((task) => (
            <li className="archive-row" key={task.id}>
              <div className="archive-selection">
                {kind !== 'skipped' && (
                  <input
                    type="checkbox"
                    aria-label={t('selectTask', { title: task.title })}
                    checked={selected.includes(task.id)}
                    onChange={(event) => toggle(task.id, event.target.checked)}
                  />
                )}
                <button type="button" className="task-title" onClick={() => openTask(task.id)}>
                  {task.title}
                </button>
              </div>
              <time>{date(new Date(timestamp(task, kind) ?? 0), timeOptions)}</time>
              {kind === 'completed' && (
                <div className="task-actions">
                  <button
                    type="button"
                    disabled={busy}
                    aria-label={t('restoreTask', { title: task.title })}
                    onClick={() => void submit({ kind: 'setCompleted', id: task.id, completed: false })}
                  >
                    {t('restore')}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    aria-label={t('trashTask', { title: task.title })}
                    onClick={() => void submit({ kind: 'trashCompleted', ids: [task.id] })}
                  >
                    {t('trashAction')}
                  </button>
                </div>
              )}
              {kind === 'trash' && (
                <div className="task-actions">
                  <button
                    type="button"
                    disabled={busy}
                    aria-label={t('restoreTask', { title: task.title })}
                    onClick={() => void submit({ kind: 'restoreTrash', ids: [task.id] })}
                  >
                    {t('restore')}
                  </button>
                  <button
                    type="button"
                    className="task-danger"
                    disabled={busy}
                    aria-label={t('deleteTask', { title: task.title })}
                    onClick={() => purge([task.id])}
                  >
                    {t('deletePermanently')}
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="task-hint">{t(items.length || offset || day || query ? 'noMatchingTasks' : emptyLabels[kind])}</p>
      )}
      {(offset > 0 || hasMore) && (
        <div className="task-actions">
          <button disabled={!offset || busy} onClick={() => setPage({ ...page, offset: offset - 50 })}>
            {t('previousPage')}
          </button>
          <span>{offset / 50 + 1}</span>
          <button disabled={!hasMore || busy} onClick={() => setPage({ ...page, offset: offset + 50 })}>
            {t('nextPage')}
          </button>
        </div>
      )}
      {items.length > 0 && kind !== 'skipped' && (
        <div className="task-actions archive-actions">
          {kind === 'completed' && (
            <>
              {selectedVisible.length > 0 && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void submit({ kind: 'trashCompleted', ids: selectedVisible })}
                >
                  {t('moveSelectedToTrash')}
                </button>
              )}
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  setConfirmation({
                    title: 'confirmClearHistory',
                    description: 'completedTasksToTrash',
                    label: 'moveAllToTrash',
                    action: { kind: 'trashCompleted', ids: null },
                  })
                }
              >
                {t('clearHistory')}
              </button>
            </>
          )}
          {kind === 'trash' && (
            <>
              {selectedVisible.length > 0 && (
                <>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void submit({ kind: 'restoreTrash', ids: selectedVisible })}
                  >
                    {t('restoreSelected')}
                  </button>
                  <button type="button" disabled={busy} className="task-danger" onClick={() => purge(selectedVisible)}>
                    {t('deleteSelected')}
                  </button>
                </>
              )}
              <button type="button" disabled={busy} className="task-danger" onClick={() => purge(null)}>
                {t('emptyTrashEllipsis')}
              </button>
            </>
          )}
        </div>
      )}
      {confirmation && (
        <Modal title={t(confirmation.title)} onClose={() => setConfirmation(undefined)}>
          <p className="task-hint">{t(confirmation.description)}</p>
          <div className="task-actions">
            <button type="button" onClick={() => setConfirmation(undefined)}>
              {t('cancel')}
            </button>
            <button
              type="button"
              className="task-danger"
              disabled={busy}
              onClick={() => void submit(confirmation.action)}
            >
              {t(confirmation.label)}
            </button>
          </div>
        </Modal>
      )}
    </section>
  );
}
