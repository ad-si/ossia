import assert from 'node:assert/strict';

import { test } from 'vite-plus/test';

import { auditCrop } from '../../../scripts/verify/crop-audit.mjs';

const box = (x0, y0, x1, y1) => ({ x0, y0, x1, y1 });
const object = (kind, bbox) => ({ kind, bbox, hitOnly: false });
function sample() {
  const png = Buffer.alloc(24);
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]).copy(png);
  png.writeUInt32BE(1500, 16);
  png.writeUInt32BE(500, 20);
  const images = {
    png,
    svg: '<svg viewBox="0 0 100 40"><defs><clipPath id="test"><rect x="10" y="20" width="20" height="20"/></clipPath></defs><g clip-path="url(#test)"></g></svg>',
  };
  const output = { page: 1, path: 'png', bounds: box(10, 20, 30, 40) };
  return {
    entry: { start: 2, end: 2, width: 1500, expect: { pages: 1 } },
    bundle: {
      png: { files: [output] },
      svg: { files: [{ ...output, path: 'svg' }] },
      layout: {
        pages: [
          {
            page: 1,
            staffSpace: 1,
            systems: [{ top: 30, bot: 35 }],
            objects: [
              object('header-title', box(10, 5, 20, 10)),
              object('ChordName', box(13, 22, 15, 24)),
              object('NoteHead', box(12, 31, 14, 33)),
              object('NoteHead', box(32, 31, 34, 33)),
            ],
          },
        ],
        columns: [
          { page: 1, systemIndex: 0, x0: 10, x1: 30, measureStart: 2, measureEnd: 2 },
          { page: 1, systemIndex: 0, x0: 30, x1: 50, measureStart: 3, measureEnd: 3 },
        ],
      },
    },
    read: (file) => images[file],
    images,
  };
}

test('accepts selected noteheads and chord names while excluding adjacent content', () => {
  const { entry, bundle, read } = sample();
  assert.deepEqual(auditCrop(entry, bundle, read).issues, []);
});

test('detects clipped notes and chord names, adjacent notes and page headings', () => {
  const { entry, bundle, read, images } = sample();
  images.svg =
    '<svg viewBox="0 0 100 40"><defs><clipPath id="test"><rect x="14" y="5" width="30" height="35"/></clipPath></defs><g clip-path="url(#test)"></g></svg>';
  const kinds = auditCrop(entry, bundle, read).issues.map((issue) => issue.kind);
  for (const kind of ['cut-notehead', 'cut-chord-name', 'unexpected-notehead', 'visible-heading'])
    assert.ok(kinds.includes(kind), `missing ${kind}: ${kinds.join(', ')}`);
});

test('rejects missing selected measures and wrong PNG dimensions', () => {
  const { entry, bundle, read } = sample();
  bundle.layout.pages[0].objects = bundle.layout.pages[0].objects.filter((o) => o.bbox.x0 !== 12);
  entry.width = 1200;
  const kinds = auditCrop(entry, bundle, read).issues.map((issue) => issue.kind);
  assert.ok(kinds.includes('missing-measure-noteheads'));
  assert.ok(kinds.includes('unexpected-png-size'));
});

test('rejects rectangles that are not inside a clip path', () => {
  const { entry, bundle, read, images } = sample();
  images.svg = '<svg viewBox="0 0 100 40"><rect x="10" y="20" width="20" height="20"/></svg>';
  assert.ok(
    auditCrop(entry, bundle, read).issues.some((issue) => issue.kind === 'invalid-crop-clip'),
  );
});

test('rejects an unused clip path', () => {
  const { entry, bundle, read, images } = sample();
  images.svg = images.svg.replace('clip-path="url(#test)"', '');
  assert.ok(
    auditCrop(entry, bundle, read).issues.some((issue) => issue.kind === 'crop-clip-not-applied'),
  );
});
