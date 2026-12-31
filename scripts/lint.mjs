import { globSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';

for (const file of globSync(['src/js/**/*.js', 'scripts/*.mjs', 'src/lib/**/*.mjs', 'astro.config.mjs'])) {
  execFileSync(process.execPath, ['--check', file]);
}

function keys(lang) {
  const data = JSON.parse(readFileSync('src/locales/' + lang + '.json', 'utf8'));
  return Object.entries(data).flatMap(([group, messages]) =>
    Object.keys(messages).map(key => group + '.' + key)).sort();
}
assert.deepEqual(keys('ar'), keys('en'));
