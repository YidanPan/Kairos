import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { brotliDecompressSync } from 'node:zlib';

const [target, executable, licenseDir] = process.argv.slice(2);
assert.ok(target && executable && licenseDir, 'Provide a Rust target, packaged executable and license directory');
const license = 'Kairos-Greeting-SC-OFL.txt';
assert.deepEqual(readFileSync(join(licenseDir, license)), readFileSync(join('src-tauri/release-notices', license)));

const font = readFileSync('src/assets/kairos-greeting-sc.woff2');
const files = readdirSync('dist/assets');
const outputs = files.filter(name => /^kairos-greeting-sc-.*\.woff2$/.test(name));
assert.equal(outputs.length, 1, 'Expected one standalone greeting WOFF2 in the production build');
const [asset] = outputs;
assert.deepEqual(readFileSync(join('dist/assets', asset)), font);
assert.ok(files.filter(name => name.endsWith('.css')).some(name => readFileSync(join('dist/assets', name), 'utf8').includes(asset)));

const binary = readFileSync(executable);
assert.ok(binary.includes(Buffer.from('/assets/' + asset)), 'The packaged app is missing the font asset path');
const cache = readdirSync(join('src-tauri/target', target, 'release/build'), { recursive: true })
  .filter(path => basename(path).endsWith('.woff2') && path.split(/[\\/]/).includes('tauri-codegen-assets'));
const embedded = cache.some(path => {
  const candidate = readFileSync(join('src-tauri/target', target, 'release/build', path));
  if (candidate.equals(font)) return binary.includes(candidate);
  try {
    return brotliDecompressSync(candidate).equals(font) && binary.includes(candidate);
  } catch {
    return false;
  }
});
assert.ok(embedded, 'The packaged executable is missing the exact embedded greeting font bytes');
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
console.log('Verified packaged greeting font SHA-256: ' + sha256(font));
console.log('Verified packaged OFL notice SHA-256: ' + sha256(readFileSync(join(licenseDir, license))));

