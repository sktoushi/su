# AI lane evidence audit (waves 101–102)

All scenarios use synthetic source identities and simulated behaviors. No personal material, real response content, measured individual retention, or semantic-transfer efficacy is represented. The comparison engine input is identified by exact SHA-256 in each JSON artifact.

## Cumulative comparison: wave 35 versus wave 101
The 90-day reading-only tests at 12 and 24 draws/day used the same opening/skip behavior for both engines. At 24 draws/day, the current engine deliberately revisited 222.5 opened items and offered 160.75 optional comparison prompts on average (baseline: no designated passive revisits or comparisons). Distinct opened coverage fell from 1792.13 to 1636.5. This documents the cost of intentional revisits, not a human learning result. No grades were recorded in either engine.

The three 21-day mixed-model sensitivity cohorts (12 seeds × four scenarios each) found mean delayed-success changes positive in 9/12 scenario/cohort combinations, negative in 3/12, with distinct presented coverage reduced in all 12. Expected retained-item proxy improved in 8/12 and worsened in 4/12. The synthetic model does not prove an effect on cognition.

## Wave 102 decision
Testing a 20% timely reserve and an unrestricted 10% reserve found additional timely passive returns but some mixed-mode regressions. Neither was adopted. The final implementation uses only 10% of the existing passive revisit draw, and only when no explicit grade event has been recorded within the preceding seven days. It never creates a grade or increases the existing revisit gate. Homogeneous and recent-graded paths retain the original weighted choices.

In 24 paired 90-day reading-only simulations (12 seeds × two activity paces), 24 draws/day yielded 7.25 → 26.67 timely revisits, no change in total revisit counts, distinct openings 1.41 lower, and 4.67 fewer distinct spaced records. Optional comparison count was 0.5 lower. At 12 draws/day, timely revisits 3.75 → 12.25, distinct openings 2.25 higher, and 3.5 fewer distinct spaced records. This is a bounded tradeoff toward revisit timing, not a claim of superior human recall.

In the final mixed-model sensitivity runs, all 144 pairs tied on all five reported paired metrics under the three synthetic forgetting-shape/strength assumptions. In the targeted fixture with 5 timely and 100 older eligible sources, timely choices rose from 291 to 1262 of 10,000 conditional draws; 1,500 homogeneous and recent-graded controls were exact. The total probability of passive selection is unchanged.

Reproduction: pass the exact baseline and candidate engine module paths to the 90-day benchmark scripts. For the mixed-model results, use scheduler-registry-benchmark-ai.cjs with the seed start, strength, group, review share, candidate file and shape identified in each JSON. All tests run offline on synthetic fixtures.
