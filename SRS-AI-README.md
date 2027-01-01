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

## Wave 2: seamless review and optional ARKAD bridge
The review opens the source in the same tab by default. Browser Back returns to the exact opaque review receipt; Forward revisits the source. The last 32 per-tab receipts are retained only in session storage so old browser-history entries cannot accidentally grade a newly selected item. Secondary New tab and explicit optional cues/topics are supported. Immediate study checks and delayed pre-open recall attempts are counted separately. Dynamic searches, unpaged random PDF viewers, and visual discovery are not recorded as stable recall cards.

Preview uses a per-page in-memory IndexedDB adapter for legacy-derived scripts; it never opens native IndexedDB or writes learning data. Recent archive routes use the live registry directly instead of a forced waiting modal. Recall practice suggestions are template-based and adapt to prior self-ratings (repair, contrast, apply, teach back, find limits), not claims about the contents of an unseen issue.

The review's explicit Queue with ARKAD control opens the existing owner-private ARKAD interface. The source URL and destination intent are passed only in the browser fragment, never as a public request payload. After the owner confirms in ARKAD, Dot asynchronously checks access, audience, family capacity, source and destination, creates the requested post if permitted, and records the actual receipt. No GitHub credentials or private note text are included in the Pages code. The review queue is optional; legacy and normal AI paths do not require ARKAD.

## Optional ARKAD-guided source handoff
From the AI dashboard, the owner may open the private ARKAD guide and choose a qualified indexed source. The guided Pages entry verifies an exact owner-controlled issue link against the same current registry and creates a local recall receipt. The ARKAD query, matched text, titles, private LIFE data, and other content are not passed to Pages. No qualified link means no guided draw; independent AI remains available. Default 75/25 routing is unchanged.

## Wave 4: stability and calibration
The adaptive engine keeps a bounded, locally estimated stability and difficulty for each reviewed item. Stability is the interval at which the heuristic predicts 90% recall, not a measurement. Delayed feedback updates the estimate based on elapsed spacing and self-rated outcomes; immediate study checks cannot claim delayed recall. Choose a target of 85%, 90% or 95% for future scheduling. A bounded, shrinkage-calibrated correction uses at least 12 recent delayed self-ratings to compare predicted and reported success; no claim of objective proficiency is made.

The dashboard shows delayed/instant study evidence, a bounded recent 7-day history and local model calibration with sample count. Optional local backups omit cues/topics by default; merge favors the newest actual graded evidence and deduplicates receipts, preserving current preferences. No backup is uploaded.

Run `node tests-ai/adaptive-benchmark-ai.cjs` for five workload/model scenarios, each with five paired seeds, a fixed prior AI engine and a weighted-uniform registry comparator. The reported synthetic recall proxy is not a human study. It intentionally varies forgetting rates, initial debt and daily draws, and reports novelty, successful delayed recall, backlog and end-of-window memory proxies separately. Retain the fixed baseline when extending this benchmark.

## Bidirectional flashcard and reference mode (wave 5)
The AI copy of `flashcards.html` now separates recall from browsing. Existing `?target=filename.csv` routes still work and use the same source CSV, not an alternate corpus. Standard quoted CSV, duplicate pairs, multiple correct answers, order-independent content identities, due-only review, explicit study/delayed grades, reverse-direction interleaving, and bounded 5/10/20-card sessions are supported. Rows that are URL or date metadata are retained as ungraded reading references instead of awarding mastery for recalling a URL or archival date. No response drafts are persisted. Deck records are local-only and separate from legacy and issue-review state. Only grades mutate learning evidence; preview mode records none. Each deck is bounded by the engine's 5,000-record limit and local storage quota; when storage fails, the interface explicitly labels temporary evidence rather than reporting it as saved.

Run `node --test tests-ai/deck-ai.test.cjs` for the adapter checks. Test a real route in preview at `flashcards-ai.html?target=flashcards-jp-biz-words-250216.csv&preview=1`.
