import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

import { candidateRoots } from '../engine/engine.mjs';
import { auditCrop } from './crop-audit.mjs';
import { root } from './render-fixture.mjs';

const fixtures = path.join(root, 'tests/fixtures/crop');

/** Render and check the selected real-score crop regression cases. */
export function runCropCases(ids = [], renderFixture) {
  const cases = JSON.parse(readFileSync(path.join(fixtures, 'cases.json'), 'utf8'));
  if (ids.some((id) => !cases.some((entry) => entry.id === id)))
    throw new Error('select known crop fixture IDs');
  const selected = cases.filter((entry) => !ids.length || ids.includes(entry.id));
  let render = renderFixture;
  const directory = mkdtempSync(path.join(os.tmpdir(), 'ossia-crop-verify-'));
  try {
    if (!render) {
      execFileSync('cargo', ['build', '--quiet', '-p', 'ossia-library', '--bin', 'crop-fixture'], {
        cwd: root,
        stdio: 'inherit',
      });
      const exe = path.join(
        path.resolve(root, process.env.CARGO_TARGET_DIR ?? 'target'),
        'debug',
        process.platform === 'win32' ? 'crop-fixture.exe' : 'crop-fixture',
      );
      const engine = process.env.OSSIA_TEST_LILYPOND_ROOT ?? candidateRoots(root).roots[0].dir;
      render = (entry) =>
        JSON.parse(
          execFileSync(
            exe,
            [
              engine,
              path.resolve(fixtures, entry.source),
              path.join(directory, entry.id),
              String(entry.start),
              String(entry.end),
              String(entry.width),
              entry.notation ?? 'staff',
            ],
            { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 },
          ),
        );
    }
    let failed = false;
    for (const entry of selected) {
      try {
        const report = auditCrop(entry, render(entry));
        console.log(JSON.stringify({ id: entry.id, ...report }));
        if (report.issues.length) failed = true;
      } catch (error) {
        console.error(
          JSON.stringify({ id: entry.id, error: error.stderr?.toString().trim() || String(error) }),
        );
        failed = true;
      }
    }
    return Number(failed);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  process.exitCode = runCropCases(process.argv.slice(2));
