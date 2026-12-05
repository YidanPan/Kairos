import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import ts from 'typescript';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
import { browserLanguage, createI18n, detectLocale, resolveLocale } from '../node_modules/.cache/kairos-tests/i18n/core.js';
import { enUS } from '../node_modules/.cache/kairos-tests/i18n/en-US.js';
import { zhCN } from '../node_modules/.cache/kairos-tests/i18n/zh-CN.js';

function storage() {
  const values = new Map();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
}

test('first launch follows the primary system language or falls back to English', () => {
  assert.equal(detectLocale('zh-Hant-TW'), 'zh-CN');
  assert.equal(detectLocale('zh_CN'), 'zh-CN');
  assert.equal(detectLocale('en-AU'), 'en-US');
  assert.equal(detectLocale('ko-KR'), 'en-US');
  assert.equal(detectLocale(undefined), 'en-US');
  assert.deepEqual(browserLanguage(storage(), 'zh-SG'), { preference: 'system', locale: 'zh-CN' });
});

test('manual selection survives reloads and System Default follows the latest locale', () => {
  const preferences = storage();
  assert.equal(browserLanguage(preferences, 'en-US', 'zh-CN').locale, 'zh-CN');
  assert.equal(browserLanguage(preferences, 'en-US').locale, 'zh-CN');
  assert.equal(browserLanguage(preferences, 'zh-CN', 'en-US').locale, 'en-US');
  assert.equal(browserLanguage(preferences, 'zh-CN').locale, 'en-US');
  assert.equal(browserLanguage(preferences, 'zh-CN', 'system').locale, 'zh-CN');
  assert.equal(browserLanguage(preferences, 'ja-JP').locale, 'en-US');
  preferences.setItem('kairos.language', 'corrupted');
  assert.equal(browserLanguage(preferences, 'zh-CN').preference, 'system');
  assert.equal(resolveLocale('system', 'zh-Hans'), 'zh-CN');
});

function placeholders(message) {
  const variants = typeof message === 'string' ? [message] : Object.values(message);
  assert.ok(variants.length);
  return variants.map((variant) => {
    assert.ok(variant.trim());
    return [...new Set(Array.from(variant.matchAll(/\{(\w+)\}/g), (m) => m[1]))].sort();
  });
}

test('both web catalogs and both native catalogs have matching keys and interpolation parameters', () => {
  const files = {
    english: JSON.parse(readFileSync(new URL('../src-tauri/locales/en-US.json', import.meta.url), 'utf8')),
    chinese: JSON.parse(readFileSync(new URL('../src-tauri/locales/zh-CN.json', import.meta.url), 'utf8')),
  };
  for (const [english, chinese] of [[enUS, zhCN], [files.english, files.chinese]]) {
    assert.deepEqual(Object.keys(english).sort(), Object.keys(chinese).sort());
    for (const key of Object.keys(english)) {
      const [expected] = placeholders(english[key]);
      for (const variant of [...placeholders(english[key]), ...placeholders(chinese[key])]) {
        assert.deepEqual(variant, expected, key);
      }
    }
  }
});

test('rendered labels come from the catalogs or a deliberate brand/endonym', () => {
  const src = new URL('../src/', import.meta.url);
  const allowed = new Set(['Kairos', 'English', '简体中文']);
  const labelAttributes = new Set(['aria-label', 'alt', 'title', 'placeholder', 'emptyText']);
  const plainText = [];
  for (const name of readdirSync(src, { recursive: true }).filter((name) => name.endsWith('.tsx'))) {
    const input = readFileSync(new URL(name.replaceAll('\\', '/'), src), 'utf8');
    const source = ts.createSourceFile(name, input, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
    function visit(node) {
      const text = ts.isJsxText(node) ? node.getText(source).trim()
        : ts.isJsxAttribute(node) && labelAttributes.has(node.name.getText(source))
          && node.initializer && ts.isStringLiteral(node.initializer) ? node.initializer.text
          : ts.isStringLiteral(node) && ts.isJsxExpression(node.parent)
            && ts.isJsxElement(node.parent.parent) ? node.text : '';
      if (/\p{L}/u.test(text) && !allowed.has(text)) plainText.push(`${name}: ${text}`);
      ts.forEachChild(node, visit);
    }
    visit(source);
  }
  assert.deepEqual(plainText, []);
});

test('messages handle interpolation, plurals and deterministic fallbacks', () => {
  assert.equal(createI18n('en-US').t('taskCount', { count: 1 }), '1 task');
  assert.equal(createI18n('en-US').t('taskCount', { count: 2 }), '2 tasks');
  assert.equal(createI18n('zh-CN').t('taskCount', { count: 1000 }), '1,000 项任务');
  assert.equal(createI18n('zh-CN', {}).t('taskCount', { count: 1 }), '1 task');
  assert.equal(createI18n('zh-CN', {}).t('settings'), 'Settings');
  assert.equal(createI18n('zh-CN').t('unknownTestKey'), 'unknownTestKey');
  assert.equal(createI18n('zh-CN').t('restoreTask', { title: '\u007Bcount\u007D' }), '恢复「{count}」');
});

test('local date, day-of-week, time, percentages and file sizes use the active locale', () => {
  const en = createI18n('en-US');
  const zh = createI18n('zh-CN');
  assert.equal(en.calendar('2026-01-02'), 'Jan 2');
  assert.equal(zh.calendar('2026-01-02'), '1月2日');
  assert.equal(en.weekday(0, 'long'), 'Monday');
  assert.equal(zh.weekday(0, 'long'), '星期一');
  assert.match(en.time('17:30'), /^5:30\sPM$/);
  assert.equal(zh.time('17:30'), '17:30');
  assert.equal(en.number(0.5, { style: 'percent' }), '50%');
  assert.equal(zh.number(1500 / 1024, { style: 'unit', unit: 'kilobyte', maximumFractionDigits: 1 }), '1.5 kB');
});

test('real Language Settings and task history render in both languages without translating task contents', async () => {
  const server = await createServer({ server: { middlewareMode: true, hmr: false, watch: null }, optimizeDeps: { noDiscovery: true }, appType: 'custom' });
  try {
    const { LanguageSettings } = await server.ssrLoadModule('/src/i18n/LanguageSettings.tsx');
    const { languageContext } = await server.ssrLoadModule('/src/i18n/context.ts');
    const { TaskHistory } = await server.ssrLoadModule('/src/TaskHistory.tsx');
    const { TaskDetails } = await server.ssrLoadModule('/src/TaskDetails.tsx');
    const userTitle = 'Fix build / 修复构建';
    const task = { id: 't', title: userTitle, notes: 'My notes / 我的备注', priority: 'medium', categoryId: 'work',
      scheduledDate: null, dueDate: null, dueTime: null, completedAt: '2026-01-02T17:30:00-05:00' };
    const categories = [{ id: 'work', name: 'Work / 工作', color: '#888888' }];
    for (const locale of ['en-US', 'zh-CN']) {
      const i18n = createI18n(locale);
      const context = { ...i18n, preference: locale, changePreference: async () => {} };
      const withContext = (component, props) => renderToStaticMarkup(createElement(languageContext.Provider, {
        value: context,
      }, createElement(component, props)));
      const settings = withContext(LanguageSettings);
      assert.ok(settings.includes(i18n.t('displayLanguage')));
      assert.ok(settings.includes(i18n.t('systemDefault')));
      assert.match(settings, new RegExp(`<option(?=[^>]*value="${locale}")(?=[^>]*selected)[^>]*>`));
      const history = withContext(TaskHistory, { kind: 'completed', items: [task], run: async () => true, openTask: () => {} });
      assert.ok(history.includes(i18n.t('completed')));
      assert.ok(history.includes(`>${userTitle}</button>`));
      assert.ok(history.includes(i18n.t('restoreTask', { title: userTitle })));
      const detail = withContext(TaskDetails, { task, categories, history: [], subtasks: [], run: async () => true, onClose: () => {} });
      assert.ok(detail.includes(i18n.t('taskDetails')));
      assert.ok(detail.includes(userTitle));
      assert.ok(detail.includes(task.notes));
      assert.ok(detail.includes(categories[0].name));
    }
  } finally {
    await server.close();
  }
});
