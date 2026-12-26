// Fails the build when the shipped bundle exceeds the budget agreed in docs/ARCHITECTURE.md.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const MAX_JS_GZIP = 300 * 1024;
const MAX_TOTAL = 15 * 1024 * 1024;

const files = readdirSync('dist', { recursive: true })
  .map((f) => join('dist', f))
  .filter((f) => statSync(f).isFile());
const js = files
  .filter((f) => f.endsWith('.js') && f.includes('assets'))
  .reduce((n, f) => n + gzipSync(readFileSync(f)).length, 0);
const total = files.reduce((n, f) => n + statSync(f).size, 0);

console.log(`budget: JS ${(js / 1024).toFixed(1)}/${MAX_JS_GZIP / 1024} KB gzip, total ${(total / 1048576).toFixed(2)}/15 MB`);
if (js > MAX_JS_GZIP || total > MAX_TOTAL) {
  console.error('budget exceeded');
  process.exit(1);
}
