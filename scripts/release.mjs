import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const repository = 'YidanPan/Kairos';
const downloadUrl = (tag, name) => 'https://github.com/' + repository + '/releases/download/' + tag + '/' + name;
const stableTag = /^v(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$/u;
const read = (path) => readFileSync(path, 'utf8');
const hash = (path) => createHash('sha256').update(readFileSync(path)).digest('hex');

export function releaseVersion(tag, versions) {
  if (!stableTag.test(tag)) throw new Error('Expected a stable vMAJOR.MINOR.PATCH tag');
  const version = tag.slice(1);
  for (const [source, value] of Object.entries(versions)) {
    if (value !== version) throw new Error(`${source} version ${value} does not match ${tag}`);
  }
  return version;
}

export function artifactNames(version) {
  const windows = `Kairos_${version}_x64-setup.exe`;
  const mac = 'Kairos.app.tar.gz';
  return {
    windows, mac, dmg: `Kairos_${version}_aarch64.dmg`,
    windowsFiles: [windows, windows + '.sig'],
    macFiles: [mac, mac + '.sig', `Kairos_${version}_aarch64.dmg`],
  };
}

export function releaseNotes(changelog, version) {
  const start = `## [${version}]`;
  const lines = changelog.split(/\r?\n/u);
  const from = lines.findIndex((line) => line === start || line.startsWith(start + ' - '));
  if (from === -1) throw new Error(`CHANGELOG.md needs a version section for ${version}`);
  const to = lines.findIndex((line, index) => index > from && line.startsWith('## '));
  const notes = lines.slice(from + 1, to === -1 ? undefined : to).join('\n').trim();
  if (!notes) throw new Error(`CHANGELOG.md has no release notes for ${version}`);
  return notes;
}

function distributionNotes(version) {
  return [
    '## Platform distribution / 平台分发',
    '',
    '- Windows x64 NSIS has no Authenticode publisher signature. Windows SmartScreen can show a reputation warning.',
    '- The Apple Silicon App uses ad-hoc signing. It has no Developer ID signature or Apple notarization. Gatekeeper can prompt or block it.',
    '- In-app updates retain Tauri Ed25519 signature and version checks.',
    '',
    '- Windows 安装包无 Authenticode 发布者签名，可能触发 SmartScreen 提示。',
    '- macOS App 使用 Ad-hoc 签名，无 Developer ID 签名及 Apple 公证，Gatekeeper 可能提示或阻止启动。',
    '- 应用内更新继续验证 Tauri Ed25519 签名及版本。',
    '',
    `[Installation and checksum verification / 安装及校验指南](https://github.com/${repository}/blob/v${version}/docs/auto-updater/INSTALLATION.md)`,
  ].join('\n');
}

function decodeMinisign(text, kind) {
  const value = text.trim();
  const decoded = Buffer.from(value, 'base64');
  if (decoded.toString('base64') !== value || !decoded.toString('utf8').startsWith('untrusted comment: ')) {
    throw new Error(`Invalid Tauri ${kind} encoding`);
  }
  return decoded;
}

export function latestManifest({ version, notes, date, signatures }) {
  releaseVersion(`v${version}`, {});
  const { windows, mac } = artifactNames(version);
  const asset = (name) => {
    const signature = signatures[name]?.trim();
    if (!signature) throw new Error(`Missing signature for ${name}`);
    decodeMinisign(signature, 'signature');
    return { signature, url: downloadUrl('v' + version, name) };
  };
  return {
    version, notes, pub_date: new Date(date).toISOString(),
    platforms: { 'windows-x86_64': asset(windows), 'darwin-aarch64': asset(mac) },
  };
}

function versions() {
  const manifest = JSON.parse(read(join(root, 'package.json')));
  const lock = JSON.parse(read(join(root, 'package-lock.json')));
  const config = JSON.parse(read(join(root, 'src-tauri/tauri.conf.json')));
  const cargo = read(join(root, 'src-tauri/Cargo.toml')).split(/^\[/mu)[1];
  const cargoLock = read(join(root, 'src-tauri/Cargo.lock')).split(/^\[\[package\]\]\s*$/mu);
  const kairosEntries = cargoLock.filter((section) => /^name = "kairos"\s*$/mu.test(section));
  if (kairosEntries.length !== 1) throw new Error('Cargo.lock must contain exactly one kairos package');
  return {
    'package.json': manifest.version,
    'package-lock.json': lock.version,
    'package-lock.json root': lock.packages[''].version,
    'Cargo.toml': cargo.match(/^version = "([^"]+)"\s*$/mu)?.[1],
    'Cargo.lock': kairosEntries[0].match(/^version = "([^"]+)"\s*$/mu)?.[1],
    'tauri.conf.json': config.version,
  };
}

function collect(tag, target, output) {
  const version = releaseVersion(tag, versions());
  const names = artifactNames(version);
  const bundle = join(root, 'src-tauri', 'target', target, 'release', 'bundle');
  const files = target === 'x86_64-pc-windows-msvc'
    ? names.windowsFiles.map((name) => ['nsis', name])
    : target === 'aarch64-apple-darwin'
      ? [['macos', names.mac], ['macos', names.mac + '.sig'], ['dmg', names.dmg]]
      : [];
  if (!files.length) throw new Error(`Unsupported target ${target}`);
  mkdirSync(output);
  for (const [directory, name] of files) {
    const input = join(bundle, directory, name);
    if (!statSync(input).size) throw new Error(`Empty release artifact ${name}`);
    copyFileSync(input, join(output, name));
  }
}

function assemble(tag, artifacts, output, date) {
  const version = releaseVersion(tag, versions());
  const names = artifactNames(version);
  const expected = [...names.windowsFiles, ...names.macFiles].sort();
  if (JSON.stringify(readdirSync(artifacts).sort()) !== JSON.stringify(expected)) {
    throw new Error('Candidate artifact list is incomplete or contains an unexpected file');
  }
  const publicKey = JSON.parse(read(join(root, 'src-tauri/tauri.conf.json'))).plugins.updater.pubkey;
  const signatures = {};
  const verify = mkdtempSync(join(tmpdir(), 'kairos-release-'));
  try {
    const publicFile = join(verify, 'updater.pub');
    writeFileSync(publicFile, decodeMinisign(publicKey, 'public key'));
    for (const name of [names.windows, names.mac]) {
      signatures[name] = read(join(artifacts, name + '.sig')).trim();
      const signatureFile = join(verify, name + '.minisig');
      const signed = decodeMinisign(signatures[name], 'signature');
      writeFileSync(signatureFile, signed);
      execFileSync('minisign', ['-V', '-p', publicFile, '-x', signatureFile, '-m', join(artifacts, name)], { stdio: 'inherit' });
      const trusted = signed.toString('utf8').split(/\r?\n/u)[2];
      if (!trusted?.startsWith('trusted comment: ') ||
          !trusted.slice('trusted comment: '.length).split('\t').includes('version:' + version)) {
        throw new Error(`The verified signature for ${name} does not bind version ${version}`);
      }
    }
  } finally {
    rmSync(verify, { recursive: true, force: true });
  }
  const notes = releaseNotes(read(join(root, 'CHANGELOG.md')), version);
  const manifest = latestManifest({ version, notes, date, signatures });
  mkdirSync(output);
  for (const name of expected) copyFileSync(join(artifacts, name), join(output, name));
  writeFileSync(join(output, 'latest.json'), JSON.stringify(manifest, null, 2) + '\n');
  const checkFiles = [...expected, 'latest.json'].sort();
  const checksums = checkFiles.map((name) => `${hash(join(output, name))}  ${name}`).join('\n') + '\n';
  writeFileSync(join(output, 'SHA256SUMS.txt'), checksums);
  writeFileSync(join(output, 'release-notes.md'), notes + '\n\n' + distributionNotes(version) + '\n');
  process.stdout.write(checksums);
}

function gh(args) {
  return execFileSync('gh', args, { encoding: 'utf8', maxBuffer: 12 * 1024 * 1024 });
}

function ensureUnused(tag) {
  releaseVersion(tag, versions());
  const pages = JSON.parse(gh(['api', '--paginate', '--slurp', `repos/${repository}/releases?per_page=100`]));
  if (pages.flat().some((release) => release.tag_name === tag)) throw new Error(`A release already exists for ${tag}`);
}

export function verifyDraft(tag, output, files, draft) {
  if (!draft?.draft || draft.tag_name !== tag || draft.prerelease || draft.assets?.length !== files.length) {
    throw new Error('Unexpected draft release assets or state');
  }
  for (const file of files) {
    const asset = draft.assets.find((item) => item.name === file);
    const local = join(output, file);
    if (asset?.state !== 'uploaded' || asset.size !== statSync(local).size) {
      throw new Error('Draft upload is missing or incorrect for ' + file);
    }
    if (asset.digest !== 'sha256:' + hash(local)) throw new Error('GitHub asset digest does not match ' + file);
  }

  // GitHub can return an untagged URL for draft assets. The updater uses the
  // final tagged URLs, which become public only after the draft is published.
  const manifest = JSON.parse(read(join(output, 'latest.json')));
  const version = tag.slice(1);
  const names = artifactNames(version);
  const platforms = { 'windows-x86_64': names.windows, 'darwin-aarch64': names.mac };
  if (manifest.version !== version || Object.keys(manifest.platforms ?? {}).length !== Object.keys(platforms).length) {
    throw new Error('Unexpected updater manifest version or platforms');
  }
  for (const [platform, file] of Object.entries(platforms)) {
    const expectedUrl = downloadUrl(tag, file);
    const entry = manifest.platforms[platform];
    if (entry?.url !== expectedUrl || entry.signature !== read(join(output, file + '.sig')).trim()) {
      throw new Error('Updater entry does not match the tagged asset for ' + platform);
    }
  }
}

function publishDraft(tag, output) {
  ensureUnused(tag);
  const version = tag.slice(1);
  const names = artifactNames(version);
  const files = [...names.windowsFiles, ...names.macFiles, 'latest.json', 'SHA256SUMS.txt'];
  execFileSync('gh', [
    'release', 'create', tag, '--repo', repository, '--verify-tag', '--draft', '--title', `Kairos ${version}`,
    '--notes-file', join(output, 'release-notes.md'), ...files.map((file) => join(output, file)),
  ], { stdio: 'inherit' });
  const pages = JSON.parse(gh(['api', '--paginate', '--slurp', `repos/${repository}/releases?per_page=100`]));
  const draft = pages.flat().find((release) => release.tag_name === tag);
  verifyDraft(tag, output, files, draft);
  process.stdout.write('Verified draft release and uploaded asset digests\n');
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [command, tag, first, second, third] = process.argv.slice(2);
  switch (command) {
    case 'preflight':
      ensureUnused(tag);
      releaseNotes(read(join(root, 'CHANGELOG.md')), tag.slice(1));
      break;
    case 'collect': collect(tag, first, resolve(second)); break;
    case 'assemble': assemble(tag, resolve(first), resolve(second), third); break;
    case 'publish-draft': publishDraft(tag, resolve(first)); break;
    default: throw new Error('Expected preflight, collect, assemble or publish-draft');
  }
}
