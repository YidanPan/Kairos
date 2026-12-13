import { useI18n } from './i18n/context.js';
import { getVersion } from '@tauri-apps/api/app';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { Channel, invoke } from '@tauri-apps/api/core';
import { relaunch } from '@tauri-apps/plugin-process';
import { createUpdateController, scheduleChecks } from './updateController';
import type { Candidate, DownloadEvent } from './updateController';
import { isMac } from './desktop';

const updates = createUpdateController({
  async check() {
    const offer = await invoke<Pick<Candidate, 'version' | 'currentVersion' | 'body'> | null>('check_for_update');
    if (!offer) return null;
    return {
      ...offer,
      download(progress) {
        const onEvent = new Channel<DownloadEvent>();
        onEvent.onmessage = progress;
        return invoke('download_update', { onEvent });
      },
      install: () => invoke('install_update'),
      close: () => invoke('discard_update'),
    };
  },
  relaunch,
  windows: !isMac,
});

const autoKey = 'kairos.updates.checkAutomatically';

export function UpdateNotice({ onOpen }: { onOpen: () => void }) {
  const { t } = useI18n();
  const state = useSyncExternalStore(updates.subscribe, updates.getSnapshot);
  const showOffer = state.stage === 'available';
  const restart = state.stage === 'restartRequired' && !state.deferred;
  if (!showOffer && !restart && state.stage !== 'downloading' && state.stage !== 'installing') return null;
  const text = showOffer
    ? t('updateReminder', { version: state.version })
    : restart
      ? t('restartRequired', { version: state.version })
      : t(state.stage === 'downloading' ? 'downloadingUpdate' : 'installingUpdate');
  return (
    <div className="feedback update-notice" role="status">
      <span>{text}</span>
      <button
        type="button"
        onClick={() => {
          onOpen();
          requestAnimationFrame(() => document.getElementById('app-updates')?.scrollIntoView({ block: 'start' }));
        }}
      >
        {t(showOffer ? 'updateReview' : 'resumeUpdate')}
      </button>
      {showOffer && (
        <button type="button" onClick={() => void updates.later()}>
          {t('later')}
        </button>
      )}
    </div>
  );
}

export function UpdateSettings() {
  const [version, setVersion] = useState('');
  const [auto, setAuto] = useState(() => localStorage.getItem(autoKey) === 'true');
  useEffect(() => {
    void getVersion().then(setVersion, () => undefined);
  }, []);
  useEffect(() => {
    if (!auto) return;
    return scheduleChecks(updates.check, window);
  }, [auto]);
  const { t, number } = useI18n();
  const state = useSyncExternalStore(updates.subscribe, updates.getSnapshot);
  const canCheck = ['idle', 'upToDate', 'deferred', 'error'].includes(state.stage);
  const percent =
    state.stage === 'downloading' && state.total
      ? Math.min(100, Math.floor((100 * state.received) / state.total))
      : undefined;

  return (
    <section id="app-updates" className="appearance-settings update-settings" aria-label={t('appUpdates')}>
      <h2>{t('appUpdates')}</h2>
      {version && <p className="task-hint">{t('currentBuild', { version })}</p>}
      <label>
        {t('checkUpdatesOnStart')}
        <input
          type="checkbox"
          checked={auto}
          onChange={(event) => {
            const enabled = event.currentTarget.checked;
            localStorage.setItem(autoKey, String(enabled));
            setAuto(enabled);
          }}
        />
      </label>
      {auto && <p className="task-hint">{t('updateOptIn')}</p>}
      {state.stage === 'idle' && <p className="task-hint">{t('updateHint')}</p>}
      {state.stage === 'checking' && <p role="status">{t('checkingUpdates')}</p>}
      {state.stage === 'upToDate' && <p role="status">{t('upToDate')}</p>}
      {state.stage === 'deferred' && <p role="status">{t('updateDeferred')}</p>}
      {state.stage === 'error' && (
        <p className="status" role="alert">
          {t(state.message)}
        </p>
      )}
      {canCheck && (
        <button type="button" onClick={() => void updates.check()}>
          {t('checkUpdates')}
        </button>
      )}
      {state.stage === 'available' && (
        <>
          <p role="status">{t('updateAvailable', { version: state.version, current: state.current })}</p>
          <details open>
            <summary>{t('updateDetails')}</summary>
            <p className="update-notes">{state.notes?.trim() || t('noReleaseNotes')}</p>
          </details>
          <p className="task-hint">{t(isMac ? 'macInstallHint' : 'winInstallHint')}</p>
          <div className="update-actions">
            <button type="button" onClick={() => void updates.install()}>
              {t('downloadInstall')}
            </button>
            <button type="button" onClick={() => void updates.later()}>
              {t('later')}
            </button>
          </div>
        </>
      )}
      {state.stage === 'downloading' && (
        <>
          <p role="status">{t('downloadingUpdate')}</p>
          <progress max={100} value={percent} aria-label={t('updateProgress')} />
          {percent !== undefined && <span className="task-hint">{number(percent / 100, { style: 'percent' })}</span>}
        </>
      )}
      {state.stage === 'installing' && <p role="status">{t(isMac ? 'installingUpdate' : 'openingInstaller')}</p>}
      {state.stage === 'restartRequired' && (
        <>
          <p role="status">{t('restartRequired', { version: state.version })}</p>
          {state.error && (
            <p className="status" role="alert">
              {t(state.error)}
            </p>
          )}
          <div className="update-actions">
            <button type="button" disabled={state.restarting} onClick={() => void updates.restart()}>
              {t('restartNow')}
            </button>
            {!state.deferred && (
              <button type="button" disabled={state.restarting} onClick={updates.restartLater}>
                {t('later')}
              </button>
            )}
          </div>
        </>
      )}
    </section>
  );
}
