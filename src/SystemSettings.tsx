import { useI18n } from './i18n/context.js';
import { useState } from 'react';
import { isMac, saveBehavior, setClickThrough, setLaunchAtLogin } from './desktop';
import type { Behavior, Integration, StartupPage, WindowMode } from './desktop';

const shortcuts = [
  ['Show or hide', 'shortcutShow', 'T'], ['New task', 'newTask', 'N'], ['Search', 'search', 'F'],
  ['Settings', 'settings', 'S'], ['Restore mouse interaction', 'shortcutRestoreMouse', 'R'],
] as const;

export function SystemSettings({ system, onUpdate }: {
  system: Integration;
  onUpdate: (update: Partial<Integration>) => void;
}) {
  const { t } = useI18n();
  const [whitelist, setWhitelist] = useState(system.preferences.whitelist.join('\n'));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const preferences = system.preferences;

  async function update(action: () => Promise<Partial<Integration>>) {
    setBusy(true);
    try {
      onUpdate(await action());
      setError(false);
    } catch (reason) {
      console.error('Kairos behavior:', reason);
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  function save(change: Partial<Behavior>) {
    void update(async () => {
      const next = await saveBehavior({ ...preferences, ...change });
      if (change.whitelist) setWhitelist(next.whitelist.join('\n'));
      return { preferences: next };
    });
  }

  return <section className="appearance-settings system-settings" aria-label={t('behavior')}>
    <h2>{t('behavior')}</h2>
    <fieldset disabled={busy}>
      <label>{t('launchAtLogin')}<input type="checkbox" checked={system.startup ?? false} disabled={system.startup === null}
        onChange={(event) => { const checked = event.target.checked; void update(async () => ({ startup: await setLaunchAtLogin(checked) })); }} /></label>
      <label>{t('startupPage')}<select value={preferences.startupPage} onChange={(event) => save({ startupPage: event.target.value as StartupPage })}>
        <option value="tasks">{t('tasks')}</option><option value="completed">{t('completed')}</option><option value="statistics">{t('statistics')}</option>
      </select></label>
      <label>{t('windowMode')}<select value={preferences.windowMode} onChange={(event) => save({ windowMode: event.target.value as WindowMode })}>
        <option value="smart">{t('smart')}</option><option value="desktop">{t(isMac ? 'normalWindow' : 'desktopWindow')}</option><option value="alwaysOnTop">{t('alwaysOnTop')}</option>
      </select></label>
      {preferences.windowMode === 'smart' && <form className="task-form smart-preferences" onSubmit={(event) => {
        event.preventDefault();
        save({ whitelist: whitelist.split('\n') });
      }}>
        <label>{t('smartWhitelist')}<textarea rows={2} value={whitelist} placeholder={isMac ? 'Safari\ncom.apple.TextEdit' : 'example.exe'}
          onChange={(event) => setWhitelist(event.target.value)} /></label>
        <p className="task-hint">{t(isMac ? 'macWhitelistHint' : 'winWhitelistHint')}</p>
        <button type="submit" disabled={whitelist === preferences.whitelist.join('\n')}>{t('saveWhitelist')}</button>
      </form>}
      <label>{t('clickThrough')}<input type="checkbox" checked={system.clickThrough}
        onChange={(event) => { const checked = event.target.checked; void update(async () => ({ clickThrough: await setClickThrough(checked) })); }} /></label>
      <p className="task-hint">{t(isMac ? 'macClickThroughHint' : 'winClickThroughHint')}</p>
    </fieldset>
    <details className="integration-shortcuts">
      <summary>{t('globalShortcuts')}</summary>
      <dl>{shortcuts.map(([id, label, key]) => <div key={id}><dt>{t(label)}</dt>
        <dd>{system.unavailableShortcuts.includes(id) ? t('unavailable') : <kbd>{isMac ? '⌘⌥⇧' : 'Ctrl+Alt+Shift+'}{key}</kbd>}</dd>
      </div>)}</dl>
    </details>
    {system.unavailableShortcuts.length > 0 && <p className="task-hint" role="status">{t(isMac ? 'macShortcutUnavailable' : 'winShortcutUnavailable')}</p>}
    {error && <p className="status" role="alert">{t('behaviorFailed')}</p>}
  </section>;
}
