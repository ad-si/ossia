import { readFileSync } from 'node:fs';

const midpoint = (b) => [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2];
const contains = (r, b) =>
  b.x0 >= r.x0 - 0.001 && b.x1 <= r.x1 + 0.001 && b.y0 >= r.y0 - 0.001 && b.y1 <= r.y1 + 0.001;
const containsPoint = (r, [x, y]) => x > r.x0 && x < r.x1 && y > r.y0 && y < r.y1;
const intersects = (r, b) => b.x1 > r.x0 && b.x0 < r.x1 && b.y1 > r.y0 && b.y0 < r.y1;

/** Check exported crop geometry against musical objects in the independently rendered page. */
export function auditCrop(entry, bundle, read = readFileSync) {
  const issues = [];
  const { layout, png, svg } = bundle;
  const expected = entry.expect;
  const add = (kind, detail = {}) => issues.push({ kind, ...detail });
  if (png.files.length !== expected.pages || svg.files.length !== expected.pages)
    add('unexpected-page-count', {
      png: png.files.length,
      svg: svg.files.length,
      expected: expected.pages,
    });
  const measured = new Map();
  let excluded = 0;
  for (const output of svg.files) {
    const text = read(output.path, 'utf8');
    const root = text.match(/<svg\b[^>]*>/)?.[0];
    if (!root || !/\bviewBox=/.test(root)) add('missing-svg-viewbox', { page: output.page });
    const clipPath = text.match(/<clipPath\b[^>]*\bid="([^"]+)"[^>]*>([\s\S]*?)<\/clipPath>/);
    const clip = clipPath?.[2] ?? '';
    if (clipPath && !text.includes(`clip-path="url(#${clipPath[1]})"`))
      add('crop-clip-not-applied', { page: output.page });
    const rectangles = [
      ...clip.matchAll(/<rect x="([^"]+)" y="([^"]+)" width="([^"]+)" height="([^"]+)"\/>/g),
    ].map((match) => {
      const [x, y, width, height] = match.slice(1).map(Number);
      return { x0: x, y0: y, x1: x + width, y1: y + height };
    });
    if (
      !rectangles.length ||
      rectangles.some((r) => Object.values(r).some((v) => !Number.isFinite(v)))
    ) {
      add('invalid-crop-clip', { page: output.page });
      continue;
    }
    const page = layout.pages.find((p) => p.page === output.page);
    if (!page) {
      add('missing-reference-page', { page: output.page });
      continue;
    }
    for (const object of page.objects.filter((o) => o.kind.startsWith('header-')))
      if (rectangles.some((r) => intersects(r, object.bbox)))
        add('visible-heading', { page: page.page, object: object.kind });
    for (const object of page.objects.filter((o) => o.kind === 'ChordName' && !o.hitOnly)) {
      const point = midpoint(object.bbox);
      const system = page.systems
        .map((value, index) => ({ ...value, index }))
        .filter((s) => point[1] < s.top)
        .sort((a, b) => a.top - b.top)[0];
      const column = layout.columns.find(
        (c) =>
          c.page === page.page &&
          c.systemIndex === system?.index &&
          point[0] >= c.x0 &&
          point[0] < c.x1,
      );
      if (column?.measureStart == null || column.measureEnd == null) continue;
      if (column.measureStart >= entry.start && column.measureEnd <= entry.end) {
        if (!rectangles.some((r) => contains(r, object.bbox)))
          add('cut-chord-name', { measure: column.measureStart });
      } else if (rectangles.some((r) => containsPoint(r, point)))
        add('unexpected-chord-name', { measure: column.measureStart });
    }
    for (const column of layout.columns.filter((c) => c.page === page.page)) {
      const { measureStart: first, measureEnd: last } = column;
      if (first == null || last == null) continue;
      const system = page.systems[column.systemIndex];
      for (const object of page.objects.filter(
        (o) => !o.hitOnly && ['NoteHead', 'TabNoteHead'].includes(o.kind),
      )) {
        const point = midpoint(object.bbox);
        if (
          point[0] < column.x0 ||
          point[0] >= column.x1 ||
          point[1] < system.top - 3 * page.staffSpace ||
          point[1] > system.bot + 3 * page.staffSpace
        )
          continue;
        if (first >= entry.start && last <= entry.end) {
          if (!rectangles.some((r) => contains(r, object.bbox)))
            add('cut-notehead', { measure: first, bbox: object.bbox });
          measured.set(first, (measured.get(first) ?? 0) + 1);
        } else {
          if (rectangles.some((r) => containsPoint(r, point)))
            add('unexpected-notehead', { measure: first, bbox: object.bbox });
          excluded++;
        }
      }
    }
  }
  for (let measure = entry.start; measure <= entry.end; measure++)
    if (!measured.get(measure)) add('missing-measure-noteheads', { measure });
  if (!excluded) add('missing-outside-noteheads');
  for (const output of png.files) {
    const bytes = read(output.path);
    if (
      bytes.length < 24 ||
      !bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
    ) {
      add('invalid-png', { page: output.page });
      continue;
    }
    const width = bytes.readUInt32BE(16),
      height = bytes.readUInt32BE(20);
    if (width !== entry.width || (expected.maxHeight != null && height >= expected.maxHeight))
      add('unexpected-png-size', { width, height });
    const b = output.bounds,
      w = b.x1 - b.x0,
      h = b.y1 - b.y0;
    if (
      (expected.minWidth != null && w <= expected.minWidth) ||
      (expected.minHeight != null && h <= expected.minHeight) ||
      (expected.minAspect != null && w <= expected.minAspect * h) ||
      (expected.maxTop != null && b.y0 >= expected.maxTop) ||
      (expected.minTop != null && b.y0 <= expected.minTop) ||
      (expected.maxBottom != null && b.y1 >= expected.maxBottom)
    )
      add('unexpected-crop-bounds', { bounds: b });
  }
  return { issues, measures: Object.fromEntries(measured), excluded };
}
