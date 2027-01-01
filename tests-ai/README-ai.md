# Isolated SRS verification

From the repository root with Node.js 22+:

```sh
node --test tests-ai/core-ai.test.cjs tests-ai/runtime-ai.test.cjs tests-ai/deck-ai.test.cjs tests-ai/cloze-ai.test.cjs tests-ai/lab-ai.test.cjs tests-ai/arithmetic-ai.test.cjs tests-ai/csv-route-ai.test.cjs tests-ai/atlas-ai.test.cjs
```

The runtime tests execute actual AI JavaScript with simulated browser storage and navigation; other tests execute the actual core, CSV, lab, reconstruction, and arithmetic adapters. No real learner data or external content is required. The separate optional `node --test tests-ai/browser-ai.test.cjs` requires installed Playwright and Chromium; see that file for browser setup. If Chromium is unavailable, it must not be counted as passed.

For a checked-out repository with the original baseline in Git history and Acorn installed:

```sh
node tests-ai/route-audit-ai.cjs . HEAD 809be5920da15bf0205e540a4929b850c9892cf6
python tests-ai/augment-route-graph-ai.py . 809be5920da15bf0205e540a4929b850c9892cf6 > /tmp/augmented-route-audit.json
```

The first audit checks clone coverage, shared data, exact original hashes, parsed scripts, and raw navigation/storage constructs. The second checks explicit path/query references in the original reachable JavaScript/JSON/CSV graph; it is conservative and cannot enumerate arbitrary future imported data.

## Simulation benchmarks

```sh
node tests-ai/benchmark-ai.cjs
node tests-ai/adaptive-benchmark-ai.cjs
node tests-ai/availability-benchmark-ai.cjs
node tests-ai/preference-benchmark-ai.cjs
node tests-ai/curves-benchmark-ai.cjs
SRS_CURVE_SHAPE=.65 SRS_IRREGULAR=1 SRS_TEST_SEED=8070 node tests-ai/curves-benchmark-ai.cjs
SRS_CURVE_SHAPE=1.4 SRS_IRREGULAR=1 SRS_TEST_SEED=8070 node tests-ai/curves-benchmark-ai.cjs
```

These workloads use the repository's `config/all.json`, which is maintained separately and can change; compare the same registry snapshot, seed and baseline when evaluating two engines. Stored JSONL results are historical paired results, not runs of every later change. Model names in older benchmark scripts refer to the original experimental wave; their current candidate is the checked-out engine. The simulations do not measure human recall, user satisfaction or actual GitHub availability. Compare successful delayed self-rating proxy, unique successful sources, novelty, debt, and end-of-window memory separately, rather than conflating them into one score.

The assisted-study schedule invariant check: `node tests-ai/assisted-benchmark-ai.cjs`. The historical result compares the wave-16 baseline with the wave-17 candidate. This measures schedule compression/postponement and evidence integrity, not cognition itself.

The separate mixed assisted/delayed synthetic sensitivity check is `node tests-ai/mixed-learning-benchmark-ai.cjs`. Its historical JSON includes the fixed seed list and SHA-256 of the registry and both engine files. Five scenarios produced mixed successful-delayed counts, nearly unchanged novel coverage, and higher end-window expected-recall proxies with the wave-19 engine. Successful early-study schedule compression and weak early-study postponement fell to zero in all five scenarios. These are model-dependent synthetic proxies and schedule-invariant checks, not measured human learning gains.

Final wave-21 mixed workload rerun (`benchmark-wave21-mixed-ai.json`) used the same registry hash and seed list as wave 19 and produced identical paired metrics. The explicit-pool adaptation preserves the default registry benchmark behavior. The expected recall proxy increased in all five mixed workloads, while the count of self-rated successful delayed attempts was lower in four and higher in one; there is no universal improvement claim. The retained safety property is no compression of a successful early assisted check or postponement of a weak early check.
