import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';

import { test } from 'vite-plus/test';

import { withWindowsInstallState } from '../../../../scripts/package/windows-install-state.mjs';

function registry(args) {
  const result = spawnSync('reg', args, {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
  });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(result.stderr.trim());
  return result.stdout;
}

test(
  'windows smoke state restores installer registry keys',
  { skip: process.platform !== 'win32', timeout: 60_000 },
  async () => {
    const suffix = `${process.pid}-${Date.now()}`;
    const manufacturer = `OssiaStateTest-${suffix}`;
    const productName = `OssiaStateTest-${suffix}`;
    const software = `HKCU\\Software\\${manufacturer}`;
    const uninstall = `HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\${productName}`;
    try {
      registry(['add', software, '/ve', '/d', 'before', '/f']);
      registry(['add', uninstall, '/v', 'DisplayVersion', '/d', '1.2.3', '/f']);

      await withWindowsInstallState({ productName, manufacturer }, async () => {
        registry(['add', software, '/ve', '/d', 'during', '/f']);
        registry(['add', uninstall, '/v', 'DisplayVersion', '/d', '9.9.9', '/f']);
        registry(['add', uninstall, '/v', 'Extra', '/d', 'temporary', '/f']);
      });

      assert.match(registry(['query', software, '/ve']), /before/);
      assert.match(registry(['query', uninstall, '/v', 'DisplayVersion']), /1\.2\.3/);
      assert.throws(() => registry(['query', uninstall, '/v', 'Extra']));
    } finally {
      spawnSync('reg', ['delete', software, '/f'], { stdio: 'ignore', windowsHide: true });
      spawnSync('reg', ['delete', uninstall, '/f'], { stdio: 'ignore', windowsHide: true });
    }
  },
);

test(
  'windows smoke state removes installer registry keys it created',
  { skip: process.platform !== 'win32', timeout: 60_000 },
  async () => {
    const suffix = `${process.pid}-${Date.now()}`;
    const manufacturer = `OssiaStateMissing-${suffix}`;
    const productName = `OssiaStateMissing-${suffix}`;
    const software = `HKCU\\Software\\${manufacturer}`;
    const uninstall = `HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\${productName}`;

    await withWindowsInstallState({ productName, manufacturer }, async () => {
      registry(['add', software, '/ve', '/d', 'temporary', '/f']);
      registry(['add', uninstall, '/v', 'DisplayVersion', '/d', '9.9.9', '/f']);
    });

    assert.throws(() => registry(['query', software]));
    assert.throws(() => registry(['query', uninstall]));
  },
);
