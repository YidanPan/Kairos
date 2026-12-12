import type { Key } from './i18n/core.js';

export type DownloadEvent =
  | { event: 'Started'; data: { contentLength?: number } }
  | { event: 'Progress'; data: { chunkLength: number } }
  | { event: 'Finished' };

export interface Candidate {
  currentVersion: string;
  version: string;
  body?: string;
  download: (progress: (event: DownloadEvent) => void) => Promise<void>;
  install: () => Promise<void>;
  close: () => Promise<void>;
}

type State =
  | { stage: 'idle' | 'checking' | 'upToDate' | 'deferred' | 'installing' }
  | { stage: 'available'; current: string; version: string; notes?: string }
  | { stage: 'downloading'; received: number; total?: number }
  | { stage: 'restartRequired'; version: string; deferred?: boolean; restarting?: boolean; error?: Key }
  | { stage: 'error'; message: Key };

interface Updater {
  check: () => Promise<Candidate | null>;
  relaunch: () => Promise<void>;
  windows: boolean;
}

function checkError(reason: unknown): Key {
  const message = String(reason);
  if (/json|decod|expected|invalid type|missing field/i.test(message)) {
    return 'updateInvalid';
  }
  return 'updateCheckFailed';
}

function downloadError(reason: unknown): Key {
  if (/signature|public key|minisign|verify|signed.*version|version.*signed/i.test(String(reason))) {
    return 'updateBadSignature';
  }
  return 'updateDownloadFailed';
}

export function createUpdateController(api: Updater) {
  let update: Candidate | null = null;
  let state: State = { stage: 'idle' };
  const listeners = new Set<() => void>();

  function set(next: State) {
    state = next;
    listeners.forEach((listener) => listener());
  }

  async function check() {
    if (!['idle', 'upToDate', 'deferred', 'error'].includes(state.stage)) return;
    set({ stage: 'checking' });
    try {
      update = await api.check();
      set(update ? { stage: 'available', current: update.currentVersion, version: update.version, notes: update.body }
        : { stage: 'upToDate' });
    } catch (reason) {
      set({ stage: 'error', message: checkError(reason) });
    }
  }

  async function later() {
    if (!update || state.stage !== 'available') return;
    const candidate = update;
    update = null;
    await candidate.close().catch(() => undefined);
    set({ stage: 'deferred' });
  }

  async function install() {
    if (!update || state.stage !== 'available') return;
    const candidate = update;
    update = null;
    let received = 0;
    let total: number | undefined;
    set({ stage: 'downloading', received });
    try {
      await candidate.download((event) => {
        if (event.event === 'Started') total = event.data.contentLength || undefined;
        if (event.event === 'Progress') received += event.data.chunkLength;
        set({ stage: 'downloading', received, total });
      });
    } catch (reason) {
      await candidate.close().catch(() => undefined);
      set({ stage: 'error', message: downloadError(reason) });
      return;
    }

    set({ stage: 'installing' });
    try {
      await candidate.install();
      // Windows hands off to NSIS and exits. Only macOS reports a completed installation here.
      if (!api.windows) set({ stage: 'restartRequired', version: candidate.version });
    } catch {
      await candidate.close().catch(() => undefined);
      set({ stage: 'error', message: 'updateInstallFailed' });
    }
  }

  function restartLater() {
    if (state.stage === 'restartRequired' && !state.restarting) set({ ...state, deferred: true });
  }

  async function restart() {
    if (state.stage !== 'restartRequired' || state.restarting) return;
    const pending = state;
    set({ ...pending, restarting: true, error: undefined });
    try {
      await api.relaunch();
    } catch {
      set({ ...pending, error: 'updateRestartFailed' });
    }
  }

  return {
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    getSnapshot: () => state,
    check, later, install, restart, restartLater,
  };
}

// The caller opts in. A scheduled check never installs or downloads an update.
export function scheduleChecks(check: () => Promise<void>, clock: Pick<Window,'setInterval'|'clearInterval'>) {
  const run = () => { void check(); };
  run();
  const id = clock.setInterval(run, 24 * 60 * 60 * 1000);
  return () => clock.clearInterval(id);
}
