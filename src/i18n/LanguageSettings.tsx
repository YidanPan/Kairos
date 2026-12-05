import { useState } from 'react';
import { useI18n } from './context.js';
import { readPreference } from './core.js';

export function LanguageSettings() {
  const { t, preference, changePreference } = useI18n();
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  async function change(value: string) {
    setSaving(true);
    setFailed(false);
    try {
      await changePreference(readPreference(value));
    } catch (error) {
      console.error('Kairos language:', error);
      setFailed(true);
    } finally {
      setSaving(false);
    }
  }

  return <section className="appearance-settings language-settings" aria-label={t('language')}>
    <h2>{t('language')}</h2>
    <label>
      {t('displayLanguage')}
      <select value={preference} disabled={saving} onChange={(event) => void change(event.target.value)}>
        <option value="system">{t('systemDefault')}</option>
        <option value="zh-CN" lang="zh-CN">简体中文</option>
        <option value="en-US" lang="en-US">English</option>
      </select>
    </label>
    {failed && <p className="status" role="alert">{t('languageSaveFailed')}</p>}
  </section>;
}
