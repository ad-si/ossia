import { expect } from '@playwright/test';

import type {
  GeometryElement,
  PlaybackSystemSpan,
  ScorePlayback,
  SelectionTarget,
} from '../../src/generated/protocol.ts';
import { firstId, hash, mockScoreRuntime } from './score-runtime.ts';

const target = (elementId: string): SelectionTarget => ({ kind: 'element', elementId });

function scoreElement(id: string, x: number, kind: string, pitch = 0): GeometryElement {
  return {
    systemIndex: 0,
    bounds: {
      x0: x,
      x1: x + 3,
      y0: kind === 'NoteHead' ? 24 : 20,
      y1: kind === 'NoteHead' ? 26 : 22,
    },
    priority: 0,
    hitBounds: [],
    graphicIds: [`${id}-graphic`],
    linkedTargets: [target(id)],
    region: {
      target: target(id),
      label: `${id}: ${pitch}`,
      elementKind: kind,
      spans: [
        {
          byteStart: 0,
          byteEnd: 1,
          start: { byte: 0, line: 1, column: 1 },
          end: { byte: 1, line: 1, column: 2 },
        },
      ],
      occurrences: [],
      insertionAnchor: null,
      staffIndex: 0,
      voice: null,
      reason: null,
    },
  };
}

export function note(id: string, x: number, pitch: number): GeometryElement {
  return scoreElement(id, x, 'NoteHead', pitch);
}

export function positionedNote(id: string, x: number, y: number, pitch: number): GeometryElement {
  return {
    ...note(id, x, pitch),
    bounds: { x0: x, x1: x + 3, y0: y, y1: y + 2 },
  };
}

export function rest(id: string, x: number): GeometryElement {
  return scoreElement(id, x, 'Rest');
}

export const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 140">
<g data-ossia-graphic="first-graphic"><path d="M30 24h3v3h-3z" fill="black"/></g>
<g data-ossia-graphic="second-graphic"><path d="M60 24h3v3h-3z" fill="black"/></g>
</svg>`;

export function system(page: number, startSeconds: number, endSeconds: number): PlaybackSystemSpan {
  return {
    page,
    systemIndex: 0,
    measureStart: page,
    measureEnd: page,
    startSeconds,
    endSeconds,
    x0: page === 1 ? 10 : 20,
    x1: page === 1 ? 80 : 90,
    y0: 18,
    y1: 32,
  };
}

export function measureSpan(
  measure: number,
  startSeconds: number,
  endSeconds: number,
  x0: number,
  x1: number,
): PlaybackSystemSpan {
  return {
    page: 1,
    systemIndex: 0,
    measureStart: measure,
    measureEnd: measure,
    startSeconds,
    endSeconds,
    x0,
    x1,
    y0: 18,
    y1: 32,
  };
}

export function playback(systems: PlaybackSystemSpan[]): ScorePlayback {
  return {
    renderKey: hash,
    sourceHash: hash,
    durationSeconds: 2,
    parts: [{ id: 'part', name: 'Piano', instrument: 'piano' }],
    notes: [
      {
        partId: 'part',
        instrument: 'piano' as const,
        pitch: 60,
        startSeconds: 0,
        durationSeconds: 0.8,
      },
      {
        partId: 'part',
        instrument: 'piano' as const,
        pitch: 67,
        startSeconds: 1,
        durationSeconds: 0.8,
      },
    ],
    groups: [
      {
        partId: 'part',
        elementIds: ['first'],
        pitches: [60],
        staffIndex: 0,
        voice: 'Music',
        startSeconds: 0,
        durationSeconds: 0.8,
      },
      {
        partId: 'part',
        elementIds: ['second'],
        pitches: [67],
        staffIndex: 0,
        voice: 'Music',
        startSeconds: 1,
        durationSeconds: 0.8,
      },
    ],
    systems,
  };
}

export async function pageWithPlayback(
  context: Parameters<typeof mockScoreRuntime>[0],
  timeline: ScorePlayback,
) {
  const runtime = await mockScoreRuntime(context, {
    elements: [note('first', 30, 60), note('second', 60, 67)],
    playback: timeline,
    svg,
  });
  const page = await context.newPage();
  await page.goto(`/scores?documentId=${firstId}`);
  await expect(page.locator('.score-image')).toHaveCount(2);
  return { runtime, page };
}

function noteSvg(elements: GeometryElement[]) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 140">${elements
    .map(
      (element) =>
        `<g data-ossia-graphic="${element.graphicIds[0]}"><path d="M${element.bounds.x0} ${element.bounds.y0}h3v3h-3z" fill="black"/></g>`,
    )
    .join('')}</svg>`;
}

export async function pageWithNotes(
  context: Parameters<typeof mockScoreRuntime>[0],
  timeline: ScorePlayback,
  elements: GeometryElement[],
) {
  const runtime = await mockScoreRuntime(context, {
    elements,
    playback: timeline,
    svg: noteSvg(elements),
  });
  const page = await context.newPage();
  await page.goto(`/scores?documentId=${firstId}`);
  await expect(page.locator('.score-image')).toHaveCount(2);
  return { runtime, page };
}
