import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const revision = '13d9edd27b69310e108d6fbd49f90992f8a05390';
const sourceHash = '9b277f7cdec4277b48d319c32e10b5dc4303e9efce8c3b44f1db77f86a8131c7';
const templateHash = 'd00089d3b1a2c4a30d7b6e098079100cb8f25e980f84d4515aca4597b95e967d';
const toolchain = '1.100.0';
const rustRevision = '0ef1bc386059596dada8fb65b50425aab2ea637a';
const target = 'i686-pc-windows-msvc'; // A Unicode NSIS plugin is 32-bit even when the app is x64.
const expectedDll = '7ecaa3c5164ab555b996884f9f67c55d9d7db51ea4315fc0f0ae84efe28e3f9f';
const here = dirname(fileURLToPath(import.meta.url));
const output = resolve(here, '../../target/kairos-nsis');
const archive = join(here, 'upstream-13d9edd.tar.gz');
const lock = join(here, 'Cargo.lock');
const checkRebuild = process.argv.includes('--verify-rebuild') || process.env.KAIROS_NSIS_VERIFY_REBUILD === '1';
const sha256 = (data) => createHash('sha256').update(data).digest('hex');
const text = (file) => readFileSync(file, 'utf8').replaceAll('\r\n', '\n');

function run(command, args, options = {}) {
  const result = spawnSync(command, args, { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024, ...options });
  if (result.stderr) process.stderr.write(result.stderr);
  if (result.error || result.status !== 0) throw result.error ?? new Error(command + ' exited ' + result.status);
  return result.stdout;
}

function compile() {
  const build = mkdtempSync(join(output, 'compile-'));
  const source = join(build, 'upstream');
  const cargoTarget = join(build, 'target');
  mkdirSync(source);
  // Git Bash may put GNU tar first, where D: is parsed as a remote archive.
  const nativeTar = join(process.env.SystemRoot, 'System32', 'tar.exe');
  run(nativeTar, ['-xf', archive, '-C', source, '--strip-components=1']);
  writeFileSync(join(source, 'Cargo.lock'), text(lock));
  const cargoHome = resolve(process.env.CARGO_HOME ?? join(homedir(), '.cargo'));
  const flags = [
    // The no_std plugin links Win32 imports and compiler-builtins without host CRT objects.
    '-C', 'linker=rust-lld', '-C', 'link-arg=/Brepro', '-C', 'link-arg=/debug:none',
    '-C', 'link-arg=/nodefaultlib:msvcrt',
    '--remap-path-prefix', source + '=/upstream',
    '--remap-path-prefix', cargoTarget + '=/target',
    '--remap-path-prefix', cargoHome + '=/cargo',
  ];
  const env = {
    ...process.env,
    CARGO_TARGET_DIR: cargoTarget,
    CARGO_INCREMENTAL: '0',
    CARGO_ENCODED_RUSTFLAGS: flags.join('\x1f'),
  };
  const args = ['+' + toolchain, 'build', '--locked', '--release', '--package', 'nsis-tauri-utils',
    '--target', target, '--message-format=json-render-diagnostics'];
  const messages = run('cargo', args, { cwd: source, env }).trim().split(/\r?\n/).map(JSON.parse);
  const built = new Set(messages.filter((message) => message.reason === 'compiler-artifact')
    .map((message) => message.package_id));
  const metadata = JSON.parse(run('cargo', ['+' + toolchain, 'metadata', '--locked', '--format-version=1',
    '--filter-platform', target], { cwd: source, env }));
  const binary = join(cargoTarget, target, 'release', 'nsis_tauri_utils.dll');
  return { source, binary, built, metadata };
}

function noticeFiles(pkg, root) {
  const directory = dirname(pkg.manifest_path);
  const files = pkg.source
    ? readdirSync(directory).filter((file) => /^(license|copying|notice|copyright)([._-]|$)/i.test(file))
      .map((file) => join(directory, file))
    : ['LICENSE_MIT', 'LICENSE_APACHE-2.0'].map((file) => join(root, file));
  if (pkg.license_file) {
    const declared = resolve(directory, pkg.license_file);
    if (!files.includes(declared)) files.push(declared);
  }
  if (!files.length) throw new Error('No license text for ' + pkg.name + '@' + pkg.version);
  return files.sort();
}

function writeEvidence({ source, binary, metadata, built }, notices, sysroot) {
  // Upstream build.rs includes these workspace modules directly from source.
  const combined = new Set(['nsis-process', 'nsis-semvercompare', 'nsis-string']);
  const linked = new Set(['nsis-tauri-utils', 'nsis-plugin-api', 'semver', 'windows-sys', 'windows-link']);
  const packages = metadata.packages.filter((pkg) => built.has(pkg.id) || combined.has(pkg.name))
    .sort((a, b) => a.name.localeCompare(b.name, 'en'));
  if (packages.length !== built.size + combined.size || packages.some((pkg) => !pkg.license)) {
    throw new Error('Unexpected Cargo build graph or missing package license metadata');
  }
  const rootPkg = packages.find((pkg) => pkg.name === 'nsis-tauri-utils');
  const registryChecksums = new Map(text(lock).split('\n[[package]]\n').flatMap((entry) => {
    const name = entry.match(/^name = "([^"]+)"/m)?.[1];
    const version = entry.match(/^version = "([^"]+)"/m)?.[1];
    const checksum = entry.match(/^checksum = "([a-f0-9]{64})"/m)?.[1];
    return checksum ? [[name + '@' + version, checksum]] : [];
  }));
  const ref = (pkg) => 'pkg:cargo/' + pkg.name + '@' + pkg.version;
  const component = (pkg) => ({
    type: 'library', 'bom-ref': ref(pkg), name: pkg.name, version: pkg.version, purl: ref(pkg),
    licenses: [{ expression: pkg.license.replace(/\bor\b/gi, 'OR').replace(/\band\b/gi, 'AND') }],
    externalReferences: [pkg.source ? {
      type: 'distribution', url: 'https://static.crates.io/crates/' + pkg.name + '/' + pkg.name + '-' + pkg.version + '.crate',
      hashes: [{ alg: 'SHA-256', content: registryChecksums.get(pkg.name + '@' + pkg.version) }],
    } : { type: 'vcs', url: 'https://github.com/tauri-apps/nsis-tauri-utils/tree/' + revision }],
    properties: [{ name: 'kairos:build-role', value: combined.has(pkg.name) ? 'source combined by build.rs'
      : linked.has(pkg.name) ? 'native target dependency' : 'host-side build or proc-macro dependency' }],
  });
  const root = component(rootPkg);
  const binaryHash = sha256(readFileSync(binary));
  root.hashes = [{ alg: 'SHA-256', content: binaryHash }];
  const runtimeRef = 'rust-toolchain:' + rustRevision;
  const byId = new Map(packages.map((pkg) => [pkg.id, pkg]));
  const edges = metadata.resolve.nodes.filter((node) => byId.has(node.id)).map((node) => {
    const pkg = byId.get(node.id);
    const targets = node.deps.map((dep) => byId.get(dep.pkg)).filter(Boolean).map(ref);
    if (pkg === rootPkg) targets.push(...packages.filter((dep) => combined.has(dep.name)).map(ref), runtimeRef);
    return { ref: ref(pkg), dependsOn: [...new Set(targets)].sort() };
  }).sort((a, b) => a.ref.localeCompare(b.ref, 'en'));
  const sbom = {
    bomFormat: 'CycloneDX', specVersion: '1.6', version: 1,
    metadata: { component: root, properties: [
      { name: 'kairos:source-archive-sha256', value: sourceHash },
      { name: 'kairos:cargo-lock-sha256', value: sha256(text(lock)) },
      { name: 'kairos:rust-target', value: target },
    ] },
    components: [...packages.filter((pkg) => pkg !== rootPkg).map(component), {
      type: 'framework', 'bom-ref': runtimeRef, name: 'Rust core and compiler-builtins',
      version: toolchain, externalReferences: [{ type: 'vcs', url: 'https://github.com/rust-lang/rust/tree/' + rustRevision }],
    }],
    dependencies: [...edges, { ref: runtimeRef, dependsOn: [] }],
  };
  const blocks = new Map();
  function addNotice(file) {
    const notice = text(file).trimEnd();
    const hash = sha256(notice);
    if (!blocks.has(hash)) blocks.set(hash, { id: blocks.size + 1, notice });
    return basename(file) + ' [' + blocks.get(hash).id + ']';
  }
  const index = packages.map((pkg) => pkg.name + ' ' + pkg.version + ' (' + component(pkg).properties[0].value +
    '), ' + pkg.license + '\n  ' + noticeFiles(pkg, source).map(addNotice).join(', '));
  const rustNotices = join(sysroot, 'share/doc/rust/licenses');
  if (!existsSync(rustNotices)) throw new Error('Run rustup component add --toolchain ' + toolchain + ' rust-docs');
  const rustFiles = readdirSync(rustNotices).filter((name) => /(?:MIT|Apache|LLVM|Unicode)/i.test(name)).sort();
  if (rustFiles.length < 2) throw new Error('Rust toolchain license texts are missing');
  const toolchainNotices = [join(rustNotices, '..', 'COPYRIGHT-library.html'),
    ...rustFiles.map((file) => join(rustNotices, file))];
  for (const file of toolchainNotices) index.push('Rust ' + toolchain + ' toolchain: ' + addNotice(file));
  const sections = [...blocks.values()].map(({ id, notice }) => '[' + id + ']\n' + notice).join('\n\n');
  writeFileSync(join(notices, 'licenses.txt'), index.join('\n\n') + '\n\n' + sections + '\n');
  writeFileSync(join(notices, 'sbom.cdx.json'), JSON.stringify(sbom, null, 2) + '\n');
  writeFileSync(join(notices, 'Cargo.lock'), text(lock));
  writeFileSync(join(notices, 'build.json'), JSON.stringify({
    plugin: rootPkg.name, version: rootPkg.version, sourceRevision: revision, sourceSha256: sourceHash,
    cargoLockSha256: sha256(text(lock)), dllSha256: binaryHash, tauriVersion: '2.12.6',
    templateSha256: templateHash, rustc: toolchain, rustcCommit: rustRevision, target,
    build: 'cargo +1.100.0 build --locked --release --package nsis-tauri-utils --target i686-pc-windows-msvc',
    linker: 'Rust toolchain rust-lld /Brepro /debug:none /nodefaultlib:msvcrt with remapped source, registry and target paths',
  }, null, 2) + '\n');
  return binaryHash;
}

if (process.platform !== 'win32' || process.arch !== 'x64') throw new Error('Build the NSIS installer on Windows x64');
if (sha256(readFileSync(archive)) !== sourceHash) throw new Error('Unexpected upstream plugin source archive');
const template = text(join(here, 'tauri-2.12.6-installer.nsi'));
const stockPath = '!addplugindir "$' + '{ADDITIONALPLUGINSPATH}"';
if (sha256(template) !== templateHash || template.split(stockPath).length !== 2 || output.includes('$')) {
  throw new Error('Unexpected Tauri template or incompatible NSIS plugin output path');
}
const cliVersion = JSON.parse(text(resolve(here, '../../../node_modules/@tauri-apps/cli/package.json'))).version;
if (cliVersion !== '2.12.6') throw new Error('Review the NSIS template and plugin integration when updating Tauri CLI');
const rustVersion = run('rustc', ['+' + toolchain, '-vV']);
if (!rustVersion.includes('commit-hash: ' + rustRevision) || !rustVersion.includes('host: x86_64-pc-windows-msvc')) {
  throw new Error('Unexpected Rust toolchain');
}
const targetLib = run('rustc', ['+' + toolchain, '--print', 'target-libdir', '--target', target]).trim();
if (!existsSync(targetLib)) throw new Error('Run rustup target add --toolchain ' + toolchain + ' ' + target);
const sysroot = run('rustc', ['+' + toolchain, '--print', 'sysroot']).trim();
const plugins = join(output, 'plugins');
const notices = join(output, 'notices');
const noticeNames = ['Cargo.lock', 'build.json', 'licenses.txt', 'sbom.cdx.json'];
mkdirSync(plugins, { recursive: true });
mkdirSync(notices, { recursive: true });
const build = compile();
const builtHash = sha256(readFileSync(build.binary));
if (builtHash !== expectedDll) throw new Error('Audited DLL SHA-256 mismatch: expected ' + expectedDll + ', built ' + builtHash);
if (checkRebuild && sha256(readFileSync(compile().binary)) !== builtHash) {
  throw new Error('Clean NSIS plugin rebuild differs from the first build');
}
const hash = writeEvidence(build, notices, sysroot);
copyFileSync(build.binary, join(plugins, 'nsis_tauri_utils.dll'));
const destination = 'licenses\\nsis-plugin';
const install = ['  CreateDirectory "$INSTDIR\\' + destination + '"',
  ...noticeNames.map((name) => '  File "/oname=' + destination + '\\' + name + '" "' + join(notices, name) + '"')];
const uninstall = [...noticeNames.map((name) => '  Delete "$INSTDIR\\' + destination + '\\' + name + '"'),
  '  RMDir "$INSTDIR\\' + destination + '"'];
// Close a running app before the pre-install snapshot. An interactive version
// change can also remove the old binaries on the maintenance page.
const appCheck = '  !insertmacro CheckIfAppIsRunning "$INSTDIR\\${MAINBINARYNAME}.exe" "${PRODUCTNAME}"';
const hook = ['  !ifmacrodef NSIS_HOOK_PREINSTALL', '    !insertmacro NSIS_HOOK_PREINSTALL', '  !endif'].join('\n');
const installSequence = hook + '\n\n' + appCheck;
const uninstallEntry = '  reinst_uninstall:\n';
if (template.split(installSequence).length !== 2 || template.split(uninstallEntry).length !== 2) {
  throw new Error('Review the pre-install backup points in the pinned NSIS template');
}
const beforeOldRemoval = [
  '    !ifmacrodef NSIS_HOOK_PREINSTALL',
  '      ${If} $R0 != 0',
  '      ${OrIf} $WixMode = 1',
  '        !insertmacro NSIS_HOOK_PREINSTALL',
  '      ${EndIf}',
  '    !endif',
].join('\n');
writeFileSync(join(output, 'installer.nsi'), template
  .replace(installSequence, appCheck + '\n\n' + hook)
  .replace(uninstallEntry, uninstallEntry + beforeOldRemoval + '\n')
  .replace('\nSection Install\n', [
    '', '!ifmacrodef KAIROS_DEFINE_BACKUP_FUNCTION', '  !insertmacro KAIROS_DEFINE_BACKUP_FUNCTION',
    '!endif', '', 'Section Install', '',
  ].join('\n'))
  .replace(stockPath, '!addplugindir /x86-unicode "' + plugins + '"')
  .replace('  ; Copy resources\n', '  ; Copy audited NSIS plugin evidence\n' + install.join('\n') + '\n  ; Copy resources\n')
  .replace('  ; Delete resources\n', '  ; Delete audited NSIS plugin evidence\n' + uninstall.join('\n') + '\n  ; Delete resources\n'));
process.stdout.write('Audited NSIS DLL SHA-256: ' + hash + (checkRebuild ? ' (clean rebuild matched)' : '') + '\n');
