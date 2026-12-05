import { useI18n } from './i18n/context.js';
import { useEffect, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { failureKey } from './i18n/feedback.js';
import type { Key } from './i18n/core.js';
import { Modal } from './TaskModal';

interface BackupFile { name: string; size: number; modifiedAt: number }
interface BackupStatus { database: string; directory: string; customDirectory: boolean; backups: BackupFile[] }
interface RestorePreview { id: string; name: string; currentTasks: number; backupTasks: number; mergeAdditions: number }
type Mode = 'merge' | 'replace';

const timestamp = { dateStyle: 'medium', timeStyle: 'medium' } as const;

export function DataSettings() {
  const { t, date, number } = useI18n();
  const taskCount = (count: number) => t('taskCount', { count });
  const sizeLabel = (bytes: number) => {
    const megabytes = bytes >= 1_048_576;
    return number(bytes / (megabytes ? 1_048_576 : 1024), {
      style: 'unit', unit: megabytes ? 'megabyte' : 'kilobyte', maximumFractionDigits: 1,
    });
  };
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<BackupStatus>();
  const [preview, setPreview] = useState<RestorePreview>();
  const [mode, setMode] = useState<Mode>('merge');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Key | ''>('');
  const [message, setMessage] = useState<Key | ''>('');

  useEffect(() => {
    if (!open) return;
    let active = true;
    void invoke<BackupStatus>('backup_status').then(
      (data) => { if (active) { setStatus(data); setError(''); } },
      (reason: unknown) => { if (active) setError(failureKey(reason, 'backupLoadFailed')); },
    );
    return () => { active = false; };
  }, [open]);

  async function perform(action: () => Promise<void>) {
    setBusy(true);
    setError('');
    setMessage('');
    try { await action(); }
    catch (reason) { setError(failureKey(reason, 'backupFailed')); }
    finally { setBusy(false); }
  }

  function saveDirectory(reset: boolean) {
    void perform(async () => { setStatus(await invoke<BackupStatus>('set_backup_directory', { reset })); });
  }

  function review(name: string | null) {
    void perform(async () => {
      const selected = await invoke<RestorePreview | null>('preview_restore', { name });
      if (selected) { setMode('merge'); setPreview(selected); }
    });
  }

  function discard() {
    if (busy || !preview) return;
    void invoke('discard_restore', { id: preview.id }).catch(() => undefined);
    setPreview(undefined);
    setError('');
  }

  return <details className="data-settings" onToggle={(event) => setOpen(event.currentTarget.open)}>
    <summary>{t('dataBackups')}</summary>
    {!status && !error && <p className="task-hint" role="status">{t('loadingBackups')}</p>}
    {status && <>
      <dl className="data-paths">
        <div><dt>{t('database')}</dt><dd>{status.database}</dd></div>
        <div><dt>{t('backupFolder')}</dt><dd>{status.directory}</dd></div>
      </dl>
      <div className="task-actions data-actions">
        <button type="button" disabled={busy} onClick={() => saveDirectory(false)}>{t('chooseFolder')}</button>
        {status.customDirectory && <button type="button" disabled={busy} onClick={() => saveDirectory(true)}>{t('defaultFolder')}</button>}
        <button type="button" disabled={busy} onClick={() => void perform(async () => {
          setStatus(await invoke<BackupStatus>('create_backup'));
          setMessage('backupSaved');
        })}>{t('backUpNow')}</button>
        <button type="button" disabled={busy} onClick={() => void perform(async () => {
          if (await invoke<boolean>('export_backup')) setMessage('backupExported');
        })}>{t('exportBackup')}</button>
        <button type="button" disabled={busy} onClick={() => review(null)}>{t('importBackup')}</button>
      </div>
      {status.backups.length ? <ul className="data-backups" aria-label={t('availableBackups')}>
        {status.backups.map((file) => <li key={file.name}>
          <span>{date(file.modifiedAt * 1000, timestamp)} <small>{sizeLabel(file.size)}</small></span>
          <button type="button" disabled={busy} aria-label={t('restoreBackupAt', { date: date(file.modifiedAt * 1000, timestamp) })} onClick={() => review(file.name)}>{t('restoreEllipsis')}</button>
        </li>)}
      </ul> : <p className="task-hint">{t('noBackups')}</p>}
    </>}
    {message && <p className="task-hint" role="status">{t(message)}</p>}
    {error && !preview && <p className="status" role="alert">{t(error)}</p>}
    {preview && <Modal title={t('restoreBackup')} onClose={discard}>
      <div className="task-form">
        <p className="task-hint">{preview.name}</p>
        <label>{t('restoreMode')}<select value={mode} disabled={busy} onChange={(event) => setMode(event.target.value as Mode)}>
          <option value="merge">{t('merge')}</option><option value="replace">{t('replace')}</option>
        </select></label>
        <p className="task-hint">{mode === 'merge'
          ? t('mergeDescription', { additions: taskCount(preview.mergeAdditions) })
          : t('replaceDescription', { current: taskCount(preview.currentTasks), backup: taskCount(preview.backupTasks) })}
          {' '}{t('backupBeforeRestore')}
        </p>
        {error && <p className="status" role="alert">{t(error)}</p>}
        <div className="task-actions">
          <button type="button" disabled={busy} onClick={discard}>{t('cancel')}</button>
          <button type="button" disabled={busy} className={mode === 'replace' ? 'task-danger' : 'task-primary'} onClick={() => void perform(async () => {
            try {
              await invoke<BackupStatus>('restore_backup', { id: preview.id, mode });
              window.location.reload();
            } finally {
              setPreview(undefined);
            }
          })}>{t(busy ? 'restoring' : mode === 'merge' ? 'mergeBackup' : 'replaceData')}</button>
        </div>
      </div>
    </Modal>}
  </details>;
}
