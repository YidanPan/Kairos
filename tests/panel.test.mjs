import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { setImmediate } from 'node:timers/promises';
import { clearMocks, mockIPC, mockWindows } from '@tauri-apps/api/mocks';
import { connectPanel, defaultAppearance, setBackdrop } from '../node_modules/.cache/kairos-tests/panel.js';

globalThis.window = globalThis;

const primary = {
  name: 'Primary', scaleFactor: 1,
  position: { x: 0, y: 0 }, size: { width: 1920, height: 1080 },
  workArea: { position: { x: 0, y: 0 }, size: { width: 1920, height: 1040 } },
};
const secondary = {
  name: 'Secondary', scaleFactor: 1.25,
  position: { x: -1600, y: 0 }, size: { width: 1600, height: 1000 },
  workArea: { position: { x: -1600, y: 20 }, size: { width: 1600, height: 900 } },
};

async function startPanel(context, { positionFailures = 0, initialMode, manualHeights } = {}) {
  const lifetime = new AbortController();
  let poll;
  let failuresLeft = positionFailures;
  let failResize = false;
  context.mock.method(globalThis, 'setInterval', (callback) => {
    poll = callback;
    return 0;
  });
  mockWindows('main');
  context.after(() => {
    lifetime.abort();
    clearMocks();
  });

  const state = {
    displays: [primary, secondary], positions: [], sizes: [], writes: [], errors: [],
    preferences: {
      display: secondary.name, theme: 'system', transparency: 'light',
      layouts: {
        [primary.name]: { left: 120, top: 80, width: 400, height: 350 },
        [secondary.name]: { left: 32, top: 24, width: 480, height: 650, manualHeights },
      },
    },
  };
  mockIPC((command, args) => {
    switch (command) {
      case 'load_panel_preferences': return state.preferences;
      case 'save_panel_preferences': return state.writes.push(args.preferences);
      case 'plugin:window|available_monitors': return state.displays;
      case 'plugin:window|primary_monitor': return primary;
      case 'plugin:window|current_monitor': return secondary;
      case 'plugin:window|outer_position': return state.positions.at(-1);
      case 'plugin:window|inner_size': {
        const size = state.sizes.at(-1);
        return { width: Math.round(size.width * 1.25), height: Math.round(size.height * 1.25) };
      }
      case 'plugin:window|is_minimized': return false;
      case 'plugin:window|set_position': {
        if (failuresLeft > 0) {
          failuresLeft--;
          throw new Error('Display temporarily unavailable');
        }
        state.positions.push(args.value.toJSON().Physical);
        return;
      }
      case 'plugin:window|set_size': {
        if (failResize) {
          failResize = false;
          throw new Error('Could not resize the panel');
        }
        return state.sizes.push(args.value.toJSON().Logical);
      }
      case 'plugin:window|set_size_constraints':
      case 'plugin:window|show': return;
      default: throw new Error(`Unexpected command: ${command}`);
    }
  }, { shouldMockEvents: true });
  const controller = await connectPanel(lifetime.signal, (error) => state.errors.push(error), initialMode);
  return {
    controller, positions: state.positions, sizes: state.sizes, writes: state.writes, errors: state.errors,
    failNextPlacement() { failuresLeft++; },
    failNextResize() { failResize = true; },
    async changeDisplays(displays) {
      state.displays = displays;
      assert.ok(poll, 'the display watcher is running');
      poll();
      await setImmediate();
    },
  };
}

test('Windows keeps the WebView flush with the native window for rounded clipping', () => {
  const config = JSON.parse(readFileSync(new URL('../src-tauri/tauri.conf.json', import.meta.url), 'utf8'));
  const main = config.app.windows.find((win) => win.label === 'main');
  assert.equal(main.transparent, true);
  assert.equal(main.decorations, false);
  assert.equal(main.shadow, false);
});

test('liquid glass is opt-in, persists and releases the native backdrop when disabled', async (context) => {
  const { controller, writes } = await startPanel(context);
  assert.equal(defaultAppearance.transparency, 'light');
  const glass = { ...controller.appearance, transparency: 'glass' };
  await controller.updateAppearance(glass);
  assert.equal(writes.at(-1).transparency, 'glass');
  const effects = [];
  mockIPC((command, args) => {
    assert.equal(command, 'set_panel_backdrop');
    effects.push(args);
    return args.enabled;
  }, { shouldMockEvents: true });
  assert.equal(await setBackdrop(glass.transparency), true);
  assert.equal(await setBackdrop('solid'), false);
  assert.deepEqual(effects, [{ enabled: true }, { enabled: false }]);
});

test('restores separate layouts after disconnect and reconnect at different scales', async (context) => {
  const panel = await startPanel(context);
  assert.deepEqual(panel.positions, [{ x: -1560, y: 50 }]);
  assert.deepEqual(panel.sizes, [{ width: 480, height: 503 }]);

  await panel.changeDisplays([primary]);
  assert.deepEqual(panel.positions.at(-1), { x: 120, y: 80 });
  assert.deepEqual(panel.sizes.at(-1), { width: 400, height: 350 });

  await panel.changeDisplays([primary, secondary]);
  assert.deepEqual(panel.positions.at(-1), { x: -1560, y: 50 });
  assert.deepEqual(panel.sizes.at(-1), { width: 480, height: 503 });
  assert.deepEqual(panel.writes, []);
  assert.deepEqual(panel.errors, []);
});

test('ignores changes in monitor enumeration order', async (context) => {
  const panel = await startPanel(context);
  await panel.changeDisplays([secondary, primary]);
  assert.deepEqual(panel.positions, [{ x: -1560, y: 50 }]);
  assert.deepEqual(panel.errors, []);
});

test('retries initial placement after a transient display failure', async (context) => {
  const panel = await startPanel(context, { positionFailures: 1 });
  assert.match(panel.errors[0]?.message, /temporarily unavailable/);
  assert.deepEqual(panel.positions, []);

  await panel.changeDisplays([primary, secondary]);
  assert.deepEqual(panel.positions, [{ x: -1560, y: 50 }]);
  assert.equal(panel.errors.length, 1);
});

test('retries the same topology when relocation fails during disconnect', async (context) => {
  const panel = await startPanel(context);
  panel.failNextPlacement();
  await panel.changeDisplays([primary]);
  assert.match(panel.errors[0]?.message, /temporarily unavailable/);
  assert.deepEqual(panel.positions, [{ x: -1560, y: 50 }]);

  await panel.changeDisplays([primary]);
  assert.deepEqual(panel.positions.at(-1), { x: 120, y: 80 });
  assert.deepEqual(panel.writes, []);
});

test('restores the layout after a temporary loss of all monitor information', async (context) => {
  const panel = await startPanel(context);
  await panel.changeDisplays([]);
  assert.equal(panel.positions.length, 1);

  await panel.changeDisplays([primary, secondary]);
  assert.deepEqual(panel.positions, [{ x: -1560, y: 50 }, { x: -1560, y: 50 }]);
  assert.deepEqual(panel.writes, []);
});

test('restores the original layout when a display returns after a partial relocation', async (context) => {
  const panel = await startPanel(context);
  panel.failNextResize();
  await panel.changeDisplays([primary]);
  assert.deepEqual(panel.positions.at(-1), { x: 120, y: 80 });
  assert.match(panel.errors[0]?.message, /Could not resize/);

  await panel.changeDisplays([primary, secondary]);
  assert.deepEqual(panel.positions.at(-1), { x: -1560, y: 50 });
  assert.equal(panel.sizes.length, 2);
  assert.deepEqual(panel.writes, []);
});

function drag(controller, direction) {
  const target = new EventTarget();
  target.setPointerCapture = () => {};
  controller.startGesture({
    currentTarget: target, screenX: 12, screenY: 23, pointerId: 1,
    isPrimary: true, button: 0, preventDefault() {},
  }, direction);
  return (type, dx, dy, pointerId = 1) => target.dispatchEvent(Object.assign(new Event(type), {
    pointerId, screenX: 12 + dx, screenY: 23 + dy,
  }));
}

test('a saved Compact height is used before the window is first shown', async (context) => {
  const { sizes, controller } = await startPanel(context, { initialMode: 'compact', manualHeights: { compact: 192 } });
  controller.fit(345, 'compact');
  await setImmediate();
  assert.deepEqual(sizes, [{ width: 480, height: 192 }]);
});

test('Compact keeps a horizontal drag below 250px, saves release coordinates and ignores reflow', async (context) => {
  const { controller, sizes, writes, errors } = await startPanel(context);
  controller.fit(200, 'compact');
  await setImmediate();
  const send = drag(controller, 'East');
  send('pointermove', -120, 20);
  controller.fit(410, 'compact');
  send('pointerup', -80, 30);
  send('pointermove', -5, 10);
  await setImmediate();
  assert.deepEqual(sizes.at(-1), { width: 400, height: 200 });
  assert.equal(writes.at(-1).layouts.Secondary.manualHeights.compact, 200);
  controller.fit(490, 'compact');
  await setImmediate();
  assert.equal(sizes.at(-1).height, 200);
  controller.fit(490, 'settings');
  await setImmediate();
  assert.equal(sizes.at(-1).height, 490);
  controller.fit(210, 'compact');
  await setImmediate();
  assert.equal(sizes.at(-1).height, 200);
  await controller.resetHeight();
  assert.equal(sizes.at(-1).height, 210);
  assert.deepEqual(errors, []);
});

test('north-west resize anchors the opposite corner at fractional DPI and keeps heights by mode', async (context) => {
  const { controller, sizes, positions, errors, writes } = await startPanel(context);
  controller.fit(240, 'compact');
  await setImmediate();
  const send = drag(controller, 'NorthWest');
  send('pointermove', 100, 41);
  await setImmediate();
  send('pointerup', 222, 150);
  await setImmediate();
  assert.deepEqual(sizes.at(-1), { width: 320, height: 180 });
  assert.deepEqual(positions.at(-1), { x: -1360, y: 125 });
  controller.fit(160, 'focus');
  await setImmediate();
  const next = drag(controller, 'South');
  next('pointermove', 0, -110);
  next('pointercancel', 0, 0, 2);
  next('lostpointercapture', 0, 0);
  await setImmediate();
  const focus = Math.round(130 * secondary.scaleFactor) / secondary.scaleFactor;
  assert.equal(sizes.at(-1).height, focus);
  assert.deepEqual(writes.at(-1).layouts.Secondary.manualHeights, { compact: 180, focus });
  controller.fit(390, 'compact');
  await setImmediate();
  await controller.toggleExpanded();
  await controller.toggleExpanded();
  assert.equal(sizes.at(-1).height, 180);
  controller.fit(260, 'standard');
  await setImmediate();
  assert.equal(sizes.at(-1).height, 503);
  assert.deepEqual(errors, []);
});
