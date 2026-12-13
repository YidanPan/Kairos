import { useI18n } from './i18n/context.js';
import { useState } from 'react';
import { isMac, saveBehavior, setClickThrough, setLaunchAtLogin } from './desktop';
import type { Behavior, Integration, StartupPage, WindowMode } from './desktop';

const shortcuts = [
  ['Show or hide', 'T', 'shortcutShow'],
  ['New task', 'N', 'newTaskLabel'],
  ['Search', 'F', 'search'],
  ['Settings', 'S', 'settings'],
  ['Restore mouse interaction', 'R', 'shortcutRestoreMouse'],
] as const;

export function SystemSettings({
  system,
  onUpdate,
}: {
  system: Integration;
  onUpdate: (update: Partial<Integration>) => void;
}) {
  const { t } = useI18n();
  const [whitelist, setWhitelist] = useState(system.preferences.whitelist.join('\n'));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const preferences = system.preferences;
  const [keys, setKeys] = useState(() =>
    preferences.shortcuts?.length === 5 ? preferences.shortcuts : shortcuts.map(([, key]) => key),
  );

  async function update(action: () => Promise<Partial<Integration>>) {
    setBusy(true);
    try {
      onUpdate(await action());
      setError('');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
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

  return (
    <section className="appearance-settings system-settings" aria-label={t('behaviorLabel')}>
      <h2>{t('behaviorLabel')}</h2>
      <fieldset disabled={busy}>
        <label>
          {t('launchAtLogin')}
          <input
            type="checkbox"
            checked={system.startup ?? false}
            disabled={system.startup === null}
            onChange={(event) => {
              const checked = event.target.checked;
              void update(async () => ({ startup: await setLaunchAtLogin(checked) }));
            }}
          />
        </label>
        <label>
          {t('startupPage')}
          <select
            value={preferences.startupPage}
            onChange={(event) => save({ startupPage: event.target.value as StartupPage })}
          >
            <option value="tasks">{t('tasks')}</option>
            <option value="completed">{t('completed')}</option>
            <option value="statistics">{t('statistics')}</option>
          </select>
        </label>
        <label>
          {t('windowMode')}
          <select
            value={preferences.windowMode}
            onChange={(event) => save({ windowMode: event.target.value as WindowMode })}
          >
            <option value="smart">{t('smart')}</option>
            <option value="desktop">{isMac ? t('normalWindow') : t('desktopWindow')}</option>
            <option value="alwaysOnTop">{t('alwaysOnTop')}</option>
          </select>
        </label>
        {preferences.windowMode === 'smart' && (
          <form
            className="task-form smart-preferences"
            onSubmit={(event) => {
              event.preventDefault();
              save({ whitelist: whitelist.split('\n') });
            }}
          >
            <label>
              {t('smartWhitelist')}
              <textarea
                rows={2}
                value={whitelist}
                placeholder={isMac ? 'Safari\ncom.apple.TextEdit' : 'example.exe'}
                onChange={(event) => setWhitelist(event.target.value)}
              />
            </label>
            <p className="task-hint">
              {isMac ? t('oneAppNameOrBundleId') : t('oneExeFilenamePerLine')} {t('leaveEmptyToAllowAllApps')}
            </p>
            <button type="submit" disabled={whitelist === preferences.whitelist.join('\n')}>
              {t('saveWhitelist')}
            </button>
          </form>
        )}
        <label>
          {t('clickThrough')}
          <input
            type="checkbox"
            checked={system.clickThrough}
            onChange={(event) => {
              const checked = event.target.checked;
              void update(async () => ({ clickThrough: await setClickThrough(checked) }));
            }}
          />
        </label>
        <p className="task-hint">
          {t('chooseRestoreMouseInteractionFromThe')} {isMac ? t('kairosMenuBarIcon') : t('tray')}{' '}
          {t('toTurnClickThroughOff')}
        </p>
      </fieldset>
      <details className="integration-shortcuts">
        <summary>{t('globalShortcuts')}</summary>
        <dl>
          {shortcuts.map(([label, , labelKey], index) => (
            <div key={label}>
              <dt>{t(labelKey)}</dt>
              <dd>
                {system.unavailableShortcuts.includes(label) && <small>{t('unavailable')}</small>}
                <kbd>{isMac ? '⌘⌥⇧' : 'Ctrl+Alt+Shift+'}</kbd>
                <select
                  aria-label={t(labelKey)}
                  value={keys[index]}
                  onChange={(e) => setKeys(keys.map((k, i) => (i === index ? e.target.value : k)))}
                >
                  {Array.from('ABCDEFGHIJKLMNOPQRSTUVWXYZ', (letter) => (
                    <option key={letter}>{letter}</option>
                  ))}
                </select>
              </dd>
            </div>
          ))}
        </dl>
        <p className="task-hint">{t('useDistinctLettersChangesApplyAfter')}</p>
        <button
          disabled={busy || new Set(keys).size !== 5 || keys.join('') === (preferences.shortcuts?.join('') || 'TNFSR')}
          onClick={() => save({ shortcuts: keys })}
        >
          {t('saveShortcuts')}
        </button>
      </details>
      {system.unavailableShortcuts.length > 0 && (
        <p className="task-hint" role="status">
          {t('someShortcutsAreUnavailableUseThe')} {isMac ? t('menuBar') : t('tray')} {t('orTaskPanel')}
        </p>
      )}
      {error && (
        <p className="status" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
