# Isolated SRS experiment
Entry point: `all503020-scheduler.html?max=11`. Automatic, top-level secure draws select legacy (75%) or AI (25%), independently each invocation. An explicit URL parameter overrides the draw:
- `?max=11&mode=ai`: force AI.
- `?max=11&mode=ai&version=11`: force one of the original eleven scheduler routes.
- `?max=11&mode=ai&preview=1`: ephemeral preview, no learner data updates or allocation counters.
- `?max=11&mode=legacy`: preserve the original routing.

The AI lane uses browser-local scheduling heuristics, not a remote language model. No telemetry, GitHub writes, API credentials, ARKAD Site changes or private source bodies are required. Data is per browser; opening a link is not recall evidence. A delayed pre-open attempt and immediate study check are distinct. Grades are self-reported and not independently scored. Explicit ratings determine intervals, lapses and review priority; the scheduler balances a recovery lane, timely review, older debt and discovery. The display may show a cue you previously saved. A configured issue range is not proof of existence. Unavailable marks are temporary and do not imply knowledge.

## Reproducible graph
`srs-route-graph-ai.json` conservatively maps local references/dynamic formula families reachable from the specified max=11 entry. `srs-exact-copy-manifest-ai.json` records the byte-for-byte original copy operation (SHA-256) from the baseline commit before transformations. The 333 executable source paths are separate from 111 shared read-only data paths. Static edges include conservative references that may not be executed on every branch. Twenty-one preexisting missing local targets are explicitly listed, not synthesized; arbitrary imported CSV/JSON content and external destinations cannot be exhaustively enumerated. Unknown local HTML paths do not silently cross into the legacy implementation.

The sole legacy source edit is the four-line guarded entry switch; all original leaf files and shared config remain unchanged. Legacy-drawn recursive entry routes stay legacy when the same-origin referring path is available. AI recursive URLs remain inside the isolated map, with hop limits. Use a forced legacy link whenever needed. The AI router maps known paths, isolates localStorage/sessionStorage/IndexedDB names and does not mutate legacy history keys. Shared data is read-only, refreshed through the repository's existing registry policy.

## Testing
Run `node --test tests-ai/core-ai.test.cjs tests-ai/runtime-ai.test.cjs` from the repository root. The runtime tests use a simulated browser environment with actual scripts and in-memory storage. The optional Playwright browser test requires installed `playwright` and Chromium; set `CHROMIUM_BIN` or use the installed Playwright browser. It uses local route fixtures and does not fetch private sources. `node tests-ai/benchmark-ai.cjs` runs a deterministic synthetic simulation; the comparator is weighted-uniform registry selection, not all legacy branches. Simulation is workload and model dependent, not evidence of improved human cognition.

## Safety and rollback
No private learner content is written to GitHub. Preview still uses per-tab temporary routing receipts, never persistent learner history. The isolated filenames may be inspected without turning on the 25% lane. Disable experimental routing by reverting only the original scheduler's script include and early return, or use the forced legacy URL. The AI copies remain independently testable. Do not change the deployed registry or legacy data to improve an experimental score.
