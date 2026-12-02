import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';

import { test, vi } from 'vite-plus/test';

import { withWindowsInstallState } from '../../../scripts/package/windows-install-state.mjs';

vi.mock('node:child_process', () => ({ spawnSync: vi.fn() }));

test('registry cleanup tolerates a key removed during deletion', async () => {
  const calls = [];
  const runner = (remains) => (command, args) => {
    calls.push({ command, args });
    if (command === 'reg') return { status: 1, stderr: 'deletion-failed' };
    assert.equal(command, 'powershell');
    const inspections = calls.filter((call) => call.command === 'powershell').length;
    return { status: inspections === 3 || (inspections === 4 && remains) ? 0 : 1, stderr: '' };
  };
  spawnSync.mockImplementation(runner(false));
  await withWindowsInstallState({ productName: 'Ossia', manufacturer: 'Ossia' }, async () => {});
  assert.equal(calls.filter((call) => call.command === 'powershell').length, 5);
  calls.length = 0;
  spawnSync.mockImplementation(runner(true));
  await assert.rejects(
    withWindowsInstallState({ productName: 'Ossia', manufacturer: 'Ossia' }, async () => {}),
    /cannot delete registry key.*deletion-failed/,
  );
});
