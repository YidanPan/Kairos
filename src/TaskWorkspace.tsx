import { failureKey } from './i18n/feedback.js';
import type { Key } from './i18n/core.js';
import { priorityKeys } from './i18n/taskLabels.js';
import { useI18n } from './i18n/context.js';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { listen } from '@tauri-apps/api/event';
import { taskBoard, usesPrimaryModifier } from './desktop';
import type { StartupPage } from './desktop';
import { OptionalDateTimeInput } from './OptionalDateTimeInput';
import { CategoryReminders, ReminderHub } from './ReminderControls';
import { CategoryOptions, TaskDetails } from './TaskDetails';
import { Modal } from './TaskModal';
import { TaskHistory } from './TaskHistory';
import type { HistoryKind } from './TaskHistory';
import { DailyProgress, TaskStatistics } from './TaskStatistics';
import { activeTasks, emptyFilters, filterTasks, groupTasks, isOverdue, localDay, moveTask, priorities, sections, taskSection, taskStatus } from './taskModel';
import type { Board, Category, Priority, Section, SortMode, Subtask, Task, TaskAction } from './taskModel';

const dateOptions = { weekday: 'long', month: 'long', day: 'numeric' } as const;
const sectionKeys = { Today: 'today', Upcoming: 'upcoming', 'No Date': 'noDate' } as const satisfies Record<Section, Key>;
const newCategory = (): Category => ({ id: crypto.randomUUID(), name: '', color: '#888888' });

function Categories({ categories, run, onClose }: { categories: Category[]; run: (action: TaskAction) => Promise<boolean>; onClose: () => void }) {
  const { t } = useI18n();
  const [draft, setDraft] = useState(newCategory);
  const [removing, setRemoving] = useState(false);
  const [replacement, setReplacement] = useState('');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const existing = categories.some((category) => category.id === draft.id);

  function select(category: Category) {
    setDraft(category);
    setRemoving(false);
    setReplacement('');
    setFailed(false);
  }

  async function submit(action: TaskAction) {
    setBusy(true);
    const success = await run(action);
    setBusy(false);
    setFailed(!success);
    if (success) select(newCategory());
  }

  return <Modal title={t('categories')} onClose={onClose}>
    <div className="category-choices" aria-label={t('existingCategories')}>
      {categories.map((category) => <button key={category.id} type="button" aria-pressed={draft.id === category.id} onClick={() => select(category)}>
        <span className="category-dot" style={{ backgroundColor: category.color }} />{category.name}
      </button>)}
      {existing && <button type="button" onClick={() => select(newCategory())}>{t('newCategory')}</button>}
    </div>
    {removing ? <div className="task-form">
      <label>{t('moveTasksTo')}<select value={replacement} onChange={(event) => setReplacement(event.target.value)}>
        <CategoryOptions categories={categories.filter((category) => category.id !== draft.id)} empty={t('none')} />
      </select></label>
      <div className="task-actions"><button type="button" onClick={() => setRemoving(false)}>{t('cancel')}</button>
        <button type="button" className="task-danger" disabled={busy} onClick={() => void submit({ kind: 'deleteCategory', id: draft.id, replacement: replacement || null })}>{t('removeCategory')}</button></div>
    </div> : <form className="task-form" onSubmit={(event) => { event.preventDefault(); void submit({ kind: 'saveCategory', ...draft }); }}>
      <div className="category-edit">
        <label>{t('categoryName')}<input value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} required /></label>
        <label>{t('color')}<input type="color" value={draft.color} onChange={(event) => setDraft({ ...draft, color: event.target.value })} /></label>
      </div>
      <div className="task-actions">
        {existing && <button type="button" onClick={() => setRemoving(true)}>{t('removeEllipsis')}</button>}
        <button type="submit" className="task-primary" disabled={busy || !draft.name.trim()}>{t(existing ? 'saveCategory' : 'addCategory')}</button>
      </div>
    </form>}
    {existing && !removing && <CategoryReminders key={draft.id} id={draft.id} />}
    {failed && <p className="task-hint" role="alert">{t('categorySaveFailed')}</p>}
  </Modal>;
}

function TaskRow({ task, category, subtasks, now, manual, onOpen, onToggle, onDrop, onMove }: {
  task: Task; category?: Category; subtasks: Subtask[]; now: Date; manual: boolean; onOpen: () => void; onToggle: () => void;
  onDrop: (id: string) => void; onMove: (offset: number) => void;
}) {
  const { t, calendar, time, number } = useI18n();
  const status = taskStatus(task, now);
  const statusText = status?.kind === 'overdue'
    ? status.days > 0 ? t('overdueDays', { count: status.days }) : t('overdue')
    : status ? t('rescheduled') : '';
  return <li className="task-row" draggable={manual} onDragStart={(event) => {
    event.dataTransfer.setData('text/plain', task.id);
    event.dataTransfer.effectAllowed = 'move';
  }} onDragOver={(event) => { if (manual) event.preventDefault(); }} onDrop={(event) => {
    if (!manual) return;
    event.preventDefault();
    onDrop(event.dataTransfer.getData('text/plain'));
  }}>
    <input className="task-check" type="checkbox" checked={Boolean(task.completedAt)} aria-label={t(task.completedAt ? 'restoreTask' : 'completeTask', { title: task.title })} onChange={onToggle} />
    <button type="button" className="task-title" onClick={onOpen}>{task.title}</button>
    <div className="task-indicators">
      {statusText && <span className="task-state" data-overdue={isOverdue(task, now)}>{statusText}</span>}
      {subtasks.length > 0 && <span className="task-state" aria-label={t('subtaskProgress')}>{number(subtasks.filter((item) => item.completedAt).length)}/{number(subtasks.length)}</span>}
    </div>
    {manual && <div className="task-reorder"><button type="button" aria-label={t('moveTaskUp', { title: task.title })} onClick={() => onMove(-1)}>↑</button>
      <button type="button" aria-label={t('moveTaskDown', { title: task.title })} onClick={() => onMove(1)}>↓</button></div>}
    <div className="task-metadata">
      <span data-priority={task.priority}>{t(priorityKeys[task.priority])}</span>
      {category && <span><i className="category-dot" style={{ backgroundColor: category.color }} />{category.name}</span>}
      {task.scheduledDate && <span>{t('scheduledOn', { date: calendar(task.scheduledDate) })}</span>}
      {task.dueDate && <span>{t('dueOn', { date: calendar(task.dueDate), time: time(task.dueTime ?? '23:59') })}</span>}
    </div>
  </li>;
}

export function TaskWorkspace({ active, greeting, isDefaultGreeting, startupPage = 'tasks', onOpenSettings, onShowTasks }: {
  active: boolean; greeting: string; isDefaultGreeting: boolean; startupPage?: StartupPage; onOpenSettings: () => void; onShowTasks: () => void;
}) {
  const { t, date } = useI18n();
  const [board, setBoard] = useState<Board>();
  const [now, setNow] = useState(() => new Date());
  const [error, setError] = useState<Key | ''>('');
  const [quickAdd, setQuickAdd] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [saving, setSaving] = useState(false);
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const [statisticsOpen, setStatisticsOpen] = useState(startupPage === 'statistics');
  const [detailId, setDetailId] = useState<string>();
  const [view, setView] = useState<'tasks' | HistoryKind>(startupPage === 'completed' ? 'completed' : 'tasks');
  const [filters, setFilters] = useState(emptyFilters);
  const [toolbarPanel, setToolbarPanel] = useState<'search' | 'filter' | 'more' | 'reminders' | null>(null);
  const [query, setQuery] = useState('');
  const queue = useRef(Promise.resolve());
  const addInput = useRef<HTMLInputElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const pendingFocus = useRef<'new' | 'search' | null>(null);
  const moreMenu = useRef<HTMLDetailsElement>(null);
  const searchOpen = toolbarPanel === 'search';
  const filterOpen = toolbarPanel === 'filter';
  const setRemindersOpen = useCallback((open: boolean) => setToolbarPanel(open ? 'reminders' : null), []);

  const run = useCallback((action?: TaskAction, onError: (message: Key) => void = setError) => {
    const result = queue.current.then(async () => {
      const next = await taskBoard(action);
      setBoard(next);
      setNow(new Date());
      if (action) setError('');
      return true;
    }).catch((reason: unknown) => {
      onError(failureKey(reason, 'taskOperationFailed'));
      return false;
    });
    queue.current = result.then(() => undefined);
    return result;
  }, []);

  useEffect(() => {
    const refresh = () => { void run(); };
    refresh();
    const updates = listen('kairos-reminders', refresh);
    const timer = window.setInterval(refresh, 30_000);
    window.addEventListener('focus', refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', refresh);
      void updates.then((unlisten) => unlisten(), () => undefined);
    };
  }, [run]);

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
      addInput.current?.focus();
    };
    const search = () => {
      if (!active) {
        pendingFocus.current = 'search';
        onShowTasks();
      }
      setView('tasks');
      setToolbarPanel('search');
      searchInput.current?.focus();
    };
    const open = (event: KeyboardEvent) => {
      if (!active || !usesPrimaryModifier(event) || event.altKey || event.shiftKey || document.querySelector('dialog[open]')) return;
      const key = event.key.toLowerCase();
      if (key === 'n' || key === 'f') event.preventDefault();
      if (key === 'n') newTask();
      if (key === 'f') search();
    };
    const releaseNew = listen('kairos-new-task', newTask);
    const releaseSearch = listen('kairos-search', search);
    window.addEventListener('keydown', open);
    return () => {
      window.removeEventListener('keydown', open);
      for (const registration of [releaseNew, releaseSearch]) void registration.then((unlisten) => unlisten(), () => undefined);
    };
  }, [active, onShowTasks]);

  async function add(event: FormEvent) {
    event.preventDefault();
    const title = newTitle.trim();
    if (!title || saving) return;
    setSaving(true);
    if (await run({ kind: 'create', id: crypto.randomUUID(), title })) {
      setNewTitle('');
      setQuickAdd(false);
      setView('tasks');
    }
    setSaving(false);
  }

  if (!board) return <div className="workspace-message" role={error ? 'alert' : 'status'}>
    {t(error || 'loadingTasks')}{error && <button type="button" onClick={() => { setError(''); void run(); }}>{t('tryAgain')}</button>}
  </div>;

  const detail = board.tasks.find((task) => task.id === detailId);
  const categoriesById = new Map(board.categories.map((category) => [category.id, category]));
  const filterCategory = categoriesById.has(filters.categoryId) ? filters.categoryId : '';
  const currentFilters = { ...filters, categoryId: filterCategory };
  const filtering = Object.values(currentFilters).some(Boolean);
  const visible = filterTasks(board.tasks, query, currentFilters, now);
  const grouped = groupTasks(visible, board.sortMode, now);
  const totalToday = board.statistics.completedToday + activeTasks(board.tasks).filter((task) => taskSection(task, now) === 'Today').length;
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
  const today = localDay(now);

  function chooseMore(action: () => void) {
    setToolbarPanel(null);
    action();
  }

  function reorder(section: Section, source: string, target: string) {
    const ids = moveTask(grouped[section], source, target, now);
    if (ids) void run({ kind: 'reorder', ids });
  }

  function row(task: Task, section?: Section, index = 0) {
    return <TaskRow key={task.id} task={task} now={now} category={categoriesById.get(task.categoryId ?? '')} subtasks={subtasksByTask.get(task.id) ?? []}
      manual={board?.sortMode === 'manual' && Boolean(section)} onOpen={() => setDetailId(task.id)}
      onToggle={() => void run({ kind: 'setCompleted', id: task.id, completed: !task.completedAt })}
      onDrop={(source) => { if (section) reorder(section, source, task.id); }}
      onMove={(offset) => {
        if (section && grouped[section][index + offset]) reorder(section, task.id, grouped[section][index + offset].id);
      }} />;
  }

  return <div className="task-workspace">
    <div className="task-toolbar">
      <div className="workspace-summary">
        <div>
          <time dateTime={today}>{date(now, dateOptions)}</time>
          <h2 className={isDefaultGreeting ? 'default-greeting' : undefined}>{greeting}</h2>
        </div>
        <button type="button" className="quick-add-button" aria-label={t('newTask')} aria-expanded={quickAdd} onClick={() => setQuickAdd((open) => !open)}>+</button>
      </div>
      {quickAdd && <form className="quick-add-form" onSubmit={(event) => void add(event)}>
        <input ref={addInput} aria-label={t('newTaskTitle')} placeholder={t('newTaskPlaceholder')} value={newTitle} onChange={(event) => setNewTitle(event.target.value)}
          onKeyDown={(event) => { if (event.key === 'Escape') { setQuickAdd(false); setNewTitle(''); } }} />
        <button type="submit" disabled={saving || !newTitle.trim()}>{t('add')}</button>
      </form>}
      <DailyProgress completed={board.statistics.completedToday} total={totalToday} />
      <div className="task-controls">
        {view === 'tasks' ? <>
          <button type="button" aria-expanded={searchOpen} aria-controls={searchOpen ? 'task-search' : undefined} onClick={() => {
            if (searchOpen) setQuery('');
            setToolbarPanel(searchOpen ? null : 'search');
          }}>{t('search')}{query.trim() && ' ·'}</button>
          <div className="task-filter-anchor">
            <button type="button" aria-expanded={filterOpen} aria-controls="task-filters" onClick={() => setToolbarPanel(filterOpen ? null : 'filter')}>{t('filter')}{filtering && ' ·'}</button>
            <div id="task-filters" className="task-control-filters" role="group" aria-label={t('taskFilters')} hidden={!filterOpen}
              onKeyDown={(event) => { if (event.key === 'Escape') setToolbarPanel(null); }}>
              <label>{t('category')}<select aria-label={t('filterCategory')} value={filterCategory} onChange={(event) => setFilters({ ...filters, categoryId: event.target.value })}><CategoryOptions categories={board.categories} empty={t('allCategories')} /></select></label>
              <label>{t('priority')}<select aria-label={t('filterPriority')} value={filters.priority} onChange={(event) => setFilters({ ...filters, priority: event.target.value as Priority | '' })}>
                <option value="">{t('allPriorities')}</option>{priorities.map((priority) => <option key={priority} value={priority}>{t(priorityKeys[priority])}</option>)}
              </select></label>
              <label>{t('scheduledDate')}<OptionalDateTimeInput type="date" value={filters.scheduledDate} emptyText={t('anyDate')}
                onChange={(scheduledDate) => setFilters({ ...filters, scheduledDate })} /></label>
              <label>{t('dueDate')}<OptionalDateTimeInput type="date" value={filters.dueDate} emptyText={t('anyDate')}
                onChange={(dueDate) => setFilters({ ...filters, dueDate })} /></label>
              <label>{t('overdue')}<select value={filters.overdue} onChange={(event) => setFilters({ ...filters, overdue: event.target.value as typeof filters.overdue })}>
                <option value="">{t('any')}</option><option value="yes">{t('overdue')}</option><option value="no">{t('notOverdue')}</option>
              </select></label>
              <button type="button" disabled={!filtering} onClick={() => setFilters(emptyFilters)}>{t('clearAll')}</button>
            </div>
          </div>
        </> : <button type="button" onClick={() => setView('tasks')}>{t('tasks')}</button>}
        <details className="workspace-more" ref={moreMenu} open={toolbarPanel === 'more'} onKeyDown={(event) => {
          if (event.key === 'Escape') chooseMore(() => moreMenu.current?.querySelector('summary')?.focus());
        }}>
          <summary onClick={(event) => {
            event.preventDefault();
            setToolbarPanel(toolbarPanel === 'more' ? null : 'more');
          }}>{t('more')}</summary>
          <div className="workspace-more-actions">
            <button type="button" onClick={() => chooseMore(() => setView('completed'))}>{t('completed')}</button>
            <button type="button" onClick={() => chooseMore(() => setStatisticsOpen(true))}>{t('statistics')}</button>
            <button type="button" onClick={() => chooseMore(() => setView('trash'))}>{t('trash')}</button>
            {archives.skipped.length > 0 && <button type="button" onClick={() => chooseMore(() => setView('skipped'))}>{t('skipped')}</button>}
            <button type="button" onClick={() => chooseMore(() => setCategoriesOpen(true))}>{t('categories')}</button>
            <button type="button" onClick={() => chooseMore(onOpenSettings)}>{t('settings')}</button>
          </div>
        </details>
        <ReminderHub active={active} open={toolbarPanel === 'reminders'} onOpenChange={setRemindersOpen}
          onShowTasks={onShowTasks} openTask={setDetailId} completeTask={(id) => run({ kind: 'setCompleted', id, completed: true })} />
        <select aria-label={t('taskOrder')} value={board.sortMode} onPointerDown={() => setToolbarPanel(null)}
          onKeyDown={() => setToolbarPanel(null)} onChange={(event) => {
            setToolbarPanel(null);
            void run({ kind: 'setSort', mode: event.target.value as SortMode });
          }}>
          <option value="automatic">{t('automatic')}</option><option value="manual">{t('manual')}</option>
        </select>
      </div>
      {searchOpen && view === 'tasks' && <input id="task-search" type="search" ref={searchInput} className="task-search" aria-label={t('searchTaskTitlesNotes')} placeholder={t('searchTasks')}
        value={query} onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => {
          if (event.key === 'Escape') { setQuery(''); setToolbarPanel(null); }
        }} />}
    </div>
    {error && <p className="task-hint task-error" role="alert">{t(error)}<button type="button" aria-label={t('dismissError')} onClick={() => setError('')}>×</button></p>}
    {view === 'tasks' ? sections.map((section) => <section className="task-section" key={section}><h3>{t(sectionKeys[section])}</h3>
      {grouped[section].length ? <ul>{grouped[section].map((task, index) => row(task, section, index))}</ul> : <p className="task-hint">{t('noTasks')}</p>}
    </section>) : <TaskHistory key={view} kind={view} items={archives[view]} run={run} openTask={setDetailId} />}
    {active && detail && <TaskDetails key={detail.id} task={detail} categories={board.categories} history={board.scheduleHistory.filter((entry) => entry.taskId === detail.id)}
      subtasks={subtasksByTask.get(detail.id) ?? []} run={run} onClose={() => setDetailId(undefined)} />}
    {active && categoriesOpen && <Categories categories={board.categories} run={run} onClose={() => setCategoriesOpen(false)} />}
    {active && statisticsOpen && <TaskStatistics statistics={board.statistics} totalToday={totalToday} run={run} onClose={() => setStatisticsOpen(false)} />}
  </div>;
}
