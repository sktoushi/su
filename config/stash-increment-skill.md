---
name: increment-stash
description: Prepare or register a numbered stash family in sktoushi/su without shell or PowerShell scripts. Use when adding a stash or reconciling a partially completed setup.
---

# Increment a stash without scripts

Use the GitHub connector or signed-in GitHub editor; do not execute incrementStash.sh or incrementStash.ps1. This procedure reproduces the scripts' config and redirect-file changes. It does not create repositories, seed issues, provision imgN or authorize a posting cutover.

## Preflight

- Resolve S, the exact base name (stash followed by digits, e.g. stash11), OWNER, and the target branch. This guide uses sktoushi/su branch in. Keep the stash owner distinct from the editing identity; verify edits are made as sktoushi.
- Read [the README](README-incrementStash.md) and cross-check [the script](incrementStash.ps1) and current config without executing anything. The README describes presets through x3; the live schema and implementation also include repositories10x. Record the starting commit as a rollback reference. Do not commit backup files.
- Before live activation verify that the requested repositories exist, the private audience is approved, and issue ranges are usable. Adding a higher base to all.json can move consumers that select the largest stash. Without explicit cutover approval, stage on a separate branch or prepare a diff. Do not release a cap hold or redirect posting, change workflows or discard queues.

- At planned rollover, verify actual open/closed issue counts excluding PRs in base, x2, x3 and x10 independently. Calculate weighted headroom (base + 2×x2 + 3×x3 + 10×x10) before every create; stop at the exact approved cap (4500 in the S12 rollout), hold writes and preserve pending queues. If legitimate eligible material cannot exactly fill headroom, hold rather than fabricate or exceed capacity. S11 closed at 2828 + 703×2 + 72×3 + 5×10 = 4500; S12 started at five actual issues in each variant, weighted 80. These are historical verified counts, not defaults.
- Match the actual and explicitly approved private repository access against predecessor settings, separately checking the image repository. Pending invitations do not confer access; after secure reauthentication/acceptance, verify actual repo write/push permission and the owner-side roster. Keep specific account/repo grants and invitation links private, never in public documentation. See [the provisioning skill](stash-family-provisioning-skill.md).

## Prepare the six files

Replace S and OWNER with the actual values below. Add missing entries only. Preserve existing values, formulas, and customized files; resolve conflicting ownership or inconsistent endpoints before publishing.

1. **config/values.json:** Under base, add SStarting = "1", SEightyPercent = "8", SNinetyPercent = "9", and SEnding = "10" as strings. In base.progressCurrentValueFormula, append SEnding once as a whole token, joined with + if there are other terms. In base.recent5Settings add {"csvUrl":"skyway-S.csv"} once. This registers a reference, not the CSV itself. Check that the referenced file exists before marking the feed ready.
2. **config/all.json:** Add the applicable keys inside each existing preset object:

   | Preset | New keys |
   | --- | --- |
   | repositories | S |
   | repositories2x | S, Sx2 |
   | repositories3x | S, Sx2, Sx3 |
   | repositories10x | S, Sx2, Sx3, Sx10 |

   Each entry uses {"username":"OWNER","issueStartNumber":1,"probabilityBooster":3,"issueEndNumber":10}. Add "images":true to the base entry only. Do not multiply the stored endpoint by the suffix. Ten is a scaffold default, not a live count. Before publishing a live range, verify the highest actual issue number (open or closed, excluding pull requests) and check for gaps the redirect might sample. Use the verified endpoint consistently across presets; five starter issues do not justify a range of 1–10.
3. **config/allrecent100.json and config/allrecent.json:** Under repositories, add only the base key with {"username":"OWNER","issueStartNumber":1,"issueEndNumber":5} as the initial seed range. Preserve existing entries and formulas. For live activation, check the actual issue range and each preset's formulas rather than exposing unverified issue numbers.
4. **Repository root: OWNER-S.html.** Adapt [the previous issue redirect](../needacounto-stash10.html) to point to https://github.com/OWNER/S/issues/. Preserve the ?max= interface, missing/invalid-input message, and random selection in the inclusive range 1 to max.
5. **Repository root: S-images.html.** Start with [the shared template](../common/stash-images-template.html), but compare against the latest operational predecessor page so new mobile viewport/layout styling and current behavior are preserved. If the predecessor already has the correct empty-list scaffold, a verified identity-only substitution is preferable to regressing to an earlier template. Replace GITHUB_PREFIX_PLACEHOLDER with https://github.com/OWNER/S/blob/main/ and IMAGES_ARRAY_PLACEHOLDER with [] for a scaffold. Verify the actual image branch before activation. If the template is missing, adapt [the prior image redirect](../stash10-images.html), preserving the one-second refresh and the empty-list fallback. Populate only verified, approved image paths; never erase an existing populated list on a rerun.

## Register the image repository for v10

[all503020v10.html](../all503020v10.html) reads the top-level `imageRepositories` object in [all.json](all.json). It picks a registered image repo with equal odds and opens its GitHub Pages `all.html` directly. It does not read issue ranges, use multiplier weights, or post issues. This is separate from the base entry's `"images": true` flag and the `S-images.html` redirect.

- For `S = stashN`, verify the actual owner of `imgN` independently of the stash issue owner and editing account. Open `https://IMAGE_OWNER.github.io/imgN/all.html` and confirm that it loads the intended picker. The repository existing on GitHub is not enough.
- In the same `config/all.json` listed above, add `"imgN": {"username":"IMAGE_OWNER","stash":"stashN"}` under `imageRepositories` only if missing and the Pages endpoint is ready. Preserve existing mappings. If an entry already matches, leave it alone; if it conflicts, verify ownership before changing it. If Pages is not ready, leave the entry out and flag it as pending.
- Publishing a mapping on the live branch makes that repo eligible in v10 even without a stash cutover. Stage it if it is not meant to go live yet. The existing `img11` mapping already points to `sktoushi`; keep it as-is for the stash11 increment. The mapping does not activate stash11 issue ranges or change the posting destination.

## Verify and publish

- Parse all four JSON files, reject duplicate keys, and verify the diff: four preset memberships, correct owner, numeric endpoints, base-only image flags, string-valued defaults, one formula term, and one CSV reference. Retain unrelated entries. At a cutover, reconcile the outgoing family's verified final endpoints in all applicable presets and both recent files; preserve all other ranges and optional repository-age metadata. Never invent missing age metadata. Make no commit if everything already matches.
- Verify the image registry diff, if any: the key, stash number, actual Pages owner, and live `all.html` must agree. After publishing, check the deployed v10 config; confirm v10 opens a registered image picker directly and that image-only changes leave issue presets untouched.
- Verify both HTML paths, final destination URLs and that no placeholders remain. Before activation, smoke-test ?max=1 for a known issue, invalid input, and a verified image or the empty-list fallback. Flag missing dependencies and unsupported ranges.
- Re-read current files and exact live `in` head before committing and before merging. Do not blindly merge a stale draft: transplant only the approved additions and verified final outgoing range changes onto a fresh branch from current `in`, preserving intervening changes. Prefer one coherent change on a review branch rather than publishing a partial rollout. Read back every staged remote blob and compare byte-for-byte with the tested content; confirm the PR targets `in` and its changed-file set is exact. Test highest-family v9 weighted selection, all v10 image destinations, ?max=1, invalid input and image fallback before activation. Verify the exact commit diff and target branch after writing. Report the commit or PR and what was made live or remains pending. If interrupted, reconcile what already landed before retrying; never force-push or reset unrelated changes.

## Populate existing seed issues when authorized

For every numbered family increment, after both the outgoing and new private family audiences have been verified, apply these rules to the existing reserved seed numbers. Resolve OLD_N and NEW_N and the correct owner of each corresponding variant from the actual registry. Do not create additional issues, change issue numbers, copy unrelated content, or touch imgN. Reconcile existing content before writing; a correctly populated seed is a no-op. Do not copy credentials, signed attachment URLs or private content into a different audience.

- **New base #1:** reserved for the exact raw content of the NEW_N base repository's actual AAA issue template (typically `.github/ISSUE_TEMPLATE/aaa.md`; verify exact filename and case). Read from the current default branch, including YAML front matter, line endings and trailing newline as present. Compare the existing raw issue body, preserving title/number; edit only the body if it differs. Do not randomize #1. Reload and compare raw issue Markdown exactly to the source template.
- **New base #2–5 and new x2/x3 #1–5:** sample distinct random actual GitHub issues from the corresponding preceding OLD_N base/x2/x3 repository, respectively. Verify each selected issue exists, is not a pull request, belongs to the approved source/audience, and is suitable; resample ambiguous or sensitive records. Edit the existing seed body to contain only its canonical source issue URL; preserve the existing title, number and unrelated metadata. Never reuse a source in the same batch. Reload every edited issue and verify its exact link and retained title.
- **New x10 #1–5:** carbon-copy the equivalent OLD_N x10 issues #1–5 one-to-one, using their exact raw titles and Markdown bodies (not rendered text or merely a link). Preserve the new issue numbers and unrelated metadata. Verify approved audience matches and no credential or signed-link disclosure; hold mismatches for explicit resolution. Read both source and destination raw text, edit only differences in title/body, and reload to verify exact equality. Copy missing matching predecessor topical label definitions (exact name, color and description), then apply the verified matching seed labels additively. Preserve unrelated labels and settings; hold unsupported or sensitive label mismatches for explicit resolution. Reload and verify all intended label assignments and retained unrelated labels.
- Confirm no new issue numbers were created; the five starter issues per variant still equal 80 weighted slots. Record private source-to-destination mapping, verified issue links and any held entries. Respect subsequent explicit seed instructions.

## Carry over any ChatGPT pair backfill deficit

Only after the owner authorizes the cutover and the new private destination is verified, reconcile the regular ChatGPT pair backlog. Keep the existing workflows, schedules, source cutoff, and cursors. A cap hold pauses writes, not discovery; do not clear the hold or change destinations merely because the new repositories exist. The five starter issues are seeds, not recovered pairs.

- Inventory eligible, completed prompt-response pairs not yet verified in GitHub. Check stable pair IDs across old and new stashes. Reconcile pending or uncertain writes before retrying; never repost a verified pair or a verified first part.
- When the owner asks for a one-time catch-up, process the verified backlog oldest first without waiting for hourly runs. Use the approved private destination and the sktoushi account. Apply the usual eligibility and privacy exclusions and recheck the live destination and applicable capacity before every create. Do not add filler to use remaining capacity.
- Write one issue per pair. If it exceeds the limit, split at a logical boundary into two labeled issues where both fit. If both cannot fit, hold the pair rather than truncate it. Record durable progress after each verified write. A split pair is complete only after both parts are verified.
- On a cap, access or rate-limit stop, keep pending pairs queued and preserve the last verified position. Report verified issue links and what remains; say the deficit is cleared only after all eligible pairs in the accessible window are reconciled. The normal hourly sync continues on its existing schedule.
