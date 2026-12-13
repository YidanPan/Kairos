import { priorityKeys } from './i18n/taskLabels.js';
import { useI18n } from './i18n/context.js';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { flushSync } from 'react-dom';
import { listen } from '@tauri-apps/api/event';
import { useBoard } from './useBoard';
import { TaskRow } from './TaskRow';
import { Categories } from './Categories';
import { usesPrimaryModifier } from './desktop';
import type { StartupPage } from './desktop';
import { OptionalDateTimeInput } from './OptionalDateTimeInput';
import { ReminderHub } from './ReminderControls';
import { CategoryOptions, TaskDetails } from './TaskDetails';
import { Modal } from './TaskModal';
import { dueSoon, parseQuick } from './planning';
import type { TokenKind, TimeIntent } from './planning';
import { Plan } from './PlanningControls';
import type { Mode } from './PlanningControls';
import { firstPage, TaskHistory } from './TaskHistory';
import type { HistoryKind } from './TaskHistory';
import { DailyProgress, TaskStatistics } from './TaskStatistics';
import {
  activeTasks,
  emptyFilters,
  filterTasks,
  groupTasks,
  moveTask,
  priorities,
  sections,
  taskSection,
} from './taskModel';
import type { Priority, Section, Subtask, Task } from './taskModel';

export function TaskWorkspace({
  active,
  greeting,
  mode,
  changeMode,
  startupPage = 'tasks',
  onOpenSettings,
  onShowTasks,
}: {
  mode: Mode;
  changeMode: (mode: Mode) => void;
  active: boolean;
  greeting: string;
  startupPage?: StartupPage;
  onOpenSettings: () => void;
  onShowTasks: () => void;
}) {
  const { t, calendar, date } = useI18n();
  const [page, setPage] = useState(firstPage);
  const [later, setLater] = useState(() => localStorage.getItem('reviewLater'));
  const [plan, setPlan] = useState<Task[]>();
  const [ignored, setIgnored] = useState<TokenKind[]>([]);
  const [intent, setIntent] = useState<TimeIntent>('deadline');
  const [focusId, setFocusId] = useState(() => localStorage.getItem('focusId') ?? '');
  const [folded, setFolded] = useState(() => localStorage.getItem('folded')?.split(',') ?? []);
  const [quickAdd, setQuickAdd] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [saving, setSaving] = useState(false);
  const [finishing, setFinishing] = useState<Task[]>([]);
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const [statisticsOpen, setStatisticsOpen] = useState(startupPage === 'statistics');
  const [detailId, setDetailId] = useState<string>();
  const [view, setView] = useState<'tasks' | HistoryKind>(startupPage === 'completed' ? 'completed' : 'tasks');
  const [filters, setFilters] = useState(emptyFilters);
  const [toolbarPanel, setToolbarPanel] = useState<'search' | 'filter' | 'more' | 'reminders' | null>(null);
  const [query, setQuery] = useState('');
  const addInput = useRef<HTMLInputElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const pendingFocus = useRef<'new' | 'search' | null>(null);
  const moreMenu = useRef<HTMLButtonElement>(null);
  const searchOpen = toolbarPanel === 'search';
  const filterOpen = toolbarPanel === 'filter';
  const setRemindersOpen = useCallback((open: boolean) => setToolbarPanel(open ? 'reminders' : null), []);

  const { board, run, loadedView, loadedDetail, statsReady, notice, setNotice, error, setError, now, today } = useBoard(
    active,
    view,
    page,
    detailId,
    statisticsOpen,
  );
  const parsed = parseQuick(newTitle, now, ignored, intent);
  useEffect(() => {
    if (quickAdd) addInput.current?.focus();
  }, [quickAdd]);

  useEffect(() => {
    if (searchOpen && view === 'tasks') searchInput.current?.focus();
  }, [searchOpen, view]);

  useEffect(() => {
    if (!active || !pendingFocus.current) return;
    const input = pendingFocus.current === 'new' ? addInput : searchInput;
    pendingFocus.current = null;
    input.current?.focus();
  }, [active]);

  useEffect(() => {
    const newTask = () => {
      if (!active) {
        pendingFocus.current = 'new';
        onShowTasks();
      }
      setQuickAdd(true);
      setView('tasks');
      addInput.current?.focus();
    };
    const search = () => {
      if (!active) {
        pendingFocus.current = 'search';
        onShowTasks();
      }
      setView('tasks');
      changeMode('standard');
      setToolbarPanel('search');
      searchInput.current?.focus();
    };
    const open = (event: KeyboardEvent) => {
      if (
        !active ||
        !usesPrimaryModifier(event) ||
        event.altKey ||
        event.shiftKey ||
        document.querySelector('dialog[open]')
      )
        return;
      const key = event.key.toLowerCase();
      if (key === 'n' || key === 'f') event.preventDefault();
      if (key === 'n') newTask();
      if (key === 'f') search();
    };
    const releaseNew = listen('kairos-new-task', newTask);
    const releaseSearch = listen('kairos-search', search);
    window.addEventListener('keydown', open);
    const toggleSearch = () => {
      if (searchOpen) {
        setToolbarPanel(null);
        setQuery('');
      } else search();
    };
    window.addEventListener('kairos-find', toggleSearch);
    return () => {
      window.removeEventListener('keydown', open);
      window.removeEventListener('kairos-find', toggleSearch);
      for (const registration of [releaseNew, releaseSearch])
        void registration.then(
          (unlisten) => unlisten(),
          () => undefined,
        );
    };
  }, [active, onShowTasks, changeMode, searchOpen]);

  async function add(event: FormEvent) {
    event.preventDefault();
    const title = newTitle.trim();
    if (!title || saving) return;
    setSaving(true);
    const id = crypto.randomUUID();
    if (await run({ kind: 'addTasks', items: [{ ...parsed.task, id }] })) {
      setNotice({ kind: 'added', id });
      setIgnored([]);
      setIntent('deadline');
      setNewTitle('');
      setQuickAdd(false);
      setView('tasks');
    }
    setSaving(false);
  }

  if (!board)
    return (
      <div className="workspace-message" role={error ? 'alert' : 'status'}>
        {error || t('loadingTasks')}
        {error && (
          <button
            type="button"
            onClick={() => {
              setError('');
              void run();
            }}
          >
            {t('tryAgain')}
          </button>
        )}
      </div>
    );

  const detail = board.tasks.find((task) => task.id === detailId);
  const categoriesById = new Map(board.categories.map((category) => [category.id, category]));
  const filterCategory = categoriesById.has(filters.categoryId) ? filters.categoryId : '';
  const currentFilters = { ...filters, categoryId: filterCategory };
  const filtering = Object.values(currentFilters).some(Boolean);
  // Keep each checked row in its original sort position while the saved board arrives.
  const pendingIds = new Set(finishing.map((task) => task.id));
  const rows = finishing.length
    ? [...board.tasks.filter((task) => !pendingIds.has(task.id)), ...finishing]
    : board.tasks;
  const visible = filterTasks(rows, query, currentFilters, now);
  const grouped = groupTasks(visible, board.sortMode, now);
  const totalToday =
    board.statistics.completedToday +
    activeTasks(board.tasks).filter((task) => taskSection(task, now) === 'Today').length;
  const archives = {
    completed: board.tasks.filter((task) => task.completedAt && !task.trashedAt),
    trash: board.tasks.filter((task) => task.trashedAt),
    skipped: board.tasks.filter((task) => task.skippedAt && !task.trashedAt),
  };
  const subtasksByTask = new Map<string, Subtask[]>();
  for (const item of board.subtasks) {
    const items = subtasksByTask.get(item.taskId);
    if (items) items.push(item);
    else subtasksByTask.set(item.taskId, [item]);
  }
  const soon = dueSoon(visible, now);
  const carried = visible.filter((task) => task.rescheduledOn === today);
  const focused =
    visible.find((task) => task.id === focusId) ?? grouped.Today[0] ?? grouped.Upcoming[0] ?? grouped['No Date'][0];
  const added = notice?.kind === 'added' ? visible.find((t) => t.id === notice.id) : undefined;
  const hiddenAdded =
    notice?.kind === 'added' &&
    (!added ||
      (mode === 'focus'
        ? focused?.id !== added.id
        : mode === 'compact'
          ? taskSection(added, now) !== 'Today'
          : folded.includes(taskSection(added, now))));
  const clear = () => {
    setFilters(emptyFilters);
    setQuery('');
    setToolbarPanel(null);
  };
  function focus(id: string) {
    setFocusId(id);
    localStorage.setItem('focusId', id);
    changeMode('focus');
  }
  function fold(section: string) {
    const next = folded.includes(section) ? folded.filter((s) => s !== section) : [...folded, section];
    setFolded(next);
    localStorage.setItem('folded', next.join(','));
  }
  function history(kind: HistoryKind) {
    setPage(firstPage);
    setView(kind);
  }

  function chooseMore(action: () => void) {
    setToolbarPanel(null);
    action();
  }

  function reorder(section: Section, source: string, target: string) {
    const ids = moveTask(grouped[section].filter((task) => !pendingIds.has(task.id)), source, target, now);
    if (ids) void run({ kind: 'reorder', ids });
  }

  async function complete(task: Task, slideOut: () => Promise<void>) {
    if (pendingIds.has(task.id)) return;
    setFinishing((current) => [...current, task]);
    try {
      if (await run({ kind: 'setCompleted', id: task.id, completed: true })) {
        setNotice({ kind: 'done', id: task.id });
        await slideOut();
      }
    } finally {
      // Remove the snapshot before the browser paints the row without its exit transform.
      flushSync(() => setFinishing((current) => current.filter((item) => item !== task)));
    }
  }

  function row(task: Task, section?: Section, index = 0) {
    return (
      <TaskRow
        key={task.id}
        task={task}
        now={now}
        category={categoriesById.get(task.categoryId ?? '')}
        subtasks={subtasksByTask.get(task.id) ?? []}
        section={section}
        onPriority={(value) => void run({ kind: 'edit', id: task.id, change: { field: 'priority', value } })}
        onPlan={() => setPlan([task])}
        onFocus={() => focus(task.id)}
        manual={board?.sortMode === 'manual' && Boolean(section) && mode !== 'focus'}
        onOpen={() => setDetailId(task.id)}
        completing={pendingIds.has(task.id)}
        onToggle={(slideOut) => void complete(task, slideOut)}
        onDrop={(source) => {
          if (section) reorder(section, source, task.id);
        }}
        onMove={(offset) => {
          if (section && grouped[section][index + offset])
            reorder(section, task.id, grouped[section][index + offset].id);
        }}
      />
    );
  }

  return (
    <div className="task-workspace" data-mode={mode}>
      <div className="task-toolbar">
        <div className="workspace-summary">
          <div>
            {mode === 'standard' ? (
              <>
                <time dateTime={today}>{date(now, { weekday: 'long', month: 'long', day: 'numeric' })}</time>
                <h2>{greeting}</h2>
              </>
            ) : (
              <strong>{mode === 'compact' ? t('today') : t('focus')}</strong>
            )}
          </div>
          {notice?.kind === 'done' && (
            <div className="completion-undo" role="status">
              <span>{t('taskCompleted')}</span>
              <button type="button" onClick={() => void run({ kind: 'undoCompletion', id: notice.id })}>
                {t('undo')}
              </button>
            </div>
          )}
          <button
            type="button"
            className="quick-add-button"
            aria-label={t('newTaskLabel')}
            aria-expanded={quickAdd}
            onClick={() => setQuickAdd((open) => !open)}
          >
            +
          </button>
        </div>
        {quickAdd && (
          <form className="quick-add-form" onSubmit={(event) => void add(event)}>
            <input
              ref={addInput}
              aria-label={t('newTaskTitle')}
              placeholder={t('newTaskPlaceholder')}
              value={newTitle}
              onChange={(event) => {
                setNewTitle(event.target.value);
                if (!event.target.value) setIgnored([]);
              }}
              onKeyDown={(event) => {
                if (event.key === 'Escape') {
                  setQuickAdd(false);
                  setNewTitle('');
                  setIgnored([]);
                  setIntent('deadline');
                }
              }}
            />
            <button type="submit" disabled={saving || !newTitle.trim()}>
              {t('add')}
            </button>
          </form>
        )}
        {quickAdd && (
          <div className="tokens">
            {parsed.tokens.map((token) => (
              <button key={token.kind} onClick={() => setIgnored([...ignored, token.kind])}>
                {token.kind === 'priority'
                  ? t(priorityKeys[parsed.task.priority])
                  : token.kind === 'date'
                    ? token.value === 'No Date'
                      ? t('noDate')
                      : token.value.replace('Due ', t('due') + ' ')
                    : token.value}{' '}
                ×
              </button>
            ))}
            {parsed.tokens.some((t) => t.kind === 'time') && (
              <select
                aria-label={t('useTimeFor')}
                value={intent}
                onChange={(e) => setIntent(e.target.value as TimeIntent)}
              >
                <option value="deadline">{t('deadline')}</option>
                <option value="reminder">{t('reminder')}</option>
              </select>
            )}
            {!parsed.tokens.length && <small>{t('tomorrowWork1Later')}</small>}
          </div>
        )}
        {mode !== 'focus' && <DailyProgress completed={board.statistics.completedToday} total={totalToday} />}
        <div className="task-controls">
          {view === 'tasks' ? (
            <>
              <div className="task-filter-anchor">
                <button
                  type="button"
                  aria-expanded={filterOpen}
                  aria-controls="task-filters"
                  onClick={() => setToolbarPanel(filterOpen ? null : 'filter')}
                >
                  {t('filter')}
                  {filtering && ' ·'}
                </button>
                {filterOpen && (
                  <Modal title={t('filter')} onClose={() => setToolbarPanel(null)}>
                    <div
                      id="task-filters"
                      className="task-control-filters"
                      role="group"
                      aria-label={t('taskFilters')}
                      hidden={!filterOpen}
                      onKeyDown={(event) => {
                        if (event.key === 'Escape') setToolbarPanel(null);
                      }}
                    >
                      <label>
                        {t('category')}
                        <select
                          aria-label={t('filterCategory')}
                          value={filterCategory}
                          onChange={(event) => setFilters({ ...filters, categoryId: event.target.value })}
                        >
                          <CategoryOptions categories={board.categories} empty={t('allCategories')} />
                        </select>
                      </label>
                      <label>
                        {t('priority')}
                        <select
                          aria-label={t('filterPriority')}
                          value={filters.priority}
                          onChange={(event) =>
                            setFilters({ ...filters, priority: event.target.value as Priority | '' })
                          }
                        >
                          <option value="">{t('allPriorities')}</option>
                          {priorities.map((priority) => (
                            <option key={priority} value={priority}>
                              {t(priorityKeys[priority])}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label>
                        {t('scheduledDate')}
                        <OptionalDateTimeInput
                          type="date"
                          value={filters.scheduledDate}
                          emptyText={t('anyDate')}
                          onChange={(scheduledDate) => setFilters({ ...filters, scheduledDate })}
                        />
                      </label>
                      <label>
                        {t('dueDate')}
                        <OptionalDateTimeInput
                          type="date"
                          value={filters.dueDate}
                          emptyText={t('anyDate')}
                          onChange={(dueDate) => setFilters({ ...filters, dueDate })}
                        />
                      </label>
                      <label>
                        {t('overdue')}
                        <select
                          value={filters.overdue}
                          onChange={(event) =>
                            setFilters({ ...filters, overdue: event.target.value as typeof filters.overdue })
                          }
                        >
                          <option value="">{t('any')}</option>
                          <option value="yes">{t('overdue')}</option>
                          <option value="no">{t('notOverdue')}</option>
                        </select>
                      </label>
                      <button type="button" disabled={!filtering} onClick={() => setFilters(emptyFilters)}>
                        {t('clearAll')}
                      </button>
                      <button onClick={() => setToolbarPanel(null)}>{t('done')}</button>
                    </div>
                  </Modal>
                )}
              </div>
            </>
          ) : (
            <button type="button" onClick={() => setView('tasks')}>
              {t('tasks')}
            </button>
          )}
          <button ref={moreMenu} aria-expanded={toolbarPanel === 'more'} onClick={() => setToolbarPanel('more')}>
            {t('more')}
          </button>
          {toolbarPanel === 'more' && (
            <Modal title={t('more')} onClose={() => chooseMore(() => moreMenu.current?.focus())}>
              <div className="workspace-more-actions">
                <button type="button" onClick={() => chooseMore(() => history('completed'))}>
                  {t('completed')}
                </button>
                <button type="button" onClick={() => chooseMore(() => setStatisticsOpen(true))}>
                  {t('statistics')}
                </button>
                <button type="button" onClick={() => chooseMore(() => history('trash'))}>
                  {t('trash')}
                </button>
                {board.hasSkipped && (
                  <button type="button" onClick={() => chooseMore(() => history('skipped'))}>
                    {t('skipped')}
                  </button>
                )}
                <button type="button" onClick={() => chooseMore(() => setCategoriesOpen(true))}>
                  {t('categories')}
                </button>
                <button type="button" onClick={() => chooseMore(onOpenSettings)}>
                  {t('settings')}
                </button>
                <button
                  onClick={() =>
                    chooseMore(
                      () => void run({ kind: 'setSort', mode: board.sortMode === 'manual' ? 'automatic' : 'manual' }),
                    )
                  }
                >
                  {board.sortMode === 'manual' ? t('automaticOrder') : t('manualOrder')}
                </button>
              </div>
            </Modal>
          )}
          <ReminderHub
            active={active}
            open={toolbarPanel === 'reminders'}
            onOpenChange={setRemindersOpen}
            onShowTasks={onShowTasks}
            openTask={setDetailId}
            completeTask={(id) => run({ kind: 'setCompleted', id, completed: true })}
          />
        </div>
        {searchOpen && view === 'tasks' && (
          <input
            id="task-search"
            type="search"
            ref={searchInput}
            className="task-search"
            aria-label={t('searchTaskTitlesNotes')}
            placeholder={t('searchTasks')}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Escape') {
                setQuery('');
                setToolbarPanel(null);
              }
            }}
          />
        )}
      </div>
      {error && (
        <p className="task-hint task-error" role="alert">
          {error}
          <button type="button" aria-label={t('dismissError')} onClick={() => setError('')}>
            ×
          </button>
        </p>
      )}
      {notice?.kind === 'added' && (
        <div className="feedback" role="status">
          {hiddenAdded ? t('addedOutsideThisView') : t('taskAdded')}
          <button
            onClick={() => {
              setDetailId(notice.id);
              setNotice(undefined);
            }}
          >
            {t('view')}
          </button>
          {hiddenAdded && (filtering || query) && <button onClick={clear}>{t('clearAll')}</button>}
          <button aria-label={t('dismiss')} onClick={() => setNotice(undefined)}>
            ×
          </button>
        </div>
      )}
      {view === 'tasks' && (query.trim() || filtering) && (
        <div className="feedback">
          {visible.length ? t('filteredTasks') : t('noMatchingTasks')}
          <button onClick={clear}>{t('clearAll')}</button>
        </div>
      )}
      {view === 'tasks' && mode !== 'focus' && (
        <>
          {carried.length > 0 && later !== today && (
            <div className="review">
              <button onClick={() => setPlan(carried)}>
                {t('planCarriedTasks')} {carried.length}
              </button>
              <button
                onClick={() => {
                  localStorage.setItem('reviewLater', today);
                  setLater(today);
                }}
              >
                {t('later')}
              </button>
            </div>
          )}
          {soon.length > 0 && (
            <details className="soon" open>
              <summary>
                {t('dueSoon')} {soon.length}
              </summary>
              {soon.map((t) => (
                <button key={t.id} onClick={() => setDetailId(t.id)}>
                  <span>{t.title}</span>
                  <time>
                    {t.dueDate === today ? '' : calendar(t.dueDate!) + ' '}
                    {t.dueTime ?? '23:59'}
                  </time>
                </button>
              ))}
            </details>
          )}
        </>
      )}
      {view === 'tasks' && mode === 'focus' && (
        <section className="task-section">
          {focused ? (
            <>
              <ul>{row(focused)}</ul>
              {visible.length > 1 && (
                <select aria-label={t('chooseFocusTask')} value="" onChange={(e) => focus(e.target.value)}>
                  <option disabled value="">
                    {t('chooseFocusTask')}
                  </option>
                  {visible.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.title}
                    </option>
                  ))}
                </select>
              )}
            </>
          ) : (
            <p>{t('noTasks')}</p>
          )}
        </section>
      )}
      {view === 'tasks' &&
        mode !== 'focus' &&
        sections
          .filter((section) => mode === 'standard' || section === 'Today')
          .map((section) => (
            <section className="task-section" key={section}>
              {mode === 'standard' && (
                <h3>
                  <button
                    className="section-heading"
                    onClick={() => fold(section)}
                    aria-expanded={!folded.includes(section)}
                  >
                    {t(section === 'Today' ? 'today' : section === 'Upcoming' ? 'upcoming' : 'noDate')}
                    <small>{grouped[section].length}</small>
                    <span>{folded.includes(section) ? '›' : '⌄'}</span>
                  </button>
                </h3>
              )}
              {(mode === 'compact' || !folded.includes(section)) &&
                (grouped[section].length ? (
                  <ul>{grouped[section].map((task, index) => row(task, section, index))}</ul>
                ) : (
                  <p className="task-hint">{query.trim() || filtering ? t('noMatchingTasks') : t('noTasks')}</p>
                ))}
            </section>
          ))}
      {view !== 'tasks' && loadedView === view && (
        <TaskHistory
          key={view}
          kind={view}
          page={page}
          setPage={setPage}
          hasMore={board.hasMore}
          items={archives[view]}
          run={run}
          openTask={setDetailId}
        />
      )}
      {active && plan && <Plan tasks={plan} now={now} run={run} close={() => setPlan(undefined)} />}
      {active && detail && loadedDetail === detailId && (
        <TaskDetails
          key={detail.id}
          task={detail}
          categories={board.categories}
          history={board.scheduleHistory.filter((entry) => entry.taskId === detail.id)}
          subtasks={subtasksByTask.get(detail.id) ?? []}
          run={run}
          onClose={() => setDetailId(undefined)}
        />
      )}
      {active && categoriesOpen && (
        <Categories categories={board.categories} run={run} onClose={() => setCategoriesOpen(false)} />
      )}
      {active && statsReady && statisticsOpen && (
        <TaskStatistics
          statistics={board.statistics}
          totalToday={totalToday}
          run={run}
          onClose={() => setStatisticsOpen(false)}
        />
      )}
    </div>
  );
}
