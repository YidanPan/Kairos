import { strict as assert } from 'node:assert';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { test } from 'node:test';
import { artifactNames, latestManifest, releaseNotes, releaseVersion, verifyDraft } from '../scripts/release.mjs';

test('only stable tags matching every product version can enter the release pipeline', () => {
  assert.equal(releaseVersion('v1.0.1', { npm: '1.0.1', tauri: '1.0.1' }), '1.0.1');
  for (const tag of ['1.0.1', 'v01.0.1', 'v1.0.1-preview.1', 'v1.0.1+test']) {
    assert.throws(() => releaseVersion(tag, {}), /stable/u);
  }
  assert.throws(() => releaseVersion('v1.0.1', { npm: '1.0.0' }), /does not match/u);
});

test('release notes require the matching version section', () => {
  assert.equal(releaseNotes('## Unreleased\n\nNot ready\n## [1.0.1] - 2026-12-05\n\nFix.\n## [1.0.0]\nEarlier', '1.0.1'), 'Fix.');
  assert.throws(() => releaseNotes('## [1.0.0]\nEarlier only', '1.0.1'), /needs a version section/u);
  assert.throws(() => releaseNotes('## [1.0.1]\n\n', '1.0.1'), /no release notes/u);
});

test('one feed references both artifacts with inline signature contents', () => {
  // These are format fixtures. The native CI jobs verify signatures over real files.
  const signature = (label) => Buffer.from('untrusted comment: fixture ' + label).toString('base64');
  const { windows, mac, dmg } = artifactNames('1.0.1');
  const signatures = { [windows]: signature('windows'), [mac]: signature('mac') };
  const inputs = { version: '1.0.1', notes: 'Fix.', date: '2026-12-05T10:14:00+08:00', signatures };
  const feed = latestManifest(inputs);
  assert.equal(feed.pub_date, '2026-12-05T02:14:00.000Z');
  assert.deepEqual(Object.keys(feed.platforms), ['windows-x86_64', 'darwin-aarch64']);
  assert.deepEqual(feed.platforms['windows-x86_64'], {
    url: 'https://github.com/YidanPan/Kairos/releases/download/v1.0.1/' + windows,
    signature: signatures[windows],
  });
  assert.deepEqual(feed.platforms['darwin-aarch64'], {
    url: 'https://github.com/YidanPan/Kairos/releases/download/v1.0.1/' + mac,
    signature: signatures[mac],
  });
  assert.ok(!JSON.stringify(feed).includes(dmg));
  assert.throws(() => latestManifest({ ...inputs, signatures: { [windows]: signatures[windows] } }), /Missing signature/u);
  assert.throws(() => latestManifest({ ...inputs, signatures: { ...signatures, [mac]: feed.platforms['darwin-aarch64'].url + '.sig' } }), /Invalid Tauri signature/u);
});

test('the release assembler verifies two signed files, rejects tampering and produces repeatable metadata',
  { skip: process.env.KAIROS_TEST_RELEASE_SIGNATURES !== '1' }, () => {
    const scratch = mkdtempSync(join(tmpdir(), 'kairos-release-test-'));
    try {
      const cli = resolve('node_modules/@tauri-apps/cli/tauri.js');
      const env = { ...process.env };
      delete env.TAURI_SIGNING_PRIVATE_KEY;
      delete env.TAURI_SIGNING_PRIVATE_KEY_PASSWORD;
      delete env.TAURI_SIGNING_PRIVATE_KEY_PATH;
      const sign = (...args) => execFileSync(process.execPath, [cli, 'signer', ...args], { env, stdio: 'ignore' });
      const key = join(scratch, 'key');
      sign('generate', '--ci', '--write-keys', key);

      const names = artifactNames('1.0.1');
      const input = join(scratch, 'input');
      mkdirSync(input);
      for (const name of [names.windows, names.mac, names.dmg]) {
        writeFileSync(join(input, name), 'Release assembly fixture for ' + name);
      }
      for (const name of [names.windows, names.mac]) {
        sign('sign', '--private-key-path', key, '--app-version', '1.0.1', join(input, name));
      }

      mkdirSync(join(scratch, 'scripts'));
      const script = join(scratch, 'scripts', 'release.mjs');
      copyFileSync('scripts/release.mjs', script);
      mkdirSync(join(scratch, 'src-tauri'));
      writeFileSync(join(scratch, 'package.json'), JSON.stringify({ version: '1.0.1' }));
      writeFileSync(join(scratch, 'package-lock.json'), JSON.stringify({ version: '1.0.1', packages: { '': { version: '1.0.1' } } }));
      writeFileSync(join(scratch, 'src-tauri/Cargo.toml'), '[package]\nversion = "1.0.1"\n');
      const cargoLock = join(scratch, 'src-tauri/Cargo.lock');
      const matchingLock = '[[package]]\nname = "fixture"\nversion = "8.0.0"\n\n[[package]]\nname = "kairos"\nversion = "1.0.1"\n';
      writeFileSync(cargoLock, matchingLock);
      writeFileSync(join(scratch, 'src-tauri/tauri.conf.json'), JSON.stringify({
        version: '1.0.1', plugins: { updater: { pubkey: readFileSync(key + '.pub', 'utf8').trim() } },
      }));
      writeFileSync(join(scratch, 'CHANGELOG.md'), '## [1.0.1]\n\nTest notes.\n');
      const assemble = (out) => execFileSync(process.execPath, [
        script, 'assemble', 'v1.0.1', input, join(scratch, out), '2026-12-05T00:00:00Z',
      ], { stdio: 'pipe' });

      writeFileSync(cargoLock, matchingLock.replace('1.0.1', '1.0.0'));
      assert.throws(() => assemble('wrong-lock-version'), /Cargo\.lock version 1\.0\.0 does not match v1\.0\.1/u);
      writeFileSync(cargoLock, matchingLock);

      assemble('one');
      const checks = readFileSync(join(scratch, 'one', 'SHA256SUMS.txt'), 'utf8').trim().split('\n');
      const verified = checks.map((line) => line.match(/^[a-f0-9]{64}  (.+)$/u)?.[1]);
      assert.deepEqual(verified, [...names.windowsFiles, ...names.macFiles, 'latest.json'].sort());

      const output = join(scratch, 'one');
      const draftFiles = [...verified, 'SHA256SUMS.txt'];
      const draft = () => ({
        draft: true,
        tag_name: 'v1.0.1',
        assets: draftFiles.map((name) => {
          const bytes = readFileSync(join(output, name));
          return {
            name, state: 'uploaded', size: bytes.length,
            digest: 'sha256:' + createHash('sha256').update(bytes).digest('hex'),
            browser_download_url: 'https://github.com/YidanPan/Kairos/releases/download/untagged-fixture/' + name,
          };
        }),
      });
      verifyDraft('v1.0.1', output, draftFiles, draft());
      const badDigest = draft();
      badDigest.assets[0].digest = 'sha256:wrong';
      assert.throws(() => verifyDraft('v1.0.1', output, draftFiles, badDigest), /asset digest does not match/u);
      const feedFile = join(output, 'latest.json');
      const validFeed = readFileSync(feedFile, 'utf8');
      const draftFeed = validFeed.replace('/download/v1.0.1/', '/download/untagged-fixture/');
      writeFileSync(feedFile, draftFeed);
      assert.throws(() => verifyDraft('v1.0.1', output, draftFiles, draft()), /tagged asset/u);
      writeFileSync(feedFile, validFeed);
      assemble('two');
      for (const name of ['latest.json', 'SHA256SUMS.txt']) {
        assert.deepEqual(readFileSync(join(scratch, 'one', name)), readFileSync(join(scratch, 'two', name)));
      }
      const notes = readFileSync(join(scratch, 'one', 'release-notes.md'), 'utf8');
      assert.match(notes, /no Authenticode publisher signature/u);
      assert.match(notes, /no Developer ID signature or Apple notarization/u);
      assert.match(notes, /blob\/v1\.0\.1\/docs\/auto-updater\/INSTALLATION\.md/u);
      sign('sign', '--private-key-path', key, '--app-version', '1.0.0', join(input, names.mac));
      assert.throws(() => assemble('wrong-version'), /does not bind version/u);
      writeFileSync(join(input, names.windows), 'Tampered');
      assert.throws(() => assemble('tampered'));
    } finally {
      rmSync(scratch, { recursive: true, force: true });
    }
  });
