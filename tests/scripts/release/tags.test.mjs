import assert from 'node:assert/strict';

import { test } from 'vite-plus/test';

import { highestTag } from '../../../scripts/release/tags.mjs';

test('the highest release tag uses the same ordering as version checks', () => {
  assert.equal(highestTag(['v0.1.0', 'v0.2.0-beta.1', 'v0.1.9']), 'v0.2.0-beta.1');
  assert.equal(highestTag(['not-a-release']), null);
});
