import { useSyncExternalStore } from 'react';
import { Channel, invoke } from '@tauri-apps/api/core';
import { relaunch } from '@tauri-apps/plugin-process';
import { createUpdateController } from './updateController';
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

export function UpdateSettings() {
  const state = useSyncExternalStore(updates.subscribe, updates.getSnapshot);
  const canCheck = ['idle', 'upToDate', 'deferred', 'error'].includes(state.stage);
  const percent = state.stage === 'downloading' && state.total
    ? Math.min(100, Math.floor(100 * state.received / state.total)) : undefined;

  return <section className="appearance-settings update-settings" aria-label="App updates">
    <h2>App Updates</h2>
    {state.stage === 'idle' && <p className="task-hint">Check GitHub Releases for a new stable version of Kairos.</p>}
    {state.stage === 'checking' && <p role="status">Checking for updates…</p>}
    {state.stage === 'upToDate' && <p role="status">Kairos is up to date.</p>}
    {state.stage === 'deferred' && <p role="status">Update postponed.</p>}
    {state.stage === 'error' && <p className="status" role="alert">{state.message}</p>}
    {canCheck && <button type="button" onClick={() => void updates.check()}>Check for Updates</button>}
    {state.stage === 'available' && <>
      <p role="status">Kairos {state.version} is available. You’re using {state.current}.</p>
      <p className="update-notes">{state.notes?.trim() || 'Release notes are unavailable for this version.'}</p>
      <p className="task-hint">{isMac ? 'You can restart Kairos after installation.' : 'Kairos will close when the Windows installer opens.'}</p>
      <div className="update-actions">
        <button type="button" onClick={() => void updates.install()}>Download and Install</button>
        <button type="button" onClick={() => void updates.later()}>Later</button>
      </div>
    </>}
    {state.stage === 'downloading' && <>
      <p role="status">Downloading the update…</p>
      <progress max={100} value={percent} aria-label="Update download progress" />
      {percent !== undefined && <span className="task-hint">{percent}%</span>}
    </>}
    {state.stage === 'installing' && <p role="status">{isMac ? 'Installing the verified update…' : 'Opening the Windows installer…'}</p>}
    {state.stage === 'restartRequired' && <>
      <p role="status">Kairos {state.version} is installed. Restart Kairos to use it.</p>
      {state.error && <p className="status" role="alert">{state.error}</p>}
      <div className="update-actions">
        <button type="button" disabled={state.restarting} onClick={() => void updates.restart()}>Restart Now</button>
        {!state.deferred && <button type="button" disabled={state.restarting} onClick={updates.restartLater}>Later</button>}
      </div>
    </>}
  </section>;
}
