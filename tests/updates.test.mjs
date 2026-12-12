import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { createUpdateController, scheduleChecks } from '../node_modules/.cache/kairos-tests/updateController.js';

function setup({ windows = false, available = true } = {}) {
  const calls = [];
  const candidate = {
    version: '1.0.1',
    currentVersion: '1.0.0',
    async download(progress) {
      calls.push('download');
      progress({ event: 'Started', data: { contentLength: 12 } });
      progress({ event: 'Progress', data: { chunkLength: 3 } });
      progress({ event: 'Progress', data: { chunkLength: 9 } });
      progress({ event: 'Finished' });
    },
    async install() { calls.push('install'); },
    async close() { calls.push('release'); },
  };
  const api = {
    windows,
    async check() { calls.push('check'); return available ? candidate : null; },
    async relaunch() { calls.push('relaunch'); },
  };
  return { api, candidate, calls, updates: createUpdateController(api) };
}

test('a check is explicit, prevents concurrent requests and can find no newer release', async () => {
  const { updates, calls } = setup({ available: false });
  assert.equal(updates.getSnapshot().stage, 'idle');
  assert.deepEqual(calls, []);
  const check = updates.check();
  assert.equal(updates.getSnapshot().stage, 'checking');
  await updates.check();
  await check;
  assert.equal(updates.getSnapshot().stage, 'upToDate');
  assert.deepEqual(calls, ['check']);
});

test('Later discards an available release without making a download request', async () => {
  const { updates, calls } = setup();
  await updates.install();
  await updates.check();
  assert.deepEqual(updates.getSnapshot(), { stage: 'available', current: '1.0.0', version: '1.0.1', notes: undefined });
  await updates.later();
  await updates.install();
  assert.equal(updates.getSnapshot().stage, 'deferred');
  assert.deepEqual(calls, ['check', 'release']);
});

test('confirmation starts one download, indicates progress and offers macOS restart only after installation', async () => {
  const { updates, calls } = setup();
  const changes = [];
  const unsubscribe = updates.subscribe(() => changes.push(updates.getSnapshot()));
  await updates.check();
  const installation = updates.install();
  await updates.install();
  await installation;
  assert.ok(changes.some((state) => state.stage === 'downloading' && state.received === 3 && state.total === 12));
  assert.ok(changes.some((state) => state.stage === 'installing'));
  assert.deepEqual(updates.getSnapshot(), { stage: 'restartRequired', version: '1.0.1' });
  updates.restartLater();
  assert.equal(updates.getSnapshot().deferred, true);
  assert.deepEqual(calls, ['check', 'download', 'install']);
  await updates.restart();
  assert.deepEqual(calls, ['check', 'download', 'install', 'relaunch']);
  unsubscribe();
});

test('a bad signature stops before install and a retry needs a new check', async () => {
  const { updates, candidate, calls } = setup();
  candidate.download = async () => { throw new Error('signature verification failed'); };
  await updates.check();
  await updates.install();
  assert.equal(updates.getSnapshot().stage, 'error');
  assert.equal(updates.getSnapshot().message, 'updateBadSignature');
  await updates.install();
  assert.deepEqual(calls, ['check', 'release']);
});

test('check, download, installation and restart failures remain recoverable', async () => {
  const { updates, api, candidate } = setup();
  api.check = async () => { throw 'error decoding JSON response'; };
  await updates.check();
  assert.equal(updates.getSnapshot().message, 'updateInvalid');
  api.check = async () => { throw 'request timed out'; };
  await updates.check();
  assert.equal(updates.getSnapshot().message, 'updateCheckFailed');
  api.check = async () => candidate;
  const successfulDownload = candidate.download;
  candidate.download = async () => { throw 'request timed out'; };
  await updates.check();
  await updates.install();
  assert.equal(updates.getSnapshot().message, 'updateDownloadFailed');
  candidate.download = successfulDownload;
  candidate.install = async () => { throw new Error('permission denied'); };
  await updates.check();
  await updates.install();
  assert.equal(updates.getSnapshot().message, 'updateInstallFailed');
  candidate.install = async () => undefined;
  api.relaunch = async () => { throw new Error('restart failed'); };
  await updates.check();
  await updates.install();
  await updates.restart();
  assert.equal(updates.getSnapshot().error, 'updateRestartFailed');
  assert.equal(updates.getSnapshot().stage, 'restartRequired');
});

test('Windows hands off to the installer without claiming installation completed', async () => {
  const { updates, calls } = setup({ windows: true });
  await updates.check();
  await updates.install();
  await updates.restart();
  assert.equal(updates.getSnapshot().stage, 'installing');
  assert.deepEqual(calls, ['check', 'download', 'install']);
});

test('automatic polling checks immediately and daily, never downloads, and stops on opt-out',async()=>{
  const {updates,calls}=setup();
  let tick;
  const stop=scheduleChecks(updates.check,{
    setInterval(fn,delay){ assert.equal(delay,86400000); tick=fn; return 9; },
    clearInterval(id){assert.equal(id,9);tick=undefined;},
  });
  await Promise.resolve();
  assert.equal(updates.getSnapshot().stage,'available');
  tick();
  assert.deepEqual(calls,['check']);
  await updates.later();
  tick();
  await Promise.resolve();
  assert.deepEqual(calls,['check','release','check']);
  stop();
  assert.equal(tick,undefined);
});
