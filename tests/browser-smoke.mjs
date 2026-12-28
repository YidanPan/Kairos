import assert from 'node:assert/strict';
import { chromium } from '../tmp/browser-tools/node_modules/playwright/index.mjs';
import { build } from 'esbuild';
const result = await build({
  entryPoints: ['src/main.tsx'],
  bundle: true,
  loader:{'.woff2':'dataurl'},
  write: false,
  outdir: 'tmp/ui',
  format: 'iife',
  jsx: 'automatic',
  define: { 'import.meta.env.DEV': 'true', 'process.env.NODE_ENV': '"production"' },
});
const js = result.outputFiles.find((f) => f.path.endsWith('.js')).text;
const css = result.outputFiles.find((f) => f.path.endsWith('.css')).text;
const browser = await chromium.launch({ headless: true });
try {
  const p = await browser.newPage({ locale:'en-US',viewport: { width: 440, height: 625 } });
  p.setDefaultTimeout(12000);
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (e) => {
    if (e.type() === 'error') errors.push(e.text().slice(0, 200));
  });
  const btn = (name) => p.getByRole('button', { name, exact: true });
  const click = async (name) => btn(name).click();
  const snap = async (name) => p.screenshot({ path: 'tmp/' + name + '.png' });
  await p.route('http://127.0.0.1:5197/**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'text/html; charset=utf-8',
      body:
        '<!doctype html><style>' +
        css +
        '</style><div id="root"></div><script>' +
        js.replaceAll('</script', '<\\/script') +
        '</script>',
    });
  });
  await p.emulateMedia({ reducedMotion: 'no-preference' });
  await p.goto('http://127.0.0.1:5197/?demo');
  await p.locator('.task-row').first().waitFor();
  p.setDefaultTimeout(8000);
  await snap('home');
  assert.match(await p.locator('.workspace-summary time').innerText(), /[a-z]+day/i);
  const firstRow = p.locator('.task-row').first();
  // The short layout keeps rows usable and delays metadata without covering the next title.
  await p.setViewportSize({ width: 320, height: 250 });
  const rowCount = await p.locator('.task-row').evaluateAll((rows) =>
    rows.filter((row) => row.getBoundingClientRect().bottom <= innerHeight).length);
  assert(rowCount >= 3, 'three short demo tasks fit the minimum panel');
  await firstRow.locator('.task-check').hover();
  const info = firstRow.locator('.task-metadata');
  assert.equal(await info.isVisible(), false);
  await info.waitFor({ state: 'visible' });
  const bounds = await firstRow.boundingBox();
  const detailBounds = await info.boundingBox();
  assert(detailBounds.y + detailBounds.height <= bounds.y + bounds.height);
  assert.equal(await p.locator('.panel-scroll').first().evaluate((el) => el.scrollWidth <= el.clientWidth), true);
  await p.mouse.move(0, 0);
  await p.setViewportSize({ width: 440, height: 625 });

  await click('New task');
  const quick = p.getByLabel('New task title');
  await quick.fill('Read introduction');
  await quick.press('Shift+Enter');
  await btn('Read introduction').waitFor();
  assert.equal(await quick.inputValue(), '');
  assert(await quick.evaluate((input) => document.activeElement === input));
  await quick.fill('Review sources');
  await quick.press('Enter');
  await btn('Review sources').waitFor();
  assert.equal(await quick.count(), 0);
  assert.equal(await p.locator('.task-workspace > .feedback').count(), 0);

  await btn('Read introduction').dblclick();
  const edit = p.getByLabel('Edit task title', { exact: true });
  await edit.fill('   ');
  await edit.press('Enter');
  await p.getByText('Enter a task title.').waitFor();
  await edit.fill('Discard this title');
  await edit.press('Escape');
  await btn('Read introduction').waitFor();
  await btn('Read introduction').press('F2');
  await edit.fill('Read chapter 1');
  await edit.press('Enter');
  await btn('Read chapter 1').dblclick();
  await edit.fill('Read chapter 2');
  await p.locator('.workspace-summary h2').click();
  await btn('Read chapter 2').waitFor();
  await btn('Read chapter 2').click();
  assert.equal(await p.getByLabel('Task title', { exact: true }).inputValue(), 'Read chapter 2');
  await click('Close dialog');

  const completeReading = p.getByRole('checkbox', { name: 'Complete Read chapter 2' });
  await completeReading.click();
  await btn('Undo').waitFor();
  await click('New task');
  await quick.pressSequentially('draft');
  await quick.press('Control+z');
  assert.equal(await quick.inputValue(), '');
  assert.equal(await btn('Undo').count(), 1, 'text undo must not restore a task');
  await quick.press('Escape');
  await p.keyboard.press('Control+z');
  await completeReading.waitFor();
  assert.equal(await btn('Undo').count(), 0);

  await p.reload();
  await firstRow.waitFor();
  await firstRow.hover();
  await firstRow.getByLabel('Priority', { exact: true }).selectOption('low');
  await p.locator('.task-row[data-priority="low"]').first().waitFor();
  await click('Filter');
  await p.getByLabel('Filter by priority').selectOption('low');
  await click('Done');
  await click('New task');
  await p.getByLabel('New task title').fill('明天下午三点组会 #科研');
  await snap('add');
  await click('Add');
  await p.getByText('Added outside this view').waitFor();
  await click('View');
  await p.getByLabel('Task title', { exact: true }).fill('Team meeting');
  await p.keyboard.press('Control+Enter');
  await btn('Clear all').first().click();
  await btn('Team meeting').waitFor();
  const meeting = p.locator('.task-row').filter({ hasText: 'Team meeting' });
  const frames = await meeting.evaluate(async (row) => {
    const start = row.getBoundingClientRect().left;
    const span = row.querySelector('.task-title span');
    const samples = [];
    row.querySelector('.task-check').click();
    while (row.isConnected && samples.length < 120) {
      await new Promise(requestAnimationFrame);
      if (!row.isConnected) break;
      const x = row.getBoundingClientRect().left - start;
      samples.push({ x, strike: getComputedStyle(span).backgroundSize });
    }
    return samples;
  });
  assert(frames.some(({ x, strike }) => x > -30 && strike.startsWith('100%')));
  assert(frames.some(({ x }) => x < -30));
  assert(frames.every(({ x }, i) => !i || x <= frames[i - 1].x), 'no flash back after sliding out');
  assert.equal(await meeting.count(), 0);
  assert.equal(await p.locator('.task-workspace > .feedback').count(), 0);
  await p.locator('.workspace-summary').getByRole('button', { name: 'Undo' }).click();
  await btn('Team meeting').waitFor();
  await p.emulateMedia({ reducedMotion: 'reduce' });
  await meeting.locator('.task-check').press('Space');
  await btn('Undo').waitFor();
  assert.equal(await meeting.count(), 0);
  await click('Undo');
  await btn('Team meeting').waitFor();
  await p.emulateMedia({ reducedMotion: 'no-preference' });
  await p.getByRole('button', { name: /Plan carried tasks/ }).click();
  await click('Tomorrow');
  await click('More');
  await click('Statistics');
  await p.getByText('Last 28 days').waitFor();
  await snap('stats');
  await click('Close dialog');
  const greeting = await p.locator('.workspace-summary h2').textContent();
  await p.getByLabel('Panel layout').selectOption('compact');
  for (const [width, height] of [[440, 420], [444, 222], [320, 180], [320, 210]]) {
    await p.setViewportSize({ width, height });
    const heading = p.locator('.workspace-summary h2');
    assert.equal(await heading.textContent(), greeting);
    assert.ok(await heading.isVisible());
    assert.equal(await heading.evaluate((el) => el.scrollWidth <= el.clientWidth), true);
    assert.equal(await p.locator('.panel-scroll').first().evaluate((el) => el.scrollWidth <= el.clientWidth), true);
    assert.equal(await p.locator('.daily-progress').locator('progress').isVisible(), true);
  }
  await snap('compact');
  await p.getByLabel('Panel layout').selectOption('focus');
  await snap('focus');
  await p.getByLabel('Panel layout').selectOption('standard');
  await p.setViewportSize({ width: 320, height: 580 });
  await click('Settings');
  await p.locator('.language-settings select').selectOption('zh-CN');
  await p.reload();
  await p.getByText('修改论文摘要').waitFor();
  await p.mouse.move(1, 1);
  await p.setViewportSize({ width: 360, height: 624 });
  await snap('zh');
  await p.emulateMedia({ colorScheme: 'dark' });
  await p.setViewportSize({ width: 320, height: 580 });
  await p.locator('.panel[data-theme=dark]').waitFor();
  await p.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished)));
  await snap('zhdark');
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await click('设置');
  await snap('zhsettings');
  const surface = p.locator('#appearance-settings select').nth(1);
  assert.deepEqual(await surface.locator('option').allTextContents(), ['不透明', '低透明度', '中等', '透明', '液态玻璃']);
  for (const preset of ['solid', 'light', 'medium', 'transparent', 'glass']) {
    await surface.selectOption(preset);
    const current = p.locator(`.panel[data-transparency="${preset}"]`);
    assert.deepEqual(await current.evaluate((el) => {
      const css = getComputedStyle(el);
      return [css.borderTopLeftRadius, css.borderTopRightRadius, css.borderBottomLeftRadius, css.borderBottomRightRadius];
    }), Array(4).fill('26px'));
    assert.equal(await current.locator('.glass-reflection').count(), preset === 'glass' ? 1 : 0);
  }
  await p.setViewportSize({ width: 320, height: 250 });
  const settingsScroll = p.locator('.panel-scroll[role="region"]');
  assert.equal(await settingsScroll.evaluate((el) => getComputedStyle(el, '::-webkit-scrollbar').width), '12px');
  assert.equal(await settingsScroll.evaluate((el) => getComputedStyle(el, '::-webkit-scrollbar-button').display), 'none');
  await settingsScroll.evaluate((el) => { el.scrollTop = el.scrollHeight; });
  assert.ok(await settingsScroll.evaluate((el) => el.scrollTop > 0 && el.scrollWidth <= el.clientWidth));
  await click('返回任务');
  await p.locator('.mode-switch').selectOption('compact');
  await p.setViewportSize({ width: 320, height: 180 });
  const panel = p.locator('.panel');
  assert.equal(await panel.evaluate((el) => getComputedStyle(el).borderRadius), '26px');
  assert.ok(await p.locator('.workspace-summary h2').isVisible());
  // The visually hidden status label must not push the panel sideways.
  await p.locator('.task-indicators').first().evaluate((indicators) => {
    const state = document.createElement('span');
    state.className = 'task-state';
    state.innerHTML = '<span class="rescheduled"><span>Rescheduled</span></span>';
    indicators.replaceChildren(state);
  });
  for (const width of [320, 336, 440]) {
    await p.setViewportSize({ width, height: 180 });
    assert.ok(await p.locator('.panel-scroll').first().evaluate((el) => el.scrollWidth <= el.clientWidth));
  }
  await p.setViewportSize({ width: 320, height: 180 });
  await p.mouse.move(36, 2);
  const reflection = p.locator('.glass-reflection');
  assert.equal(await reflection.evaluate((el) => getComputedStyle(el).pointerEvents), 'none');
  assert.equal(await reflection.evaluate((el) => el.style.getPropertyValue('--glint-x')), '36px');
  await p.emulateMedia({ reducedMotion: 'reduce' });
  assert.equal(await reflection.evaluate((el) => getComputedStyle(el).backgroundImage), 'none');
  await click('设置');
  await surface.selectOption('solid');
  assert.equal(await reflection.count(), 0);
  assert.deepEqual(errors, []);
  console.log('smoke passed');
} catch (e) {
  console.error(e);
  process.exitCode = 1;
} finally {
  await browser.close();
}
