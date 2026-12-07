import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import process from 'node:process';
import { artifactNames } from './release.mjs';

const target = process.argv[2];
const useExistingArtifacts = process.argv[3] === '--verify-built';
const windows = target === 'x86_64-pc-windows-msvc';
if (windows ? process.platform !== 'win32' || process.arch !== 'x64'
  : target !== 'aarch64-apple-darwin' || process.platform !== 'darwin' || process.arch !== 'arm64') {
  throw new Error('Run the signed updater test on the native target');
}

const cli = resolve('node_modules/@tauri-apps/cli/tauri.js');
const directory = mkdtempSync(join(process.env.RUNNER_TEMP ?? tmpdir(), 'kairos-updater-test-'));
const key = join(directory, 'test.key');
const publicFile = key + '.pub';
const override = join(directory, 'tauri.test.conf.json');
const env = { ...process.env };
delete env.TAURI_SIGNING_PRIVATE_KEY;
delete env.TAURI_SIGNING_PRIVATE_KEY_PASSWORD;
delete env.TAURI_SIGNING_PRIVATE_KEY_PATH;
try {
  const config = JSON.parse(readFileSync('src-tauri/tauri.conf.json', 'utf8'));
  if (useExistingArtifacts) {
    writeFileSync(publicFile, config.plugins.updater.pubkey);
  } else {
    // CLI output can include the secret. Only the temporary file is used.
    execFileSync(process.execPath, [cli, 'signer', 'generate', '--ci', '--write-keys', key], { env, stdio: 'ignore' });
    const pubkey = readFileSync(publicFile, 'utf8').trim();
    writeFileSync(override, JSON.stringify({ plugins: { updater: { pubkey } } }));
    execFileSync(process.execPath, [
      cli, 'build', '--ci', '--target', target,
      '--config', 'src-tauri/tauri.release.conf.json', '--config', override, '--', '--locked',
    ], { env: { ...env, TAURI_SIGNING_PRIVATE_KEY: key }, stdio: 'inherit' });
  }
  const names = artifactNames(config.version);
  const bundle = resolve('src-tauri/target', target, 'release/bundle');
  const artifact = windows ? join(bundle, 'nsis', names.windows) : join(bundle, 'macos', names.mac);
  if (!statSync(artifact).size || !statSync(artifact + '.sig').size) throw new Error('Missing non-empty updater package and signature');
  const acceptanceEnv = { ...env, KAIROS_TEST_UPDATER_ARTIFACT: artifact, KAIROS_TEST_UPDATER_PUBLIC: publicFile };
  const rustTest = (name) => execFileSync('cargo', [
    'test', '--manifest-path', 'src-tauri/Cargo.toml', '--locked',
    'updates::native_tests::' + name, '--', '--exact', '--ignored',
  ], { env: acceptanceEnv, stdio: 'inherit' });
  rustTest('verifies_native_artifact_and_rejects_changed_bytes');
  if (windows) {
    copyFileSync(publicFile, resolve('src-tauri/target/kairos-test-updater.pub'));
  } else {
    rustTest('replaces_macos_app_and_preserves_disposable_database');
  }
} finally {
  rmSync(directory, { recursive: true, force: true });
}
