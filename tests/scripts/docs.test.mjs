import { test } from 'vite-plus/test';

import { verifyOfflinePack } from './helpers/docs-fixture.mjs';

test(
  'offline pack preserves code and indexes sections without navigation',
  verifyOfflinePack,
  30_000,
);
