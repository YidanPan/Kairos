import { useI18n } from './i18n/context.js';
import { useCallback, useEffect, useRef, useState } from 'react';
import { listen } from '@tauri-apps/api/event';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { LanguageSettings } from './i18n/LanguageSettings';
import { DataSettings } from './DataSettings';
import { getStorageInfo, integrationStatus, isDesktop, isMac, usesPrimaryModifier } from './desktop';
import type { DailyGreeting, Integration } from './desktop';
import { NotificationSettings } from './ReminderControls';
import { GreetingSettings } from './GreetingSettings';
import { SystemSettings } from './SystemSettings';
import { TaskWorkspace } from './TaskWorkspace';
import { UpdateSettings } from './UpdateSettings';
import { localDay } from './taskModel';
import { connectPanel, defaultAppearance, resizeHandles, setBackdrop, startPanelGesture } from './panel';
import type { Appearance, Panel, Theme, Transparency } from './panel';

type StorageState = { status: 'loading' } | { status: 'ready'; dailyGreeting: DailyGreeting | null } | { status: 'error' };

const dateOptions = {
  weekday: 'long', month: 'long', day: 'numeric',
} as const;

export function App() {
  const { t, date } = useI18n();
  const [storage, setStorage] = useState<StorageState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [now, setNow] = useState(() => new Date());
  const [panel, setPanel] = useState<Panel>();
  const [appearance, setAppearance] = useState(defaultAppearance);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [integration, setIntegration] = useState<Integration | null>();
  const [windowError, setWindowError] = useState(false);
  const [backdrop, setBackdropActive] = useState(false);
  const [systemDark, setSystemDark] = useState(() => matchMedia('(prefers-color-scheme: dark)').matches);
  const chrome = useRef<HTMLElement>(null);
  const taskContent = useRef<HTMLDivElement>(null);
  const settingsContent = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const showSettings = useCallback(() => setSettingsOpen(true), []);
  const showTasks = useCallback(() => {
    if (!document.querySelector('.settings-body dialog[open]')) setSettingsOpen(false);
  }, []);
  const panelWindow = isDesktop ? getCurrentWindow() : null;
  const dark = appearance.theme === 'dark' || (appearance.theme === 'system' && systemDark);
  const closeLabel = t(isMac ? 'hideWindow' : 'closeToTray');
  const today = localDay(now);
  const customGreeting = storage.status === 'ready' && storage.dailyGreeting?.date === today ? storage.dailyGreeting.text : '';
  const hour = now.getHours();
  const defaultGreeting = t(hour < 12 ? 'goodMorning' : hour < 18 ? 'goodAfternoon' : 'goodEvening');

  function reportWindowError(error: unknown) {
    console.error('Kairos window:', error);
    setWindowError(true);
  }

  function updateIntegration(update: Partial<Integration>) {
    setIntegration((current) => current ? { ...current, ...update } : current);
  }

  useEffect(() => {
    const media = matchMedia('(prefers-color-scheme: dark)');
    const update = ({ matches }: MediaQueryListEvent) => setSystemDark(matches);
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    if (!isDesktop) return;
    const lifetime = new AbortController();
    const releaseTray = listen('kairos-open-settings', showSettings);
    void releaseTray.catch(reportWindowError);
    const releaseInteraction = listen<boolean>('kairos-click-through', (event) => updateIntegration({ clickThrough: event.payload }));
    void releaseInteraction.catch(reportWindowError);
    void connectPanel(lifetime.signal, reportWindowError).then((controller) => {
      if (controller && !lifetime.signal.aborted) {
        setAppearance(controller.appearance);
        setPanel(controller);
      }
    }).catch(reportWindowError);
    return () => {
      lifetime.abort();
      void releaseTray.then((unlisten) => unlisten(), () => undefined);
      void releaseInteraction.then((unlisten) => unlisten(), () => undefined);
    };
  }, [showSettings]);

  useEffect(() => {
    if (!isDesktop) return;
    let active = true;
    void integrationStatus().then(
      (status) => { if (active) setIntegration(status); },
      (error: unknown) => { if (active) { setIntegration(null); reportWindowError(error); } },
    );
    const keyboard = (event: KeyboardEvent) => {
      if (usesPrimaryModifier(event) && !event.altKey && !event.shiftKey && event.key === ',' && !document.querySelector('dialog[open]')) {
        event.preventDefault();
        showSettings();
      }
    };
    window.addEventListener('keydown', keyboard);
    return () => { active = false; window.removeEventListener('keydown', keyboard); };
  }, [showSettings]);

  useEffect(() => {
    if (!panel) return;
    let active = true;
    void setBackdrop(appearance, dark).then(
      (supported) => { if (active) setBackdropActive(supported); },
      () => { if (active) setBackdropActive(false); },
    );
    return () => { active = false; };
  }, [appearance, dark, panel]);

  useEffect(() => {
    const body = settingsOpen ? settingsContent.current : taskContent.current;
    if (!panel || !chrome.current || !body) return;
    const bar = chrome.current;
    const fit = () => panel.fit(Math.ceil(bar.offsetHeight + body.offsetHeight + 2));
    const observer = new ResizeObserver(fit);
    observer.observe(bar);
    observer.observe(body);
    return () => observer.disconnect();
  }, [panel, settingsOpen]);

  useEffect(() => {
    let timer: number;
    const refreshDate = () => {
      window.clearTimeout(timer);
      const date = new Date();
      setNow(date);
      const midnight = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);
      timer = window.setTimeout(refreshDate, Math.min(30_000, midnight.getTime() - date.getTime()));
    };
    refreshDate();
    window.addEventListener('focus', refreshDate);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('focus', refreshDate);
    };
  }, []);

  useEffect(() => {
    if (settingsOpen) title.current?.focus();
  }, [settingsOpen]);

  useEffect(() => {
    if (!isDesktop) return;

    let active = true;
    getStorageInfo().then(
      ({ dailyGreeting }) => { if (active) setStorage({ status: 'ready', dailyGreeting }); },
      (error: unknown) => {
        if (active) {
          console.error('Kairos storage:', error);
          setStorage({ status: 'error' });
        }
      },
    );
    return () => { active = false; };
  }, [attempt]);

  function retryStorage() {
    setStorage({ status: 'loading' });
    setAttempt((previous) => previous + 1);
  }

  function updateAppearance(next: Appearance) {
    setAppearance(next);
    void panel?.updateAppearance(next);
  }

  function updateGreeting(dailyGreeting: DailyGreeting | null) {
    setNow(new Date());
    setStorage((current) => current.status === 'ready' ? { status: 'ready', dailyGreeting } : current);
  }

  const storageError = storage.status === 'error' && <div className="storage-error">
    <p className="status" role="alert">{t('storageFailed')}</p>
    <button type="button" onClick={retryStorage}>{t('tryAgain')}</button>
  </div>;
  const windowStatus = windowError && <p className="status" role="alert">{t('windowFailed')}</p>;

  return (
    <main className="panel" data-platform={isMac ? 'macos' : undefined} data-theme={dark ? 'dark' : 'light'}
      data-transparency={isMac && !backdrop ? 'solid' : appearance.transparency} data-backdrop={backdrop}>
      <header className="panel-header" ref={chrome}>
        {panelWindow && (
          <div className="window-controls" aria-label={t('windowControls')}>
            <button className="window-control close" type="button" aria-label={closeLabel} title={closeLabel} onClick={() => void panelWindow.hide().catch(reportWindowError)}><span aria-hidden="true">×</span></button>
            <button className="window-control minimize" type="button" aria-label={t('minimize')} title={t('minimize')} onClick={() => void panelWindow.minimize().catch(reportWindowError)}><span aria-hidden="true">−</span></button>
            <button className="window-control expand" type="button" aria-label={t('expandRestore')} title={t('expandRestore')} onClick={() => void panel?.toggleExpanded()} disabled={!panel}><span aria-hidden="true">+</span></button>
          </div>
        )}
        <div className="title-region" onPointerDown={(event) => {
          if (panelWindow) startPanelGesture(event, 'Move', reportWindowError);
        }}>
          <h1 ref={title} tabIndex={settingsOpen ? -1 : undefined}>{settingsOpen ? t('settings') : 'Kairos'}</h1>
        </div>
        <button className="settings-button" type="button" onClick={settingsOpen ? showTasks : showSettings}>{t(settingsOpen ? 'backToTasks' : 'settings')}</button>
      </header>
      <div className="panel-scroll" hidden={settingsOpen}>
        <div className={storage.status === 'ready' ? 'panel-body task-board-body' : 'panel-body'} ref={taskContent}>
          {storage.status !== 'ready' && <><time>{date(now, dateOptions)}</time><p className="tagline">{t('brandTagline')}</p></>}
          {!isDesktop && <p className="status">{t('desktopStorage')}</p>}
          {isDesktop && storage.status === 'loading' && <p className="status" role="status">{t('openingStorage')}</p>}
          {storageError}
          {windowStatus}
          {isDesktop && storage.status === 'ready' && integration !== undefined && <TaskWorkspace active={!settingsOpen}
            greeting={customGreeting || defaultGreeting} isDefaultGreeting={!customGreeting} startupPage={integration?.preferences.startupPage} onOpenSettings={showSettings} onShowTasks={showTasks} />}
        </div>
      </div>
      {settingsOpen && <div className="panel-scroll" role="region" aria-label={t('settings')}>
        <div className="panel-body settings-body" ref={settingsContent}>
          {windowStatus}
          <LanguageSettings />
          <section id="appearance-settings" className="appearance-settings" aria-label={t('appearance')}>
            <h2>{t('appearance')}</h2>
            <label>
              {t('theme')}
              <select value={appearance.theme} onChange={(event) => updateAppearance({ ...appearance, theme: event.target.value as Theme })}>
                <option value="system">{t('followSystem')}</option>
                <option value="light">{t('light')}</option>
                <option value="dark">{t('dark')}</option>
              </select>
            </label>
            <label>
              {t('transparency')}
              <select value={appearance.transparency} onChange={(event) => updateAppearance({ ...appearance, transparency: event.target.value as Transparency })}>
                <option value="solid">{t('solid')}</option>
                <option value="light">{t('transparencyLight')}</option>
                <option value="medium">{t('medium')}</option>
                <option value="transparent">{t('transparent')}</option>
              </select>
            </label>
            {storage.status === 'ready' && <GreetingSettings key={today} greeting={customGreeting} onSave={updateGreeting} />}
          </section>
          {integration && <SystemSettings system={integration} onUpdate={updateIntegration} />}
          {isDesktop && storage.status === 'ready' && <NotificationSettings />}
          {isDesktop && storage.status === 'ready' && <DataSettings />}
          {isDesktop && <UpdateSettings />}
          {storageError}
        </div>
      </div>}
      {panelWindow && resizeHandles.map((direction) => (
        <div key={direction} className="resize-handle" data-direction={direction} aria-hidden="true" onPointerDown={(event) => {
          startPanelGesture(event, direction, reportWindowError);
        }} />
      ))}
    </main>
  );
}
