import { useI18n } from './i18n/context.js';
import { useState } from 'react';
import { saveDailyGreeting } from './desktop';
import type { DailyGreeting } from './desktop';

export function GreetingSettings({ greeting, onSave }: {
  greeting: string; onSave: (greeting: DailyGreeting | null) => void;
}) {
  const { t } = useI18n();
  const [draft, setDraft] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const text = draft ?? greeting;

  async function save(text: string) {
    setSaving(true);
    setError(false);
    try {
      const next = await saveDailyGreeting(text);
      onSave(next);
      setDraft(null);
    } catch (reason) {
      console.error('Kairos greeting:', reason);
      setError(true);
    } finally {
      setSaving(false);
    }
  }

  return <form className="task-form daily-greeting-form" onSubmit={(event) => { event.preventDefault(); void save(text); }}>
    <label>{t('greetingToday')}<input type="text" value={text} disabled={saving} aria-describedby="greeting-expiration"
      onChange={(event) => setDraft(event.target.value)} /></label>
    <p id="greeting-expiration" className="task-hint">{t('greetingExpiry')}</p>
    <div className="task-actions">
      <button type="submit" disabled={saving || text.trim() === greeting}>{t('saveGreeting')}</button>
      {greeting && <button type="button" disabled={saving} onClick={() => void save('')}>{t('useDefault')}</button>}
    </div>
    {error && <p className="status" role="alert">{t('greetingFailed')}</p>}
  </form>;
}
