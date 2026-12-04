import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { test } from 'vite-plus/test';

const read = (name) =>
  JSON.parse(readFileSync(new URL(`../../fixtures/playback/${name}`, import.meta.url), 'utf8'));

test('each playback fixture has documented, valid browser regression ranges', () => {
  const cases = read('cases.json');
  const ranges = read('audition-ranges.json');
  const ids = ranges.map(({ id }) => id);
  assert.equal(new Set(ids).size, ids.length);
  const compare = (a, b) => a.localeCompare(b);
  assert.deepEqual([...ids].sort(compare), cases.map(({ id }) => id).sort(compare));
  for (const entry of ranges) {
    assert.ok(entry.reason.trim(), entry.id);
    assert.ok(entry.ranges.length, entry.id);
    for (const [start, end] of entry.ranges) {
      assert.ok(Number.isFinite(start) && Number.isFinite(end) && start <= end, entry.id);
    }
  }
});
