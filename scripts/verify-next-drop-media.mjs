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

assert.equal(manifest.schemaVersion, 1);
assert.deepEqual(manifest.drops.map(d => d.drop), Array.from({ length: 18 }, (_, i) => String(i + 6).padStart(3, '0')));
let count = 0;
let bytes = 0;
for (const drop of manifest.drops) {
  const prefix = `drop-media/clothing/${drop.slug}/`;
  assert.equal(drop.cdnPrefix, `clothing/${drop.slug}/`);
  assert.equal(drop.files.length, 80, `Incomplete inventory: ${drop.drop}`);
  assert.deepEqual(drop.files.map(f => f.path.slice(prefix.length)).sort(), requiredNames);
  assert.deepEqual(await listFiles(path.join(root, prefix)), requiredNames, `Unexpected/missing files: ${drop.drop}`);
  for (const file of drop.files) {
    assert(file.path.startsWith(prefix), `Unexpected path: ${file.path}`);
    assert.equal(file.cdnKey, file.path.slice('drop-media/'.length));
    await verifyFile(file);
    count++;
    bytes += file.bytes;
  }
  console.log(`Drop ${drop.drop} ${drop.brand} ${drop.name}: 80 files OK (72 spinner frames)`);
}
assert.equal(count, 1440);
assert.equal(count, manifest.totals.mediaFiles);
assert.equal(bytes, manifest.totals.mediaBytes);
for (const file of manifest.sharedFiles) await verifyFile(file);
console.log(`Verified ${count} product media files and ${manifest.sharedFiles.length} shared brand file(s), ${(bytes / 1024 / 1024).toFixed(1)} MiB of product media.`);
