import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const run = promisify(execFile);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function listJs(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return listJs(full);
    return entry.name.endsWith('.js') ? [full] : [];
  });
}

// Command yang gagal di-parse hanya dilewati loader dengan log error, sehingga bot tetap
// menyala tanpa command itu. Test ini memastikan setiap file di src/ dan scripts/ valid.
test('semua file JavaScript lolos pemeriksaan sintaks', async () => {
  const files = [...listJs(path.join(root, 'src')), ...listJs(path.join(root, 'scripts'))];
  const failures = [];
  const queue = [...files];
  const worker = async () => {
    while (queue.length) {
      const file = queue.shift();
      try {
        await run(process.execPath, ['--check', file]);
      } catch (error) {
        failures.push(`${path.relative(root, file)}: ${String(error.stderr).split('\n').find((l) => l.includes('Error')) ?? error.message}`);
      }
    }
  };
  await Promise.all(Array.from({ length: 8 }, worker));
  assert.deepEqual(failures, []);
});
