import { translateFeedback } from './i18n/feedback.js';
import { useCallback, useState, useEffect, useRef } from 'react';
import { listen } from '@tauri-apps/api/event';
import { taskBoard } from './desktop';
import { useI18n } from './i18n/context.js';
import type { Board, TaskAction } from './taskModel';
import type { HistoryKind, Page } from './TaskHistory';
import { localDay } from './taskModel';

export function useBoard(
  active: boolean,
  view: HistoryKind | 'tasks',
  page: Page,
  detailId: string | undefined,
  statisticsOpen: boolean,
) {
  const { t } = useI18n();
  const [board, setBoard] = useState<Board>();
  const [error, setError] = useState('');
  const [now, setNow] = useState(() => new Date());
  const [loadedView, setLoadedView] = useState('');
  const [loadedDetail, setLoadedDetail] = useState<string>();
  const [statsReady, setStatsReady] = useState(false);
  const queue = useRef(Promise.resolve());
  const today = localDay(now);
  const [notice, setNotice] = useState<{ kind: 'added' | 'done'; id: string }>();
  useEffect(() => {
    if (!notice) return;
    const timeout = setTimeout(() => setNotice(undefined), 8000);
    return () => clearTimeout(timeout);
  }, [notice]);
  const run = useCallback(
    (action?: TaskAction, onError: (message: string) => void = setError) => {
      const result = queue.current
        .then(async () => {
          const next = await taskBoard(action, {
            ...page,
            archive: view === 'tasks' ? undefined : view,
            detail: detailId,
            statistics: statisticsOpen,
          });
          setLoadedView(view);
          setLoadedDetail(detailId);
          setStatsReady(statisticsOpen);
          if (action) {
            setNotice(undefined);
            window.dispatchEvent(new Event('kairos-task-changed'));
          }
          setBoard(next);
          setNow(new Date());
          if (action) setError('');
          return true;
        })
        .catch((reason: unknown) => {
          onError(typeof reason === 'string' ? translateFeedback(t, reason) : t('taskOperationFailed'));
          return false;
        });
      queue.current = result.then(() => undefined);
      return result;
    },
    [page, view, detailId, statisticsOpen, t],
  );

  useEffect(() => {
    const refresh = () => {
      void run();
    };
    refresh();
    const updates = listen('kairos-reminders', refresh);
    const timer = window.setInterval(() => {
      if (!document.hidden && active) setNow(new Date());
    }, 15_000);
    const fallback = window.setInterval(() => {
      if (!document.hidden && active) refresh();
    }, 300_000);
    window.addEventListener('kairos-imported', refresh);
    window.addEventListener('focus', refresh);
    return () => {
      window.clearInterval(timer);
      window.clearInterval(fallback);
      window.removeEventListener('kairos-imported', refresh);
      window.removeEventListener('focus', refresh);
      void updates.then(
        (unlisten) => unlisten(),
        () => undefined,
      );
    };
  }, [run, today, active]);

  return { board, run, loadedView, loadedDetail, statsReady, notice, setNotice, error, setError, now, today };
}
