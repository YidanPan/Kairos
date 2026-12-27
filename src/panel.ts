import { invoke } from '@tauri-apps/api/core';
import {
  LogicalSize,
  PhysicalPosition,
  availableMonitors,
  currentMonitor,
  getCurrentWindow,
  primaryMonitor,
} from '@tauri-apps/api/window';
import type { Monitor } from '@tauri-apps/api/window';
import type { PointerEvent } from 'react';

export type Theme = 'system' | 'light' | 'dark';
export type Transparency = 'solid' | 'light' | 'medium' | 'transparent' | 'glass';
export interface Appearance {
  theme: Theme;
  transparency: Transparency;
}

interface Layout {
  left: number;
  top: number;
  width: number;
  height: number;
  manualHeights?: Partial<Record<LayoutMode, number>>;
}
interface Preferences extends Appearance {
  display: string | null;
  layouts: Record<string, Layout>;
}

export const defaultAppearance: Appearance = { theme: 'system', transparency: 'light' };
const minimumWidth = 320;
const minimumHeight = 250;
const defaultWidth = 440;
const minimumHeights = { standard: minimumHeight, compact: 180, focus: 130, settings: minimumHeight };
type LayoutMode = keyof typeof minimumHeights;

export const resizeHandles = [
  'North',
  'South',
  'East',
  'West',
  'NorthEast',
  'NorthWest',
  'SouthEast',
  'SouthWest',
] as const;
type Gesture = 'Move' | (typeof resizeHandles)[number];

function monitorKey(monitor: Monitor) {
  return monitor.name ?? `${monitor.position.x},${monitor.position.y}`;
}

function monitorBounds(monitor: Monitor) {
  const { scaleFactor, workArea } = monitor;
  const width = workArea.size.width / scaleFactor;
  const height = workArea.size.height / scaleFactor;
  return { width, height, maxHeight: Math.floor(height * 0.7) };
}

function clamp(value: number, minimum: number, maximum: number) {
  return Math.min(Math.max(value, minimum), maximum);
}

// Consume the latest pointer location only once per queued window update. Pointer-up
// can carry a final delta that was never delivered as a pointermove.
function captureGesture(
  event: PointerEvent<HTMLElement>,
  signal: AbortSignal,
  update: (dx: number, dy: number) => void,
  finish: () => void,
) {
  const target = event.currentTarget;
  const pointer = event.pointerId;
  const { screenX, screenY } = event;
  target.setPointerCapture(pointer);
  event.preventDefault();
  const listeners = new AbortController();

  function move(e: globalThis.PointerEvent) {
    if (e.pointerId === pointer) update(e.screenX - screenX, e.screenY - screenY);
  }
  function end(e: globalThis.PointerEvent) {
    if (e.pointerId !== pointer) return;
    if (e.type === 'pointerup') move(e);
    listeners.abort();
    signal.removeEventListener('abort', abort);
    finish();
  }
  const abort = () => listeners.abort();
  signal.addEventListener('abort', abort, { once: true });
  target.addEventListener('pointermove', move, { signal: listeners.signal });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
    target.addEventListener(type, end, { signal: listeners.signal });
  }
}

export function setBackdrop(appearance: Appearance, dark: boolean) {
  const opacity = { solid: 0, light: 198, medium: 150, transparent: 88, glass: 48 }[appearance.transparency];
  const base = dark ? 23 : 245;
  return invoke<boolean>('set_panel_backdrop', {
    tint: opacity ? [base, base, base, opacity] : null,
    glass: appearance.transparency === 'glass',
  });
}

export async function connectPanel(
  signal: AbortSignal,
  report: (error: unknown) => void,
  initialMode: LayoutMode = 'standard',
) {
  const window = getCurrentWindow();
  let preferences: Preferences = { ...defaultAppearance, display: null, layouts: {} };
  let lastTopology = '';
  let contentHeight = minimumHeights[initialMode];
  let layoutMode = initialMode;
  let dragging = false;
  const minHeight = () => minimumHeights[layoutMode];
  let unexpandedHeight: number | null = null;
  let suppressGeometryUntil = 0;
  let geometryTimer = 0;
  let queue = Promise.resolve();
  let observing = false;

  function schedule(operation: () => Promise<void>) {
    queue = queue
      .then(async () => {
        if (!signal.aborted) await operation();
      })
      .catch(report);
    return queue;
  }

  async function persist() {
    await invoke('save_panel_preferences', { preferences });
  }

  function preferredHeight(monitor: Monitor) {
    const layout = preferences.layouts[monitorKey(monitor)];
    const saved = layout?.manualHeights?.[layoutMode];
    const floor = layoutMode === 'standard' ? layout?.height ?? minimumHeight : minHeight();
    return clamp(saved ?? Math.max(floor, contentHeight), minHeight(), monitorBounds(monitor).maxHeight);
  }

  function startGesture(event: PointerEvent<HTMLElement>, direction: Gesture) {
    if (event.button !== 0 || !event.isPrimary || dragging || signal.aborted) return;
    const mode = layoutMode;
    const readOrigin = async () => Promise.all([window.outerPosition(), window.innerSize(), currentMonitor()]);
    let origin: Awaited<ReturnType<typeof readOrigin>> | undefined;
    let pending = false;
    let changed = false;
    let dx = 0;
    let dy = 0;

    function update(x: number, y: number) {
      if (x === dx && y === dy) return;
      dx = x;
      dy = y;
      if (pending) return;
      pending = true;
      void schedule(async () => {
        pending = false;
        if (!origin) return;
        const [position, size, monitor] = origin;
        if (!monitor) return;
        const { scaleFactor: scale, workArea } = monitor;
        const x = Math.round(dx * scale);
        const y = Math.round(dy * scale);
        if (direction === 'Move') {
          await window.setPosition(new PhysicalPosition(position.x + x, position.y + y));
        } else {
          // Work in physical pixels so the opposite edge stays fixed at fractional DPI.
          const west = direction.includes('West');
          const north = direction.includes('North');
          const maxWidth = west ? position.x + size.width - workArea.position.x
            : workArea.position.x + workArea.size.width - position.x;
          const maxHeight = north ? position.y + size.height - workArea.position.y
            : workArea.position.y + workArea.size.height - position.y;
          const bounds = monitorBounds(monitor);
          const width = west || direction.includes('East')
            ? clamp(size.width + (west ? -x : x), Math.round(minimumWidth * scale),
                Math.min(Math.round(Math.floor(bounds.width) * scale), Math.max(size.width, maxWidth)))
            : size.width;
          const height = north || direction.includes('South')
            ? clamp(size.height + (north ? -y : y), Math.round(minimumHeights[mode] * scale),
                Math.min(Math.round(bounds.maxHeight * scale), Math.max(size.height, maxHeight)))
            : size.height;
          if (!changed && width === size.width && height === size.height) return;
          const operations = [window.setSize(new LogicalSize(width / scale, height / scale))];
          if (west || north) {
            operations.push(window.setPosition(new PhysicalPosition(
              position.x + (west ? size.width - width : 0),
              position.y + (north ? size.height - height : 0),
            )));
          }
          await Promise.all(operations);
        }
        changed = true;
      });
    }

    function finish() {
      dragging = false;
      void schedule(async () => {
        if (!changed) return;
        suppressGeometryUntil = performance.now() + 180;
        if (direction !== 'Move') unexpandedHeight = null;
        await saveGeometry(direction === 'Move' ? undefined : mode);
      });
    }

    try {
      captureGesture(event, signal, update, finish);
    } catch (error) {
      report(error);
      return;
    }
    dragging = true;
    globalThis.clearTimeout(geometryTimer);
    void schedule(async () => { origin = await readOrigin(); });
  }

  async function constrain(monitor: Monitor) {
    const { maxHeight } = monitorBounds(monitor);
    const maxWidth = Math.floor(monitor.workArea.size.width / monitor.scaleFactor);
    await window.setSizeConstraints({
      minWidth: Math.min(minimumWidth, maxWidth),
      minHeight: Math.min(minHeight(), maxHeight),
      maxHeight,
      maxWidth,
    });
  }

  async function setHeight(monitor: Monitor, width: number, height: number) {
    const { x, y } = await window.outerPosition();
    const bottom = monitor.workArea.position.y + monitor.workArea.size.height;
    const overflow = Math.round(y + height * monitor.scaleFactor - bottom);
    suppressGeometryUntil = performance.now() + 350;
    if (overflow > 0) await window.setPosition(new PhysicalPosition(x, y - overflow));
    await window.setSize(new LogicalSize(width, height));
  }

  async function restore(monitor: Monitor) {
    suppressGeometryUntil = performance.now() + 550;
    const bounds = monitorBounds(monitor);
    const saved = preferences.layouts[monitorKey(monitor)];
    const width = clamp(saved?.width ?? defaultWidth, minimumWidth, bounds.width);
    const height = preferredHeight(monitor);
    const left = clamp(saved?.left ?? bounds.width - width - 22, 0, bounds.width - width);
    const top = clamp(saved?.top ?? 22, 0, bounds.height - height);
    const { scaleFactor: scale, workArea } = monitor;
    await window.setPosition(
      new PhysicalPosition(
        workArea.position.x + Math.round(left * scale),
        workArea.position.y + Math.round(top * scale),
      ),
    );
    await constrain(monitor);
    await window.setSize(new LogicalSize(width, height));
    unexpandedHeight = null;
  }

  async function checkDisplays() {
    const displays = await availableMonitors();
    if (!displays.length) {
      lastTopology = '';
      return false;
    }
    if (await window.isMinimized()) return false;
    const topology = JSON.stringify(
      [...displays]
        .sort((left, right) => monitorKey(left).localeCompare(monitorKey(right)))
        .map((display) => [monitorKey(display), display.workArea, display.scaleFactor]),
    );
    if (topology === lastTopology) return true;
    lastTopology = '';
    const preferred = displays.find((display) => monitorKey(display) === preferences.display);
    const screen = preferred ?? (await primaryMonitor()) ?? displays[0];
    await restore(screen);
    lastTopology = topology;
    return false;
  }

  async function saveGeometry(resized?: LayoutMode) {
    const monitor = await currentMonitor();
    if (!monitor || (await window.isMinimized())) return;
    const display = monitorKey(monitor);
    if (preferences.display !== display) {
      await constrain(monitor);
      if (preferences.layouts[display]) {
        preferences = { ...preferences, display };
        await restore(monitor);
        await persist();
        return;
      }
    }
    const [position, size] = await Promise.all([window.outerPosition(), window.innerSize()]);
    const scale = monitor.scaleFactor;
    const previous = preferences.layouts[display];
    const manualHeights = { ...previous?.manualHeights };
    if (resized) manualHeights[resized] = size.height / scale;
    const layout = {
      left: (position.x - monitor.workArea.position.x) / scale,
      top: (position.y - monitor.workArea.position.y) / scale,
      width: size.width / scale,
      height: previous?.height ?? minimumHeight,
      manualHeights,
    };
    preferences = { ...preferences, display, layouts: { ...preferences.layouts, [display]: layout } };
    await persist();
  }

  function geometryChanged() {
    if (!observing || dragging || performance.now() < suppressGeometryUntil) return;
    globalThis.clearTimeout(geometryTimer);
    geometryTimer = globalThis.setTimeout(() => {
      void schedule(async () => {
        if (!dragging && performance.now() >= suppressGeometryUntil && await checkDisplays()) await saveGeometry();
      });
    }, 180);
  }

  try {
    const saved = await invoke<Preferences | null>('load_panel_preferences');
    if (saved) preferences = { ...preferences, ...saved };
  } catch (error) {
    report(error);
  }
  if (signal.aborted) return;

  const cleanup: Array<() => void> = [];
  signal.addEventListener(
    'abort',
    () => {
      globalThis.clearTimeout(geometryTimer);
      for (const release of cleanup) release();
    },
    { once: true },
  );

  try {
    for (const register of [
      window.onMoved.bind(window),
      window.onResized.bind(window),
      window.onScaleChanged.bind(window),
    ]) {
      const release = await register(geometryChanged);
      if (signal.aborted) {
        release();
        return;
      }
      cleanup.push(release);
    }
    const interval = globalThis.setInterval(() => {
      void schedule(async () => {
        if (!dragging) await checkDisplays();
      });
    }, 2500);
    cleanup.push(() => globalThis.clearInterval(interval));
    observing = true;
    await checkDisplays();
  } catch (error) {
    report(error);
  } finally {
    if (!signal.aborted) await window.show();
  }

  return {
    startGesture,
    appearance: { theme: preferences.theme, transparency: preferences.transparency },
    updateAppearance(appearance: Appearance) {
      return schedule(async () => {
        preferences = { ...preferences, ...appearance };
        await persist();
      });
    },
    fit(height: number, mode: LayoutMode = 'standard') {
      if (contentHeight === height && layoutMode === mode) return;
      const changed = mode !== layoutMode;
      layoutMode = mode;
      if (changed) unexpandedHeight = null;
      contentHeight = height;
      if (dragging && !changed) return;
      void schedule(async () => {
        if ((dragging && !changed) || mode !== layoutMode) return;
        const monitor = await currentMonitor();
        if (!monitor || unexpandedHeight !== null || (await window.isMinimized())) return;
        const size = (await window.innerSize()).toLogical(monitor.scaleFactor);
        if (changed) await constrain(monitor);
        const desired = preferredHeight(monitor);
        if (Math.abs(size.height - desired) < 1) return;
        await setHeight(monitor, size.width, desired);
      });
    },
    resetHeight() {
      return schedule(async () => {
        const monitor = await currentMonitor();
        if (!monitor) return;
        const saved = preferences.layouts[monitorKey(monitor)];
        if (saved?.manualHeights) delete saved.manualHeights[layoutMode];
        if (saved && layoutMode === 'standard') saved.height = minimumHeight;
        unexpandedHeight = null;
        const size = (await window.innerSize()).toLogical(monitor.scaleFactor);
        await setHeight(monitor, size.width, preferredHeight(monitor));
        await persist();
      });
    },
    toggleExpanded() {
      return schedule(async () => {
        const monitor = await currentMonitor();
        if (!monitor) return;
        const size = (await window.innerSize()).toLogical(monitor.scaleFactor);
        const maxHeight = monitorBounds(monitor).maxHeight;
        const target =
          unexpandedHeight === null ? maxHeight : clamp(unexpandedHeight, minHeight(), maxHeight);
        await setHeight(monitor, size.width, target);
        unexpandedHeight = unexpandedHeight === null ? size.height : null;
      });
    },
  };
}

export type Panel = NonNullable<Awaited<ReturnType<typeof connectPanel>>>;
