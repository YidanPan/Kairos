import { failureKey } from './i18n/feedback.js';
import type { Key } from './i18n/core.js';
import { useI18n } from './i18n/context.js';
import { useEffect, useRef, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { OptionalDateTimeInput } from './OptionalDateTimeInput';
import { Modal } from './TaskModal';
import type { ReminderRule as Rule, Task, TaskReminderPreferences as TaskPreferences } from './taskModel';

type Quiet = 'off' | 'silent' | 'suppress';
type Sound = 'system' | 'silent' | 'custom';
type Period = { days: number[]; start: string; end: string; mode: Quiet };
type Preferences = { manualDnd: Quiet; periods: Period[]; sound: Sound };
type Notice = { id: number; taskId: string; title: string; deadline: string | null; createdAt: number; firstDueAt: number; count: number; nativeStatus: 'pending' | 'accepted' | 'unavailable' };
type State = { preferences: Preferences; task: TaskPreferences; categoryOffsets: number[]; notices: Notice[]; hasCustomSound: boolean };
type NotificationAction = { kind: 'open'; id: string } | { kind: 'snooze'; id: number };
type Action =
  | { kind: 'savePreferences'; preferences: Preferences }
  | { kind: 'saveCategory'; id: string; offsets: number[] }
  | { kind: 'importSound'; bytes: number[] }
  | { kind: 'previewSound' }
  | { kind: 'dismiss'; id: number }
  | { kind: 'snooze'; id: number; minutes?: number; until?: string };

const offsets = [[0, 'reminderAtDeadline'], [10, 'reminderOffsetMinutes'], [30, 'reminderOffsetMinutes'], [60, 'reminderOffsetHour'], [1440, 'reminderOffsetDay']] as const;
const weekdays = [0, 1, 2, 3, 4, 5, 6];
const dateTime = { dateStyle: 'medium', timeStyle: 'short' } as const;
const errorText = (value: unknown) => failureKey(value, 'reminderFailed');
const request = (action?: Action, taskId?: string, categoryId?: string) =>
  invoke<State>('reminder_state', { action: action ?? null, taskId: taskId ?? null, categoryId: categoryId ?? null });

function QuietOptions({ off = true }: { off?: boolean }) {
  const { t } = useI18n();
  return <>{off && <option value="off">{t('off')}</option>}<option value="silent">{t('silentOnly')}</option><option value="suppress">{t('suppressNotifications')}</option></>;
}

function OffsetChoices({ values, onChange }: { values: number[]; onChange: (values: number[]) => void }) {
  const { t } = useI18n();
  return <div className="reminder-choices">{offsets.map(([value, label]) => <label key={value}><input type="checkbox" checked={values.includes(value)}
    onChange={(event) => onChange(event.target.checked ? [...values, value] : values.filter((item) => item !== value))} />{t(label, { count: value })}</label>)}</div>;
}

function TaskRules({ task, draft, inherited, onChange }: {
  task: Task; draft: TaskPreferences; inherited: number[]; onChange: (draft: TaskPreferences) => void;
}) {
  const { t, date } = useI18n();
  const [custom, setCustom] = useState('');
  const customRules = draft.rules.filter((rule) => rule.kind === 'custom');
  const taskOffsets = draft.rules.flatMap((rule) => rule.kind === 'offset' ? [rule.minutes] : []);

  return <div className="task-form reminder-form">
    <label>{t('reminderSource')}<select value={draft.overrides ? 'custom' : 'category'} onChange={(event) => onChange({ ...draft, overrides: event.target.value === 'custom' })}>
      <option value="category">{t('categoryDefaults')}</option><option value="custom">{t('setTaskReminders')}</option>
    </select></label>
    {!draft.overrides && <p className="task-hint">{inherited.length ? offsets.filter(([value]) => inherited.includes(value)).map(([value, label]) => t(label, { count: value })).join(' · ') : t('noInheritedReminders')}</p>}
    {draft.overrides && <>
      <OffsetChoices values={taskOffsets} onChange={(values) => onChange({ ...draft, rules: [...customRules, ...values.map((minutes): Rule => ({ kind: 'offset', minutes }))] })} />
      {!task.dueDate && taskOffsets.length > 0 && <p className="task-hint">{t('deadlineReminderHint')}</p>}
      {customRules.map(({ at }) => <div className="task-actions" key={at}><time>{date(new Date(at), dateTime)}</time>
        <button type="button" aria-label={t('removeReminder', { time: date(new Date(at), dateTime) })} onClick={() => onChange({ ...draft, rules: draft.rules.filter((rule) => rule.kind !== 'custom' || rule.at !== at) })}>{t('remove')}</button></div>)}
      <label>{t('customReminder')}<OptionalDateTimeInput type="datetime-local" value={custom} emptyText={t('chooseDateTime')} onChange={setCustom} /></label>
      <button type="button" disabled={!custom || customRules.some((rule) => rule.at === custom)} onClick={() => {
        onChange({ ...draft, rules: [...draft.rules, { kind: 'custom', at: custom }] });
        setCustom('');
      }}>{t('addCustomReminder')}</button>
    </>}
    <label className="inline-check"><input type="checkbox" checked={draft.allowDuringDnd}
      onChange={(event) => onChange({ ...draft, allowDuringDnd: event.target.checked })} />{t('allowDuringDnd')}</label>
  </div>;
}

export function TaskReminders({ task, draft, onChange }: {
  task: Task; draft: TaskPreferences | undefined; onChange: (draft: TaskPreferences) => void;
}) {
  const { t } = useI18n();
  const [state, setState] = useState<State>();
  const [problem, setProblem] = useState<Key | ''>('');
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    let active = true;
    void request(undefined, task.id, task.categoryId ?? undefined).then((value) => {
      if (active) { setState(value); setProblem(''); }
    },
      (error: unknown) => { if (active) setProblem(errorText(error)); });
    return () => { active = false; };
  }, [open, task.id, task.categoryId]);

  return <details className="task-extras" onToggle={(event) => setOpen(event.currentTarget.open)}><summary>{t('reminders')}</summary>
    {state && <TaskRules task={task} draft={draft ?? state.task} inherited={state.categoryOffsets} onChange={onChange} />}
    {open && (!state || problem) && <p role="status">{t(problem || 'loadingReminders')}</p>}
  </details>;
}

export function CategoryReminders({ id }: { id: string }) {
  const { t } = useI18n();
  const [values, setValues] = useState<number[]>();
  const [status, setStatus] = useState<Key | ''>('');
  useEffect(() => {
    let active = true;
    void request(undefined, undefined, id).then((data) => { if (active) setValues(data.categoryOffsets); },
      (error: unknown) => { if (active) setStatus(errorText(error)); });
    return () => { active = false; };
  }, [id]);

  return <details className="task-extras"><summary>{t('defaultReminders')}</summary>
    {values && <><OffsetChoices values={values} onChange={setValues} /><button type="button" onClick={() => {
      void request({ kind: 'saveCategory', id, offsets: values }).then(() => setStatus('saved'), (error: unknown) => setStatus(errorText(error)));
    }}>{t('saveDefaults')}</button></>}
    {status && <p className="task-hint" role="status">{t(status)}</p>}
  </details>;
}

function Settings({ data, save }: { data: State; save: (action: Action) => Promise<boolean> }) {
  const { t, weekday } = useI18n();
  const [preferences, setPreferences] = useState(data.preferences);
  const soundFile = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<Key | ''>('');
  const changePeriod = (index: number, period: Period) => setPreferences({ ...preferences, periods: preferences.periods.map((value, slot) => slot === index ? period : value) });

  return <details className="task-extras"><summary>{t('notificationSettings')}</summary><div className="task-form">
    <label>{t('doNotDisturb')}<select value={preferences.manualDnd} onChange={(event) => setPreferences({ ...preferences, manualDnd: event.target.value as Quiet })}><QuietOptions /></select></label>
    <label>{t('sound')}<select value={preferences.sound} onChange={(event) => setPreferences({ ...preferences, sound: event.target.value as Sound })}>
      <option value="system">{t('systemDefault')}</option><option value="silent">{t('silent')}</option><option value="custom">{t('customWav')}</option>
    </select></label>
    {preferences.sound === 'custom' && <>
      <button type="button" onClick={() => soundFile.current?.click()}>{t('chooseWav')}</button>
      <input ref={soundFile} type="file" accept=".wav,audio/wav" hidden onChange={(event) => {
        const file = event.currentTarget.files?.[0];
        event.currentTarget.value = '';
        if (!file) return;
        if (file.size > 12_000_000) { setStatus('wavTooLarge'); return; }
        void file.arrayBuffer().then((buffer) => save({ kind: 'importSound', bytes: Array.from(new Uint8Array(buffer)) }))
          .then((saved) => { if (saved) setStatus('soundSaved'); }).catch((error: unknown) => setStatus(errorText(error)));
      }} />
      <button type="button" disabled={!data.hasCustomSound} onClick={() => void save({ kind: 'previewSound' })}>{t('previewSound')}</button>
    </>}
    <p className="task-hint">{t('volumeHint')}</p>
    <h3>{t('quietPeriods')}</h3>
    {preferences.periods.map((period, index) => <fieldset className="quiet-period" key={index}>
      <div className="task-form-pair">
        <label>{t('start')}<input type="time" value={period.start} onChange={(event) => changePeriod(index, { ...period, start: event.target.value })} /></label>
        <label>{t('end')}<input type="time" value={period.end} onChange={(event) => changePeriod(index, { ...period, end: event.target.value })} /></label>
      </div>
      <div className="reminder-choices">{weekdays.map((day) => <label key={day}><input type="checkbox" checked={period.days.includes(day)}
        onChange={(event) => changePeriod(index, { ...period, days: event.target.checked ? [...period.days, day] : period.days.filter((value) => value !== day) })} />{weekday(day)}</label>)}</div>
      {period.days.length === 0 && <p className="task-hint">{t('everyDay')}</p>}
      <label>{t('quietMode')}<select value={period.mode} onChange={(event) => changePeriod(index, { ...period, mode: event.target.value as Quiet })}><QuietOptions off={false} /></select></label>
      <button type="button" onClick={() => setPreferences({ ...preferences, periods: preferences.periods.filter((_, slot) => slot !== index) })}>{t('removePeriod')}</button>
    </fieldset>)}
    <button type="button" onClick={() => setPreferences({ ...preferences, periods: [...preferences.periods, { days: [], start: '22:00', end: '07:00', mode: 'suppress' }] })}>{t('addQuietPeriod')}</button>
    <button type="button" onClick={() => void save({ kind: 'savePreferences', preferences }).then((saved) => { if (saved) setStatus('saved'); })}>{t('saveNotificationSettings')}</button>
    {status && <p className="task-hint" role="status">{t(status)}</p>}
  </div></details>;
}

export function NotificationSettings() {
  const { t } = useI18n();
  const [data, setData] = useState<State>();
  const [problem, setProblem] = useState<Key | ''>('');

  useEffect(() => {
    let active = true;
    void request().then(
      (result) => { if (active) setData(result); },
      (error: unknown) => { if (active) setProblem(errorText(error)); },
    );
    return () => { active = false; };
  }, []);

  async function save(action: Action) {
    setProblem('');
    try {
      setData(await request(action));
      return true;
    } catch (error) {
      setProblem(errorText(error));
      return false;
    }
  }

  return <section className="appearance-settings" aria-label={t('notificationSettings')}>
    {data ? <Settings data={data} save={save} /> : !problem && <p role="status">{t('loadingReminders')}</p>}
    {problem && <p className="status" role="alert">{t(problem)}</p>}
  </section>;
}

export function ReminderHub({ active, open, onOpenChange, onShowTasks, openTask, completeTask }: {
  active: boolean; open: boolean; onOpenChange: (open: boolean) => void; onShowTasks: () => void;
  openTask: (id: string) => void; completeTask: (id: string) => Promise<boolean>;
}) {
  const { t, date, number } = useI18n();
  const [data, setData] = useState<State>();
  const [problem, setProblem] = useState<Key | ''>('');
  const [snoozing, setSnoozing] = useState<number>();
  const [until, setUntil] = useState('');

  useEffect(() => {
    let mounted = true;
    const refresh = () => {
      void request().then((data) => { if (mounted) setData(data); }, (error: unknown) => { if (mounted) setProblem(errorText(error)); });
    };
    refresh();
    const updates = listen('kairos-reminders', refresh);
    window.addEventListener('kairos-task-changed', refresh);
    const receiveActions = () => {
      if (!mounted) return;
      void invoke<NotificationAction[]>('pending_notification_actions').then((actions) => {
        if (!mounted) return;
        for (const action of actions) {
          onShowTasks();
          if (action.kind === 'open') {
            onOpenChange(false);
            setSnoozing(undefined);
            openTask(action.id);
          } else {
            refresh();
            setSnoozing(action.id);
            setUntil('');
            onOpenChange(true);
          }
        }
      }, (error: unknown) => { if (mounted) setProblem(errorText(error)); });
    };
    const activation = listen('kairos-notification-action', receiveActions);
    void activation.then(receiveActions, () => undefined);
    return () => { mounted = false; window.removeEventListener('kairos-task-changed',refresh); for (const listener of [updates, activation]) void listener.then((unlisten) => unlisten(), () => undefined); };
  }, [onOpenChange, onShowTasks, openTask]);

  async function save(action: Action) {
    setProblem('');
    try { setData(await request(action)); return true; }
    catch (error) { setProblem(errorText(error)); return false; }
  }

  const notices = data?.notices ?? [];
  const selected = notices.find((notice) => notice.id === snoozing);
  const orderedNotices = selected ? [selected, ...notices.filter((notice) => notice.id !== selected.id)] : notices;
  const count = notices.length;
  return <>
    <button type="button" className="reminder-toggle" aria-label={t('reminders') + (count ? ' · ' + number(count) : '')} title={t('reminders')} aria-expanded={open} aria-haspopup="dialog" onClick={() => {
      setSnoozing(undefined);
      onOpenChange(!open);
      if (open) return;
      void request().then(setData, (error: unknown) => setProblem(errorText(error)));
    }}>
      <svg aria-hidden="true" width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 14h14l-2-3V8a5 5 0 0 0-10 0v3zM8 17q2 2 4 0M10 1v2" />
      </svg>
      {count > 0 && <small>{number(count)}</small>}
    </button>
    {active && open && <Modal title={t('reminders')} onClose={() => { onOpenChange(false); setSnoozing(undefined); }}>
      {problem && <p role="alert">{t(problem)}</p>}
      {data ? <>
        {data.notices.length === 0 && <p className="task-hint">{t('noPendingReminders')}</p>}
        {orderedNotices.map((notice) => <section key={notice.id} className="reminder-notice">
          <h3>{notice.title}</h3>
          {notice.deadline && <p className="task-hint">{t('dueAt', { date: date(new Date(notice.deadline.replace(' ', 'T')), dateTime) })}</p>}
          <p className="task-hint">{notice.count > 1 ? t('remindersDue', { count: notice.count }) : t('taskReminder')}</p>
          {notice.nativeStatus === 'unavailable' && <p className="task-hint">{t('notificationUnavailable')}</p>}
          <div className="task-actions">
            <button type="button" onClick={() => { onOpenChange(false); openTask(notice.taskId); }}>{t('openTask')}</button>
            <button type="button" onClick={() => void completeTask(notice.taskId).then((done) => { if (done) void save({ kind: 'dismiss', id: notice.id }); })}>{t('complete')}</button>
            <button type="button" onClick={() => { setSnoozing(notice.id); setUntil(''); }}>{t('snooze')}</button>
            <button type="button" onClick={() => void save({ kind: 'dismiss', id: notice.id })}>{t('dismiss')}</button>
          </div>
          {snoozing === notice.id && <div className="task-form">
            <div className="task-actions">{[5, 15, 30, 60].map((minutes) => <button key={minutes} type="button" onClick={() => void save({ kind: 'snooze', id: notice.id, minutes })}>{t('snoozeMinutes', { count: minutes })}</button>)}</div>
            <label>{t('customSnooze')}<OptionalDateTimeInput type="datetime-local" value={until} emptyText={t('chooseDateTime')} onChange={setUntil} /></label>
            <button type="button" disabled={!until} onClick={() => void save({ kind: 'snooze', id: notice.id, until })}>{t('snoozeUntil')}</button>
          </div>}
        </section>)}
        <Settings data={data} save={save} />
      </> : <p role="status">{t('loadingReminders')}</p>}
    </Modal>}
  </>;
}
