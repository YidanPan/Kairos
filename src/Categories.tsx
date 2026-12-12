import { useState } from 'react';
import { useI18n } from './i18n/context.js';
import { CategoryOptions } from './TaskDetails';
import { CategoryReminders } from './ReminderControls';
import { Modal } from './TaskModal';
import type { Category, TaskAction } from './taskModel';

const newCategory = (): Category => ({ id: crypto.randomUUID(), name: '', color: '#888888' });

export function Categories({
  categories,
  run,
  onClose,
}: {
  categories: Category[];
  run: (action: TaskAction) => Promise<boolean>;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const [draft, setDraft] = useState(newCategory);
  const [removing, setRemoving] = useState(false);
  const [replacement, setReplacement] = useState('');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const existing = categories.some((category) => category.id === draft.id);

  function select(category: Category) {
    setDraft(category);
    setRemoving(false);
    setReplacement('');
    setFailed(false);
  }

  async function submit(action: TaskAction) {
    setBusy(true);
    const success = await run(action);
    setBusy(false);
    setFailed(!success);
    if (success) select(newCategory());
  }

  return (
    <Modal title={t('categories')} onClose={onClose}>
      <div className="category-choices" aria-label={t('existingCategories')}>
        {categories.map((category) => (
          <button
            key={category.id}
            type="button"
            aria-pressed={draft.id === category.id}
            onClick={() => select(category)}
          >
            <span className="category-dot" style={{ backgroundColor: category.color }} />
            {category.name}
          </button>
        ))}
        {existing && (
          <button type="button" onClick={() => select(newCategory())}>
            {t('newCategory')}
          </button>
        )}
      </div>
      {removing ? (
        <div className="task-form">
          <label>
            {t('moveTasksTo')}
            <select value={replacement} onChange={(event) => setReplacement(event.target.value)}>
              <CategoryOptions
                categories={categories.filter((category) => category.id !== draft.id)}
                empty={t('none')}
              />
            </select>
          </label>
          <div className="task-actions">
            <button type="button" onClick={() => setRemoving(false)}>
              {t('cancel')}
            </button>
            <button
              type="button"
              className="task-danger"
              disabled={busy}
              onClick={() => void submit({ kind: 'deleteCategory', id: draft.id, replacement: replacement || null })}
            >
              {t('removeCategory')}
            </button>
          </div>
        </div>
      ) : (
        <form
          className="task-form"
          onSubmit={(event) => {
            event.preventDefault();
            void submit({ kind: 'saveCategory', ...draft });
          }}
        >
          <div className="category-edit">
            <label>
              {t('categoryName')}
              <input
                value={draft.name}
                onChange={(event) => setDraft({ ...draft, name: event.target.value })}
                required
              />
            </label>
            <label>
              {t('color')}
              <input
                type="color"
                value={draft.color}
                onChange={(event) => setDraft({ ...draft, color: event.target.value })}
              />
            </label>
          </div>
          <div className="task-actions">
            {existing && (
              <button type="button" onClick={() => setRemoving(true)}>
                {t('removeEllipsis')}
              </button>
            )}
            <button type="submit" className="task-primary" disabled={busy || !draft.name.trim()}>
              {existing ? t('saveCategory') : t('addCategory')}
            </button>
          </div>
        </form>
      )}
      {existing && !removing && <CategoryReminders key={draft.id} id={draft.id} />}
      {failed && (
        <p className="task-hint" role="alert">
          {t('categorySaveFailed')}
        </p>
      )}
    </Modal>
  );
}
