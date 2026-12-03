# Operations

## Background jobs and paged responses

CLI/MCP `status` and `context` always return compact Agent responses. `status`
lists active jobs only and includes documentation health; `context` includes one
render snapshot rather than duplicated manifests. `import` and `check` return a
bounded job summary: the full import source, repeated render/manifest and all
evidence are omitted or capped. Use `ossia_job` for full evidence. `list` and
`history` and `trash` are paged with `limit`/`offset`.

`ossia_job` returns `{job, progress, analysis}`. Without `section`, it returns a
summary by default; `detail:"full"` is available for diagnostics. Use `section`
(`performance`, `source`, `differences`), zero-based `offset` and optional `limit`
(1..512, default 64) to read bounded evidence from a completed import/check;
`job.result` is then null and evidence is in `analysis`. Follow `nextOffset` until
null. For a version or a job
without stored analysis, use `ossia_evidence` instead.

Pass `waitMs` to wait for a job to reach a terminal state; it defaults to 0.
`waitMs` is limited to 30 seconds. Poll `ossia_job` with `action:"get"` and the
job ID, or use `action:"cancel"` to cancel it. Failures appear in `job.error`;
submit interrupted work again. The CLI `job` command accepts the same arguments.

For live export progress, poll `ossia_job` with `action:"get"` and the output
job ID. While the job runs, `progress` may contain `phase`, `completed` and
`total`. `pages` counts generated SVG/PNG pages; `audio` reports WAV rendering
as a percentage out of 100. Counts may be null when a phase cannot be measured,
and `progress` is null when unavailable, queued, cancelling or finished. Counts
apply only to the current phase; use `job.state` to determine whether the whole
job has finished. Progress updates do not end the wait.

The default check result summarizes `render` with `pageCount`, `pdfAvailable`,
`midiAvailable`, `sourceHash`, `diagnostics` and `formatErrors`. Output job
summaries include the destination paths, formats, sizes and source. Use
`ossia_job` with `detail:"full"` to inspect complete render artifacts.

`ossia_context` returns `lastCheck` as a compact summary with analysis status,
counts, verification status and reference provenance. Use `ossia_job` or
`ossia_evidence` for the event lists.

## Application update notices

`ossia_status` and CLI `status` include `update`, the desktop updater's last
check, or null when no applicable check is known. `checkedAt` is Unix time in
seconds; `stale` means the result is older than the channel's check interval
(24 hours for stable, 6 hours for beta), or has a future timestamp. The status
uses the desktop's configured source and channel. The backend does not check
for updates; the desktop application performs the checks.

If asked about updates, report the actual state and check time, including when
it is stale or unknown.
