# Final verification — January 1, 2027

Audited code and test revision: `c240a7b71649f8ef2f94db27c69e55f6cb061b37` (branch `in`). Original source baseline: `809be5920da15bf0205e540a4929b850c9892cf6`.

## Structure and legacy isolation

- 333 executable copies from the exact-copy manifest; all present.
- 111 shared inputs; all present, unchanged. 2,077 conservative local graph edges; 21 previously missing original destination references remain explicitly guarded.
- 338 original-clone inline/module scripts parsed: zero parse failures, missing scripts, legacy script imports, dynamic Function/eval, or inline raw-navigation handlers. 28 inherited raw `location.reload()` calls remain same-page reloads. The one direct local-store mutation is the isolated `srs-ai-deck-v1:` flashcard key; no legacy key is used.
- The only modified original file is `all503020-scheduler.html`, with four inserted lines for the initial script and early return. All other original file hashes in the manifest match. The three adapted static pools preserve the original literal destination specifications and weighting; no original file changes.
- See `final-route-audit-ai.json` for the structural audit and `augmented-route-graph-ai.json` for the second reference pass.

## Logic, runtime and live browser checks

The complete committed tree was exported, then the eight non-headless test suites were run: 145 pass, 0 fail, 0 skipped. See `final-committed-tests-ai.txt`.

The exact uint32 lane boundary is 25% AI and 75% legacy. In a seeded 100,000-draw simulation, 25,056 selected AI and 74,944 selected legacy. Explicit forced/recursive paths are excluded from these automatic counts. Eleven forced entry versions were checked on live Pages; all reached an AI review, an isolated AI draft/test path, or an AI-only study lab. The three adapted static pools were then separately checked on live Pages; all produced guarded preview receipts. A requested version 4 with maximum 3 halted without selecting an alternate route. A real five-grade preview session at maximum 3 paused and resumed with the exact same session ID and zero recorded grades.

Native browser isolated diagnostics verified 5,000 synthetic records migrated, 5,001 read back, a stale revision rejected, and the temporary fixture deleted; elapsed 770 ms on the test browser. No learner state was written during the diagnostic. The cognition diagnostic verified 136 synthetic lag observations, 34 later holdout points, Brier error 0.103 to 0.090, exact topic and comprehension-gap selection, bounded session counts, assisted-study scheduling, answer-key backup privacy, and local cue search. The route atlas and empty local search/workload views were checked directly on Pages.

The optional local headless Playwright suite could not be run because the required Chromium was unavailable; its cases are not counted as passed. Real Pages checks and logic/runtime tests are separate evidence. No human learning improvement is claimed. The final synthetic mixed workload rerun reproduced the same paired metrics from wave 19; the end-window expected recall proxy increased across the five cases, successful-delayed counts were mixed, and unwanted successful early-study compression and weak early-study postponement were zero.

## Try the release

- Normal allocation: https://sktoushi.github.io/su/all503020-scheduler.html?max=11
- Force AI: https://sktoushi.github.io/su/all503020-scheduler.html?max=11&mode=ai
- Force AI dry-run: https://sktoushi.github.io/su/all503020-scheduler.html?max=11&mode=ai&preview=1
- Force legacy: https://sktoushi.github.io/su/all503020-scheduler.html?max=11&mode=legacy
- Dashboard: https://sktoushi.github.io/su/srs-dashboard-ai.html
- Route atlas: https://sktoushi.github.io/su/srs-route-atlas-ai.html
- Isolated diagnostics: https://sktoushi.github.io/su/srs-diagnostics-ai.html

Local browser state is not a cross-device account. Close or refresh older AI review tabs after the sprint to avoid mixed-release code writing stale state. Neither this experiment nor the tests upload private source bodies or learner records. The owner-confirmed ARKAD share bridge is optional and separate from normal routing.
