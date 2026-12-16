// Isolate held media from the public tree in normal checkouts and CI builds.
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { spawn } from 'node:child_process';

const root = fileURLToPath(new URL('../../', import.meta.url));
const target = resolve(root, 'public/wokeley-review');
const marker = resolve(target, '.gitignore');
const contents = '# Local WOKELEY review assets only\n*\n';
if (existsSync(target)) {
  if (!existsSync(marker) || readFileSync(marker, 'utf8') !== contents) {
    throw new Error('public/wokeley-review already exists. Use a fresh development checkout.');
  }
} else {
  mkdirSync(target, { recursive: true });
  writeFileSync(marker, contents, { flag: 'wx' });
}
cpSync(new URL('./media/', import.meta.url), target, { recursive: true });
const child = spawn(process.execPath, [
  resolve(root, 'node_modules/next/dist/bin/next'), 'dev', '-H', '127.0.0.1', '-p', '3416',
], {
  cwd: root, stdio: 'inherit',
  env: { ...process.env, NEXT_PUBLIC_WOKELEY_PREVIEW: '1' },
});
child.on('exit', code => { process.exitCode = code ?? 1; });
