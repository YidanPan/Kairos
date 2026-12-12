import { translateFeedback } from './i18n/feedback.js';
import { useI18n } from './i18n/context.js';
import { useEffect, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { Modal } from './TaskModal';

interface BackupFile {
  name: string;
  size: number;
  modifiedAt: number;
}
interface BackupStatus {
  autoError: string | null;
  database: string;
  directory: string;
  customDirectory: boolean;
  backups: BackupFile[];
}
interface RestorePreview {
  id: string;
  name: string;
  currentTasks: number;
  backupTasks: number;
  mergeAdditions: number;
}
type Mode = 'merge' | 'replace';

const size = new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 });
const sizeLabel = (bytes: number) =>
  bytes >= 1_048_576 ? `${size.format(bytes / 1_048_576)} MB` : `${size.format(bytes / 1024)} KB`;
const taskCount = (count: number) => `${count} ${count === 1 ? 'task' : 'tasks'}`;

export function DataSettings() {
  const { t, locale } = useI18n();
  const zh = locale === 'zh-CN';
  const timestamp = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'medium' });
  const [password, setPassword] = useState('');
  const [sync, setSync] = useState(false);
  const valid = Array.from(password).length >= 10;
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<BackupStatus>();
  const [preview, setPreview] = useState<RestorePreview>();
  const [mode, setMode] = useState<Mode>('merge');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!open) return;
    let active = true;
    void invoke<BackupStatus>('backup_status').then(
      (data) => {
        if (active) {
          setStatus(data);
          setError('');
        }
      },
      (reason: unknown) => {
        if (active) setError(translateFeedback(t, String(reason)));
      },
    );
    return () => {
      active = false;
    };
  }, [open, t]);

  async function perform(action: () => Promise<void>) {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await action();
    } catch (reason) {
      setError(translateFeedback(t, String(reason)));
    } finally {
      setBusy(false);
    }
  }

  function saveDirectory(reset: boolean) {
    void perform(async () => {
      setStatus(await invoke<BackupStatus>('set_backup_directory', { reset }));
    });
  }

  function review(name: string | null, encrypted = false, shared = false) {
    void perform(async () => {
      const selected = await invoke<RestorePreview | null>(shared ? 'preview_sync' : 'preview_restore', {
        name,
        password: encrypted ? password : null,
      });
      setSync(shared);
      if (selected) {
        setMode('merge');
        setPreview(selected);
      }
    });
  }

  function discard() {
    if (busy || !preview) return;
    void invoke('discard_restore', { id: preview.id }).catch(() => undefined);
    setPreview(undefined);
    setPassword('');
    setError('');
  }

  return (
    <details className="data-settings" onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>{t('dataBackups')}</summary>
      {!status && !error && (
        <p className="task-hint" role="status">
          {t('loadingBackups')}
        </p>
      )}
      {!status && error && (
        <div className="task-actions">
          <button type="button" disabled={busy} onClick={() => saveDirectory(true)}>
            {t('defaultFolder')}
          </button>
          <button type="button" disabled={busy} onClick={() => saveDirectory(false)}>
            {t('chooseFolder')}
          </button>
        </div>
      )}
      {status && (
        <>
          {status.autoError && (
            <p role="alert">
              {t('automaticBackupFailed')} {status.autoError}
            </p>
          )}
          {status.backups[0] && (
            <p>
              {t('latestBackup')} {timestamp.format(status.backups[0].modifiedAt * 1000)}
            </p>
          )}
          <dl className="data-paths">
            <div>
              <dt>{t('database')}</dt>
              <dd>{status.database}</dd>
            </div>
            <div>
              <dt>{t('backupFolder')}</dt>
              <dd>{status.directory}</dd>
            </div>
          </dl>
          <div className="task-actions data-actions">
            <button type="button" disabled={busy} onClick={() => saveDirectory(false)}>
              {t('chooseFolder')}
            </button>
            {status.customDirectory && (
              <button type="button" disabled={busy} onClick={() => saveDirectory(true)}>
                {t('defaultFolder')}
              </button>
            )}
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                void perform(async () => {
                  setStatus(await invoke<BackupStatus>('create_backup'));
                  setMessage(t('backupSaved'));
                })
              }
            >
              {t('backUpNow')}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                void perform(async () => {
                  if (await invoke<boolean>('export_backup')) setMessage(t('backupExported'));
                })
              }
            >
              {t('exportBackup')}
            </button>
            <button type="button" disabled={busy} onClick={() => review(null)}>
              {t('importBackup')}
            </button>
          </div>
          <details className="portable">
            <summary>{t('encryptedBackupsAndFolderSync')}</summary>
            <label>
              {t('password')}
              <input
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
            <p className="task-hint">{t('useAtLeast10CharactersKeep')}</p>
            <div className="task-actions">
              <button
                disabled={busy || !valid}
                onClick={() =>
                  void perform(async () => {
                    if (await invoke('export_backup', { password })) {
                      setPassword('');
                      setMessage(t('backupExported'));
                    }
                  })
                }
              >
                {t('exportEncrypted')}
              </button>
              <button disabled={busy || !valid} onClick={() => review(null, true)}>
                {t('importEncrypted')}
              </button>
            </div>
            <p className="task-hint">{t('chooseTheSameSharedFolderOn')}</p>
            <button disabled={busy || !valid} onClick={() => review(null, true, true)}>
              {t('previewFolderSync')}
            </button>
          </details>
          {status.backups.length ? (
            <ul className="data-backups" aria-label={t('availableBackups')}>
              {status.backups.map((file) => (
                <li key={file.name}>
                  <span>
                    {timestamp.format(file.modifiedAt * 1000)} <small>{sizeLabel(file.size)}</small>
                  </span>
                  <button
                    type="button"
                    disabled={busy}
                    aria-label={t('restoreBackup') + ' ' + timestamp.format(file.modifiedAt * 1000)}
                    onClick={() => review(file.name)}
                  >
                    {t('restoreEllipsis')}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="task-hint">{t('noBackups')}</p>
          )}
        </>
      )}
      {message && (
        <p className="task-hint" role="status">
          {message}
        </p>
      )}
      {error && !preview && (
        <p className="status" role="alert">
          {error}
        </p>
      )}
      {preview && (
        <Modal title={sync ? t('folderSync') : t('restoreBackup')} onClose={discard}>
          <div className="task-form">
            <p className="task-hint">{preview.name}</p>
            {!sync && (
              <label>
                {t('restoreMode')}
                <select value={mode} disabled={busy} onChange={(event) => setMode(event.target.value as Mode)}>
                  <option value="merge">{t('merge')}</option>
                  <option value="replace">{t('replace')}</option>
                </select>
              </label>
            )}
            <p className="task-hint">
              {zh
                ? mode === 'merge'
                  ? '保留当前数据，并补回 ' + preview.mergeAdditions + ' 个任务。'
                  : '将当前 ' +
                    preview.currentTasks +
                    ' 个任务替换为备份中的 ' +
                    preview.backupTasks +
                    ' 个任务，包括窗口和提醒设置。'
                : mode === 'merge'
                  ? `Keep current data and add ${taskCount(preview.mergeAdditions)} from the backup.`
                  : `Replace your current data (${taskCount(preview.currentTasks)}) with this backup (${taskCount(preview.backupTasks)}), including its window and reminder settings.`}{' '}
              {t('backupBeforeRestore')}
            </p>
            {sync && <p className="task-hint">{t('thisWillWriteYourFullEncrypted')}</p>}
            {error && (
              <p className="status" role="alert">
                {error}
              </p>
            )}
            <div className="task-actions">
              <button type="button" disabled={busy} onClick={discard}>
                {t('cancel')}
              </button>
              <button
                type="button"
                disabled={busy}
                className={mode === 'replace' ? 'task-danger' : 'task-primary'}
                onClick={() =>
                  void perform(async () => {
                    await invoke<BackupStatus>('restore_backup', {
                      id: preview.id,
                      mode,
                      password: sync ? password : null,
                    });
                    window.location.reload();
                  })
                }
              >
                {busy
                  ? t('restoring')
                  : sync
                    ? t('mergeAndSync')
                    : mode === 'merge'
                      ? t('mergeBackup')
                      : t('replaceData')}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </details>
  );
}
