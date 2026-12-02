import { test } from 'vite-plus/test';

import { verifyOfflinePack } from '../../helpers/docs-fixture.mjs';

test.skipIf(process.platform !== 'win32')(
  'offline pack extracts the archive with Windows tar',
  verifyOfflinePack,
  30_000,
);
