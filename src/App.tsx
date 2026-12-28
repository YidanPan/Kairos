import { useI18n } from './i18n/context.js';
import { useCallback, useEffect, useRef, useState } from 'react';
import { LanguageSettings } from './i18n/LanguageSettings';
import { UpdateSettings, UpdateNotice } from './UpdateSettings';
import { listen } from '@tauri-apps/api/event';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { ModeSwitch } from './PlanningControls';
import type { Mode } from './PlanningControls';
import { Transfer } from './Transfer';
import { DataSettings } from './DataSettings';
import { demo, getStorageInfo, integrationStatus, isDesktop, isMac, usesPrimaryModifier } from './desktop';
import type { DailyGreeting, Integration } from './desktop';
import { GreetingSettings } from './GreetingSettings';
import { SystemSettings } from './SystemSettings';
import { TaskWorkspace } from './TaskWorkspace';
import { localDay } from './taskModel';
import { connectPanel, defaultAppearance, resizeHandles, setBackdrop } from './panel';
import type { Appearance, Panel, Theme, Transparency } from './panel';

type StorageState =
  | { status: 'loading' }
  | { status: 'ready'; dailyGreeting: DailyGreeting | null }
  | { status: 'error'; message: string };

export function App() {
  const { t, locale } = useI18n();
  const dateFormat = new Intl.DateTimeFormat(locale, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });
  const [mode, setMode] = useState<Mode>(() =>
    localStorage.getItem('mode') === 'compact'
      ? 'compact'
      : localStorage.getItem('mode') === 'focus'
        ? 'focus'
        : 'standard',
  );
  const initialMode = useRef(mode);
  const changeMode = useCallback((value: Mode) => {
    localStorage.setItem('mode', value);
    setMode(value);
  }, []);
  const [storage, setStorage] = useState<StorageState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [now, setNow] = useState(() => new Date());
  const [panel, setPanel] = useState<Panel>();
  const [appearance, setAppearance] = useState(defaultAppearance);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [integration, setIntegration] = useState<Integration | null>();
  const [windowError, setWindowError] = useState('');
  const [backdrop, setBackdropActive] = useState(false);
  const [systemDark, setSystemDark] = useState(() => matchMedia('(prefers-color-scheme: dark)').matches);
  const chrome = useRef<HTMLElement>(null);
  const reflection = useRef<HTMLDivElement>(null);
  const glass = appearance.transparency === 'glass';
  const taskContent = useRef<HTMLDivElement>(null);
  const settingsContent = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const showSettings = useCallback(() => setSettingsOpen(true), []);
  const showTasks = useCallback(() => {
    if (!document.querySelector('.settings-body dialog[open]')) setSettingsOpen(false);
  }, []);
  const panelWindow = isDesktop && !demo ? getCurrentWindow() : null;
  const dark = appearance.theme === 'dark' || (appearance.theme === 'system' && systemDark);
  const closeLabel = isMac ? t('hideWindow') : t('closeToTray');
  const today = localDay(now);
  const customGreeting =
    storage.status === 'ready' && storage.dailyGreeting?.date === today ? storage.dailyGreeting.text : '';
  const hour = now.getHours();
  const defaultGreeting = hour < 12 ? t('goodMorning') : hour < 18 ? t('goodAfternoon') : t('goodEvening');

  function reportWindowError(error: unknown) {
    setWindowError(error instanceof Error ? error.message : String(error));
  }

  function updateIntegration(update: Partial<Integration>) {
    setIntegration((current) => (current ? { ...current, ...update } : current));
  }

  useEffect(() => {
    const media = matchMedia('(prefers-color-scheme: dark)');
    const update = ({ matches }: MediaQueryListEvent) => setSystemDark(matches);
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    if (!isDesktop) return;
    if (demo) return;
    const lifetime = new AbortController();
    const releaseTray = listen('kairos-open-settings', showSettings);
    void releaseTray.catch(reportWindowError);
    const releaseInteraction = listen<boolean>('kairos-click-through', (event) =>
      updateIntegration({ clickThrough: event.payload }),
    );
    void releaseInteraction.catch(reportWindowError);
    void connectPanel(lifetime.signal, reportWindowError, initialMode.current)
      .then((controller) => {
        if (controller && !lifetime.signal.aborted) {
          setAppearance(controller.appearance);
          setPanel(controller);
        }
      })
      .catch(reportWindowError);
    return () => {
      lifetime.abort();
      void releaseTray.then(
        (unlisten) => unlisten(),
        () => undefined,
      );
      void releaseInteraction.then(
        (unlisten) => unlisten(),
        () => undefined,
      );
    };
  }, [showSettings]);

  useEffect(() => {
    if (!isDesktop) return;
    let active = true;
    void integrationStatus().then(
      (status) => {
        if (active) setIntegration(status);
      },
      (error: unknown) => {
        if (active) {
          setIntegration(null);
          reportWindowError(error);
        }
      },
    );
    const keyboard = (event: KeyboardEvent) => {
      if (
        usesPrimaryModifier(event) &&
        !event.altKey &&
        !event.shiftKey &&
        event.key === ',' &&
        !document.querySelector('dialog[open]')
      ) {
        event.preventDefault();
        showSettings();
      }
    };
    window.addEventListener('keydown', keyboard);
    return () => {
      active = false;
      window.removeEventListener('keydown', keyboard);
    };
  }, [showSettings]);

  useEffect(() => {
    if (!panel) return;
    let active = true;
    void setBackdrop(appearance.transparency).then(
      (supported) => {
        if (active) setBackdropActive(supported);
      },
      () => {
        if (active) setBackdropActive(false);
      },
    );
    return () => {
      active = false;
    };
  }, [appearance.transparency, panel]);

  useEffect(() => {
    const body = settingsOpen ? settingsContent.current : taskContent.current;
    if (!panel || !chrome.current || !body) return;
    const bar = chrome.current;
    const fit = () => panel.fit(Math.ceil(bar.offsetHeight + body.offsetHeight + 2), settingsOpen ? 'settings' : mode);
    const observer = new ResizeObserver(fit);
    observer.observe(bar);
    observer.observe(body);
    return () => observer.disconnect();
  }, [panel, settingsOpen, mode]);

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
      ({ dailyGreeting }) => {
        if (active) setStorage({ status: 'ready', dailyGreeting });
      },
      (error: unknown) => {
        if (active)
          setStorage({
            status: 'error',
            message: typeof error === 'string' ? error : t('storageFailed'),
          });
      },
    );
    return () => {
      active = false;
    };
  }, [attempt, t]);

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
    setStorage((current) => (current.status === 'ready' ? { status: 'ready', dailyGreeting } : current));
  }

  const storageError = storage.status === 'error' && (
    <div className="storage-error">
      <p className="status" role="alert">
        {storage.message}
      </p>
      <button type="button" onClick={retryStorage}>
        {t('tryAgain')}
      </button>
    </div>
  );
  const windowStatus = windowError && (
    <p className="status" role="alert">
      {windowError}
    </p>
  );

  return (
    <main
      className="panel"
      data-platform={isMac ? 'macos' : undefined}
      data-theme={dark ? 'dark' : 'light'}
      data-transparency={isMac && !backdrop && !glass ? 'solid' : appearance.transparency}
      data-backdrop={backdrop}
      onPointerMove={glass ? (event) => {
        if (event.buttons || event.pointerType !== 'mouse') return;
        reflection.current?.style.setProperty('--glint-x', event.clientX + 'px');
        reflection.current?.style.setProperty('--glint-y', event.clientY + 'px');
      } : undefined}
    >
      {glass && <div className="glass-reflection" aria-hidden="true" ref={reflection} />}
      <header className="panel-header" ref={chrome}>
        {panelWindow && (
          <div className="window-controls" aria-label={t('windowControls')}>
            <button
              className="window-control close"
              type="button"
              aria-label={closeLabel}
              title={closeLabel}
              onClick={() => void panelWindow.hide().catch(reportWindowError)}
            >
              <span aria-hidden="true">×</span>
            </button>
            <button
              className="window-control minimize"
              type="button"
              aria-label={t('minimize')}
              title={t('minimize')}
              onClick={() => void panelWindow.minimize().catch(reportWindowError)}
            >
              <span aria-hidden="true">−</span>
            </button>
            <button
              className="window-control expand"
              type="button"
              aria-label={t('expandRestore')}
              title={t('expandRestore')}
              onClick={() => void panel?.toggleExpanded()}
              disabled={!panel}
            >
              <span aria-hidden="true">+</span>
            </button>
          </div>
        )}
        <div
          className="title-region"
          onPointerDown={(event) => {
            panel?.startGesture(event, 'Move');
          }}
        >
          <h1 ref={title} tabIndex={settingsOpen ? -1 : undefined}>
            {settingsOpen ? t('settings') : demo ? 'Kairos · Demo' : 'Kairos'}
          </h1>
        </div>
        {!settingsOpen && (
          <>
            <ModeSwitch mode={mode} change={changeMode} />
            <button
              className="icon-button"
              aria-label={t('search')}
              title={t('search')}
              onClick={() => window.dispatchEvent(new Event('kairos-find'))}
            >
              <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="10" cy="10" r="7" />
                <path d="m15 15 6 6" />
              </svg>
            </button>
          </>
        )}
        <button className="settings-button" type="button" onClick={settingsOpen ? showTasks : showSettings}>
          {settingsOpen ? t('backToTasks') : t('settings')}
        </button>
      </header>
      <div className="panel-scroll" hidden={settingsOpen}>
        <div className={storage.status === 'ready' ? 'panel-body task-board-body' : 'panel-body'} ref={taskContent}>
          {isDesktop && !demo && <UpdateNotice onOpen={showSettings} />}
          {storage.status !== 'ready' && (
            <>
              <time>{dateFormat.format(now)}</time>
              <p className="tagline">{t('brandTagline')}</p>
            </>
          )}
          {!isDesktop && <p className="status">{t('desktopStorage')}</p>}
          {isDesktop && storage.status === 'loading' && (
            <p className="status" role="status">
              {t('openingStorage')}
            </p>
          )}
          {storageError}
          {windowStatus}
          {isDesktop && storage.status === 'ready' && integration !== undefined && (
            <TaskWorkspace
              mode={mode}
              changeMode={changeMode}
              active={!settingsOpen}
              greeting={customGreeting || defaultGreeting}
              defaultGreeting={!customGreeting}
              startupPage={integration?.preferences.startupPage}
              onOpenSettings={showSettings}
              onShowTasks={showTasks}
            />
          )}
        </div>
      </div>
      <div hidden={!settingsOpen} className="panel-scroll" role="region" aria-label={t('settings')}>
        <div className="panel-body settings-body" ref={settingsContent}>
          {windowStatus}
          {isDesktop && !demo && <UpdateSettings />}
          <LanguageSettings />
          <section id="appearance-settings" className="appearance-settings" aria-label={t('appearance')}>
            <h2>{t('appearance')}</h2>
            <label>
              {t('theme')}
              <select
                value={appearance.theme}
                onChange={(event) => updateAppearance({ ...appearance, theme: event.target.value as Theme })}
              >
                <option value="system">{t('followSystem')}</option>
                <option value="light">{t('light')}</option>
                <option value="dark">{t('dark')}</option>
              </select>
            </label>
            <label>
              {t('transparency')}
              <select
                value={appearance.transparency}
                onChange={(event) =>
                  updateAppearance({ ...appearance, transparency: event.target.value as Transparency })
                }
              >
                <option value="solid">{t('solid')}</option>
                <option value="light">{t('transparencyLight')}</option>
                <option value="medium">{t('medium')}</option>
                <option value="transparent">{t('transparent')}</option>
                <option value="glass">{t('liquidGlass')}</option>
              </select>
            </label>
            {storage.status === 'ready' && (
              <GreetingSettings key={today} greeting={customGreeting} onSave={updateGreeting} />
            )}
          </section>
          {integration && <SystemSettings system={integration} onUpdate={updateIntegration} />}
          {settingsOpen && isDesktop && !demo && storage.status === 'ready' && (
            <>
              <DataSettings />
              <Transfer />
            </>
          )}

          {storageError}
        </div>
      </div>
      {panelWindow &&
        resizeHandles.map((direction) => (
          <div
            key={direction}
            className="resize-handle"
            data-direction={direction}
            aria-hidden="true"
            title={t('fitHeightHint')}
            onDoubleClick={() => void panel?.resetHeight()}
            onPointerDown={(event) => panel?.startGesture(event, direction)}
          />
        ))}
    </main>
  );
}
