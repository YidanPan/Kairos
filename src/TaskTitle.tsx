import { useEffect, useRef, useState } from 'react';
import { useI18n } from './i18n/context.js';

export function TaskTitle({ title, open, rename }: {
  title: string;
  open: () => void;
  rename: (value: string, fail: (message: string) => void) => Promise<boolean>;
}) {
  const { t } = useI18n();
  const [draft, setDraft] = useState<string>();
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const pendingOpen = useRef<number | undefined>(undefined);
  const button = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const editing = draft !== undefined;

  function cancelOpen() {
    window.clearTimeout(pendingOpen.current);
    pendingOpen.current = undefined;
  }
  useEffect(() => cancelOpen, []);
  useEffect(() => {
    if (editing) input.current?.select();
  }, [editing]);

  function start() {
    cancelOpen();
    setError('');
    setDraft(title);
  }
  function close(restoreFocus: boolean) {
    setDraft(undefined);
    if (restoreFocus) requestAnimationFrame(() => button.current?.focus({ preventScroll: true }));
  }
  async function commit(restoreFocus: boolean) {
    if (saving || draft === undefined) return;
    const value = draft.trim();
    if (value === title || (!value && !restoreFocus)) return close(restoreFocus);
    if (!value) return setError(t('enterTitle'));
    setSaving(true);
    const ok = await rename(value, setError);
    setSaving(false);
    if (ok) close(restoreFocus);
    else if (restoreFocus) input.current?.focus();
  }

  if (editing) return (
    <div className="inline-title">
      <input
        ref={input}
        aria-label={t('renameTask')}
        aria-invalid={!!error}
        value={draft}
        readOnly={saving}
        onChange={(event) => {
          setDraft(event.target.value);
          setError('');
        }}
        onKeyDown={(event) => {
          if (event.nativeEvent.isComposing || event.keyCode === 229 || saving) return;
          if (event.key === 'Escape' || event.key === 'Enter') {
            event.preventDefault();
            if (event.key === 'Escape') close(true);
            else void commit(true);
          }
        }}
        onBlur={() => void commit(false)}
      />
      {error && <span role="alert" className="task-error">{error}</span>}
    </div>
  );

  return (
    <button
      ref={button}
      type="button"
      className="task-title"
      aria-description={t('renameHint')}
      aria-keyshortcuts="F2"
      onKeyDown={(event) => {
        if (event.key === 'F2') {
          event.preventDefault();
          start();
        }
      }}
      onClick={(event) => {
        cancelOpen();
        if (event.detail === 0) open();
        else if (event.detail === 1) pendingOpen.current = window.setTimeout(open, 300);
      }}
      onMouseDown={(event) => {
        if (event.detail > 1) cancelOpen();
      }}
      onDoubleClick={start}
      onBlur={cancelOpen}
    >
      <span>{title}</span>
    </button>
  );
}
