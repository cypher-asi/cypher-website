#!/usr/bin/env node
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readdir, readFile, lstat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const manifest = JSON.parse(await readFile(path.join(root, 'drop-media/next-18-manifest.json'), 'utf8'));
const requiredNames = [
  'catalog.png', 'thumbnail.webp', 'wide.mp4', 'tall.mp4',
  'wide.webm', 'tall.webm', 'wide.webp', 'tall.webp',
  ...Array.from({ length: 72 }, (_, i) => `spin/${String(i).padStart(4, '0')}.webp`),
].sort();

async function listFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    assert(!entry.isSymbolicLink(), `Unexpected symlink: ${entry.name}`);
    if (entry.isDirectory()) {
      for (const nested of await listFiles(path.join(directory, entry.name))) files.push(`${entry.name}/${nested}`);
    } else {
      files.push(entry.name);
    }
  }
  return files.sort();
}

async function verifyFile(file) {
  const absolute = path.resolve(root, file.path);
  assert(absolute.startsWith(root), `Path outside checkout: ${file.path}`);
  const info = await lstat(absolute);
  assert(info.isFile() && !info.isSymbolicLink(), `Expected regular file: ${file.path}`);
  assert.equal(info.size, file.bytes, `Wrong byte count: ${file.path}`);
  const digest = createHash('sha256').update(await readFile(absolute)).digest('hex');
  assert.equal(digest, file.sha256, `Checksum mismatch: ${file.path}`);
}

assert.equal(manifest.schemaVersion, 2);
assert.deepEqual(manifest.drops.map(d => d.drop), Array.from({ length: 18 }, (_, i) => String(i + 6).padStart(3, '0')));
let count = 0;
let bytes = 0;
let wordmarks = 0;
const shippedBrands = new Set(['FANG', 'ROAM', 'WOKELEY']);
for (const drop of manifest.drops) {
  const prefix = `public/drops/${drop.drop}-${drop.slug}/`;
  assert.equal(drop.mediaDirectory, prefix.slice(0, -1));
  assert.equal(drop.cdnPrefix, `clothing/${drop.slug}/`);
  assert.equal(drop.files.length, 80, `Incomplete inventory: ${drop.drop}`);
  assert.deepEqual(drop.files.map(f => f.path.slice(prefix.length)).sort(), requiredNames);
  const expected = [...requiredNames, 'spin/manifest.json'];
  assert.equal(Boolean(drop.wordmark), !shippedBrands.has(drop.brand), `Wrong wordmark coverage: ${drop.brand}`);
  if (drop.wordmark) {
    const name = `${drop.brand.toLowerCase().replaceAll(' ', '-')}.svg`;
    assert.equal(drop.wordmark.path, prefix + name);
    assert.equal(drop.wordmark.cdnKey, drop.cdnPrefix + name);
    expected.push(name);
    await verifyFile(drop.wordmark);
    const svg = await readFile(path.join(root, drop.wordmark.path), 'utf8');
    assert(svg.includes('<svg') && svg.includes('<path') && svg.includes('viewBox='), `Invalid wordmark: ${name}`);
    assert(!/<(?:text|image|script)\b|\bhref\s*=|@font-face|<foreignObject\b/i.test(svg), `Wordmark is not self-contained: ${name}`);
    wordmarks++;
  }
  assert.deepEqual(await listFiles(path.join(root, prefix)), expected.sort(), `Unexpected/missing files: ${drop.drop}`);
  assert.equal(drop.spinnerManifest.path, prefix + 'spin/manifest.json');
  await verifyFile(drop.spinnerManifest);
  const spin = JSON.parse(await readFile(path.join(root, drop.spinnerManifest.path), 'utf8'));
  assert.equal(spin.frameCount, 72);
  assert.equal(spin.initialFrame, 14);
  assert.equal(spin.assetId, drop.assetId);
  for (const file of drop.files) {
    assert(file.path.startsWith(prefix), `Unexpected path: ${file.path}`);
    assert.equal(file.cdnKey, drop.cdnPrefix + file.path.slice(prefix.length));
    await verifyFile(file);
    count++;
    bytes += file.bytes;
  }
  console.log(`Drop ${drop.drop} ${drop.brand} ${drop.name}: complete media and spinner settings; ${drop.wordmark ? 'wordmark included' : 'shipped brand mark reused'}`);
}
assert.equal(count, 1440);
assert.equal(count, manifest.totals.mediaFiles);
assert.equal(bytes, manifest.totals.mediaBytes);
assert.equal(wordmarks, manifest.totals.wordmarkFiles);
assert.equal(wordmarks, 10);
assert.equal(manifest.totals.spinnerManifests, 18);
console.log(`Verified ${count} product media files, 18 spinner manifests and ${wordmarks} wordmarks; ${(bytes / 1024 / 1024).toFixed(1)} MiB of product media.`);
