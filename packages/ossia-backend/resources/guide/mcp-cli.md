# MCP and CLI

Use MCP when available. If its tools are unavailable or the MCP server cannot
connect, use the CLI command bound to this instance in the installed Skill.
Ossia publishes `<data-root>/ossia` on macOS and `<data-root>\ossia.exe` on
Windows at startup. Keep `--home` and any resource options from that command so
both transports address the same library.

CLI subcommands use kebab-case names derived from the MCP tool without the
`ossia_` prefix: `ossia_update_metadata` becomes `update-metadata`,
`ossia_write_source` becomes `write-source`, and `ossia_read_source` becomes
`read-source`. Operations with parameters accept a single JSON object argument
with the same fields as MCP. For example, `ossia_list` becomes
`list '{"limit":20}'`, `ossia_job` becomes
`job '{"action":"get","jobId":"…"}'`, and `ossia_output` becomes `output`.
CLI `doctor` provides offline diagnostics. Run `guide` to get the manual's path,
byte size and line count; `--help` lists commands and options. CLI results are
JSON. Score operations start the resident backend on demand.
For an operation's JSON schema, run `ossia schema <command>` (CLI or `ossia_`
tool name); this does not start the backend.

An operation error does not mean MCP is unavailable. If a write loses its
response, inspect current state before retrying through another transport.
