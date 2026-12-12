import { translateFeedback } from './i18n/feedback.js';
import { useI18n } from './i18n/context.js';
import { useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { taskBoard } from './desktop';
import { encodeTasks, decodeTasks } from './exchange';
import type { Format } from './exchange';
import type { NewTask } from './taskModel';
import { Modal } from './TaskModal';

export function Transfer() {
  const { t } = useI18n();
  const [format, setFormat] = useState<Format>('json');
  const [items, setItems] = useState<NewTask[]>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  async function perform(work: () => Promise<void>) {
    setBusy(true);
    setMessage('');
    setError('');
    try {
      await work();
    } catch (e) {
      setError(translateFeedback(t, e instanceof Error ? e.message : String(e)));
    } finally {
      setBusy(false);
    }
  }
  return (
    <details className="data-settings">
      <summary>{t('taskFilesAndCalendar')}</summary>
      <p className="task-hint">{t('exportActiveTasksMarkdownKeepsTitles')}</p>
      <div className="task-actions">
        <select aria-label={t('fileFormat')} value={format} onChange={(e) => setFormat(e.target.value as Format)}>
          <option value="json">{t('json')}</option>
          <option value="csv">{t('csv')}</option>
          <option value="md">{t('markdown')}</option>
          <option value="ics">{t('icalendar')}</option>
        </select>
        <button
          disabled={busy}
          onClick={() =>
            void perform(async () => {
              const text = encodeTasks(await taskBoard(), format);
              if (await invoke('save_text', { format, text })) setMessage(t('exported'));
            })
          }
        >
          {t('export')}
        </button>
      </div>
      <label className="file-label">
        {t('importTasks')}
        <input
          type="file"
          accept=".json,.md,.csv,.ics"
          disabled={busy}
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file)
              void perform(async () => {
                if (file.size > 8 * 1024 * 1024) throw new Error(t('chooseAFileSmallerThan8'));
                const ext = file.name.split('.').pop()?.toLowerCase() as Format;
                if (!['json', 'md', 'csv', 'ics'].includes(ext)) throw new Error(t('unknownFormat'));
                setItems(decodeTasks(await file.text(), ext));
              });
          }}
        />
      </label>
      {message && <p role="status">{message}</p>}
      {error && !items && <p role="alert">{error}</p>}
      {items && (
        <Modal
          title={t('importTasks')}
          onClose={() => {
            if (!busy) setItems(undefined);
          }}
        >
          <p>
            {t('addAsNewTasks')} {items.length}
          </p>
          <ul>
            {items.slice(0, 8).map((i) => (
              <li key={i.id}>{i.title}</li>
            ))}
          </ul>
          {error && <p role="alert">{error}</p>}
          <div className="task-actions">
            <button disabled={busy} onClick={() => setItems(undefined)}>
              {t('cancel')}
            </button>
            <button
              className="task-primary"
              disabled={busy}
              onClick={() =>
                void perform(async () => {
                  await taskBoard({ kind: 'addTasks', items });
                  setItems(undefined);
                  setMessage(t('imported'));
                  window.dispatchEvent(new Event('kairos-imported'));
                })
              }
            >
              {t('import')}
            </button>
          </div>
        </Modal>
      )}
    </details>
  );
}
