import { enUS } from './en-US.js';
import type { Key } from './core.js';

// The native commands currently reject with strings. Keep actionable validation
// messages while presenting a localized fallback for platform and SQLite errors.
const actionableKeys = [
  'backupDamaged',
  'backupSidecars',
  'backupIncomplete',
  'backupWrongFormat',
  'backupWrongFile',
  'backupChanged',
  'backupStandalone',
  'backupLiveImport',
  'backupLiveExport',
  'backupPreviewAgain',
  'backupRelationships',
  'backupUnsupported',
  'backupSchemaDamaged',
  'categoryExists',
  'differentCategory',
  'invalidCategoryColor',
  'invalidDate',
  'taskUnavailable',
  'invalidDueTime',
  'reorderChanged',
  'chooseWavFirst',
  'invalidReminderTime',
  'tooManyReminders',
  'invalidSnoozeTime',
  'invalidReminderOffset',
  'wavTooLarge',
] as const satisfies readonly Key[];
const actionable = new Map<string, Key>(actionableKeys.map((key) => [enUS[key], key]));

export function failureKey(reason: unknown, fallback: Key): Key {
  if (typeof reason === 'string') {
    const key = actionable.get(reason);
    if (key) return key;
  }
  console.error('Kairos:', reason);
  return fallback;
}

const labelsByMessage = new Map<string, Key>();
for (const key of Object.keys(enUS) as Key[]) {
  const text = enUS[key];
  if (typeof text === 'string') labelsByMessage.set(text,key);
}
export function translateFeedback(t: (key: Key) => string, reason: string) {
  const key = labelsByMessage.get(reason);
  return key ? t(key) : reason;
}
