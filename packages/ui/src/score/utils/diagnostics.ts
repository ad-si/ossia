import type { BrowserFailure } from '../../generated/protocol.ts';
import { ApiError } from './api.ts';
import { documentIdFromLocation } from './endpoint.ts';

const lastSent = new Map<BrowserFailure, number>();

/** Report a fixed browser failure category to the local runtime. */
export function reportBrowserFailure(failure: BrowserFailure, error?: unknown) {
  const now = Date.now();
  if (now - (lastSent.get(failure) ?? 0) < 30_000) return;
  lastSent.set(failure, now);
  const uuid = (value: string | null) =>
    value && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
      ? value
      : null;
  const documentId = uuid(documentIdFromLocation());
  const requestId = uuid(error instanceof ApiError ? error.requestId : null);
  console.warn('Ossia browser failure:', failure);
  void fetch('/api/v1/diagnostics/browser', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ failure, documentId, requestId }),
    priority: 'low',
  }).catch(() => {});
}
