---
name: provision-stash-family
description: Provision the complete next numbered stash family (stashN, stashNx2, stashNx3, stashNx10 and imgN), reproduce the GitHub settings, branch/file layout, seed issues and image organizer from the previous family, verify Pages, then stage and explicitly activate the existing randomizer registry. Use for stash12, stash13 and later, or to reconcile a partly provisioned family.
---

# Provision a numbered stash family

This is the repository-provisioning companion to [stash-increment-skill.md](stash-increment-skill.md), which handles the `su` registration and redirect layer without executing the increment scripts. It records the process proven by the stash11/img11 rollout, not an instruction to create or activate another family now.

## 0. Resolve parameters and capture the starting state

| Parameter | Stash11 example | For the next family |
|---|---|---|
| NEW_N | 11 | Owner-selected integer, normally previous active number + 1 |
| OLD_N | 10 | Actual last approved template family |
| SOURCE_ISSUE_OWNER | needacounto | Verify for each source repo; do not infer from number |
| SOURCE_IMAGE_OWNER | needacounto | Verify independently |
| ISSUE_OWNER | sktoushi | Owner-selected approved account |
| IMAGE_OWNER | sktoushi | Owner-selected approved account, may differ |
| REGISTRY | sktoushi/su | Existing shared randomizer repo |
| LIVE_REGISTRY_BRANCH | in | Verify Pages source and active branch |
| IMG_UPLOAD_BRANCH | in7 | Verified operational Pages branch; provision/deploy it first |
| IMG_STARTER_CUTOFF | stash2 | Explicit inclusive cutoff; copy only approved folders from `stash` through this cutoff; never copy higher archive folders |
| SEEDS | 5 open issues per issue repo; 5 image-repo issues | Use actual owner-approved number |
| CAP | 4500 weighted issue slots | Verify current configured cap and formula |

**Separate decisions:** provisioning, seed population, image publishing, and activation/cutover are distinct. Obtain authorization for any operation not already included in the owner's request. Never move live posting just because a higher-numbered repo exists. Do not provision the next family automatically at a cap.

Before writing, record exact source/default branches, branch SHAs, current approved repository audience, templates, labels, settings, actual issue ranges, active registry SHA, deployed Pages URLs, posting route and weighted cap. Use existing authenticated GitHub connector/CLI (or signed-in browser UI if unavailable). Verify acting identity and target owner; never include credentials, signed URLs, access lists from private repositories, or user content in this public runbook or commits. Stop on an authorization/access denial rather than working around it.

Read-only CLI inventory examples, if authenticated access is available:

```sh
gh auth status
gh api repos/OWNER/REPO --jq '{full_name,private,visibility,default_branch,has_issues,has_projects,has_wiki,has_discussions,permissions}'
gh api --paginate repos/OWNER/REPO/branches --jq '.[] | [.name,.commit.sha]'
gh api 'repos/OWNER/REPO/contents/.github/ISSUE_TEMPLATE?ref=BRANCH'
gh api --paginate 'repos/OWNER/REPO/issues?state=all&per_page=100' --jq '.[] | select(.pull_request|not) | [.number,.state]'
```

Replace OWNER, REPO and BRANCH with verified values; quote URLs containing shell metacharacters. Equivalent UI: Code → branch selector and files; Issues → list/template chooser; Settings → General, Collaborators, Branches/Rulesets, Actions, Pages. Enumerate actual branches, not guessed branches. Live S11 verification on 2026-12-30 confirmed all four issue repos were private, only the main branch existed, and main was the default. Verify the corresponding predecessor again for every future family; no universal branch naming assumption.

## 1. Create five repositories, then prove their visibility

Use the respective predecessor, not one generic stash template for all variants:

| Role | Source from OLD_N | New destination | Visibility in verified S11 rollout |
|---|---|---|---|
| Base | stash10 | stash11 | Private |
| Double | stash10x2 | stash11x2 | Private |
| Triple | stash10x3 | stash11x3 | Private |
| Tenfold | stash10x10 | stash11x10 | Private |
| Image gallery | img10 | img11 | Public (GitHub Pages) |

Substitute OLD_N and NEW_N each time. Check each exact destination name before creating it. If it exists, inspect and reconcile; do not overwrite, delete, or recreate it. Use GitHub New repository or an authorized compatible create-repository operation. Four stash repos must be private from the first commit; image repo visibility and Pages availability must be explicitly approved. Do not migrate a private image or issue body into a public gallery.

For each repo copy only the intended clean predecessor scaffold and branch topology, not the historical issue archive, private attachments, obsolete content, credentials, deployment secrets or unrelated history. The S11 creation matched the corresponding template repositories' branches/content and issue-template chooser. Inspect source branches and files first; create the destination default branch and then each observed named branch. Copy correct content on each branch from a pinned source SHA or clean template, not blindly from the current working tree. Do not copy old generated image indexes or old bulk photos unchanged.

### Verified S11 issue-repository layout (current readback, Dec 30)

```text
stash11 (private, main only)
  README.md
  .github/ISSUE_TEMPLATE/aaa.md
  .github/ISSUE_TEMPLATE/custom.md
  <approved root image files, if needed>

stash11x2 (private, main only)
  README.md
  .github/ISSUE_TEMPLATE/aaa.md
  .github/ISSUE_TEMPLATE/bug_report.md
  <approved root image file, if needed>

stash11x3 and stash11x10 (private, main only)
  README.md
  .github/ISSUE_TEMPLATE/aaa.md
  .github/ISSUE_TEMPLATE/bug_report.md
```

The current base had eight root image files and x2 had one; x3/x10 showed none. These are **current observations**, not guaranteed initial seed counts or an instruction to replicate private images. For future provisioning keep only the explicitly approved starter assets and update any associated image redirect index to the actual target paths. Verify exact template file names and contents from source rather than guessing.

The new family is independent: do not fork into an unexpected public network, transfer existing repositories, change old repository visibility, or alter old owners, branches, workflows or settings.

## 2. Match repository settings and access

Do this for every destination separately. Use Settings → General, Collaborators, Branches/Rulesets, Actions → General, and Pages where applicable:

- Verify exact repo owner, visibility and default branch. Compare source and target General features (Issues enabled; Projects, Wiki, Discussions etc. as appropriate), template chooser, merge/default branch preferences and branch rules. Copy the relevant settings deliberately, not inherited assumptions. Verify target repo has the necessary write/admin access.
- Configure only the owner-approved collaborators with the intended role and least privilege. Wait for accepted invitations; being invited is not the same as having access. The historical S11 four private repos had owner plus three approved account collaborators; img11 had two specifically approved write collaborators. Obtain the current roster privately, rather than assuming the same people or publishing it. Compare the actual destination access page, check for unexpected users/teams/invitations and prove private status for all four before posting.
- Inspect default-branch `.github/ISSUE_TEMPLATE/` and any template config or related files; copy corresponding templates/chooser behavior from each matching variant, with stale predecessor URLs corrected. Match only reusable labels the owner's workflow needs; preserve existing labels, do not clone personal or sensitive metadata blindly. Verify chooser with a new-issue preview. The image repo used the blank chooser; the four stash pairs matched their respective chooser.
- Compare Actions permissions and allowed-actions policies. No new workflow is required for the four stash issue repositories if the corresponding predecessor has none; S11's four had no workflows. For imgN, copy the intended organizer and enable its needed Actions permissions; do not weaken repository-level security broadly or grant more than the workflow needs. The actual S11 audit matched General and Actions permissions but did not preserve every individual source toggle; re-read live settings rather than inventing values.
- Inspect branch protections/rulesets on the image upload branch. The existing organizer requires its demonstrated bot write behavior; if rules conflict, stop and request an owner decision rather than bypassing them or relaxing unrelated branches. Do not force-push manually.
- Record completion for each repo in a private checkpoint: branch SHA, default branch, visibility, access matched, templates, labels, settings, issues and verified URLs. If a target differs, hold activation and resolve the specific mismatch.

### Access parity gate learned during S12 (Dec 30, 2026)

- Compare each predecessor's actual access roster against the respective destination; compare the image repository separately from the four issue repositories. Present the exact intended account/repository/role grants privately and obtain explicit approval before adding any collaborator. Do not publish names, invitation URLs, tokens or private roster details in this runbook.
- Check pending invitations separately from accepted access. Use only the owner's authorized accounts and secure reauthentication when required; never reuse or expose credentials or bypass access controls. After acceptance, allow propagation and recheck the actual repository and role from the invited account, then independently confirm the owner-side collaborator roster. Verify the intended push/write capability, not merely page visibility; if still pending, hold cutover.
- The S12 preflight verified all four private issue pools #1–5 (weighted 80). The operational img12 in7 gallery and allv2–6 live redirects resolved to in7 assets after the approved starter copy through stash2 and a separately authorized incoming batch. Do not extend the starter cutoff just because later folders are now present.

## 3. Seed issue repositories and image repo

Create only the approved number of clean **open GitHub issues**, not pull requests, one-by-one only if missing. The actual stash11 rollout created five open starter issues #1–5 in each of the five repos. Re-read actual issue lists, title/body and state after creation; reconcile interrupted/uncertain operations before retrying. Do not create new issues on a rerun if the intended numbered slots already exist.

Do not populate early issues with arbitrary or private historical material without the owner's direction. Ordinary authorized content reposts must retain the actual substantive source text in the issue body; a Parent link is provenance only, not a substitute for the requested content. If a source cannot safely or accurately be copied, hold it and report the blocker rather than silently creating a link-only stand-in. When the owner later authorized seed population, the S11 procedure selected existing matching-variant older source links and populated existing seed issue bodies with only canonical links, preserving the titles. Base #1 was intentionally left alone in that operation; 19 existing issue edits were verified. Treat this as an optional, separately authorized procedure, not a necessary condition for every future family. Open each source only as needed; do not copy signed attachment links, credentials or private bodies.

Compare pinned issue behavior with the corresponding template: the historical base S11 #1 pin was missing versus its predecessor and was reported as a mismatch; variants were unpinned. Do not claim the base pin was applied without verifying; pin only the appropriate approved issue if requested.

## 4. Build imgN branch and file hierarchy

Proven img11 baseline: default branch `main`, image/gallery branches `in` and `in7`. The source img10 also used these three refs. For imgN verify the actual predecessor refs before proceeding. **Operational priority: in7 is the branch that matters for the gallery.** After creating minimal `main`, create/assemble and verify the complete `in7` tree first (or create it from `in` only if that is the verified branch ancestry and does not delay deployment). `in` is a secondary scaffold, not a Pages source. Never report the gallery as working just because `main` or `in` exists, a navigation issue contains a URL, or files were committed. Configure Pages to `in7` at `/` and wait for actual successful deployment and live `all.html` redirects. Finish secondary branch mirroring afterward if needed. In the original layout, `in` was a basic site skeleton with the first folder, `in7` was the operational uploader/site branch with two initial folders.

```text
imgN/
  main
    README.md                         # minimal; use correct repository name
  in
    README.md
    all.html
    allv1.html ... allv6.html
    index.html
    browser.html
    common/
      random-utils.js
    files.json
    repos.json
    all.json
    files/
      stash/
        <approved initial images>
  in7
    README.md
    all.html
    allv1.html ... allv6.html
    index.html
    browser.html
    common/
      random-utils.js
    files.json
    repos.json
    all.json
    files/
      stash/
        <approved initial images>
      stash2/
        <approved second initial images>
    incoming/
      .gitkeep                       # zero-byte placeholder
    .github/
      workflows/
        organize-uploads.yml          # existing verified predecessor workflow
```

This is a clean baseline, not an instruction to copy the hundreds or thousands of later archive files. **Starter cutoff:** the owner explicitly ordered for S12 to replicate only through `img11/files/stash2` (inclusive of `files/stash` and `files/stash2`); disregard `stash3` and every later folder. For future families confirm the approved starter cutoff and exact images first. Unless separately approved, use only this two-folder starter pattern and preserve original names; do not copy the complete previous gallery, historical generated config or archive images. Any later user-requested image replacement that preserves filenames is a separate operation, not a reason to copy more folders. In the verified S11 example `files/stash/` had two authorized screenshots; `files/stash2/` held two starter images. Use only appropriate approved starter files. Copy the site files and shared JS exactly where appropriate; preserve selection formulas and behavior. Search for predecessor owner/repo names, branch names, GitHub Pages host, raw/image/blob URLs and upload links. Change only references that should point to the new destination. For example the operational picker URLs resolve to `https://github.com/IMAGE_OWNER/imgN/blob/in7/files/`; use the actual approved branch. Check README name and site title so no stale img10 identity remains unintentionally.

Rebuild indexes from actual files rather than copying stale metadata:

- `files.json`: paths relative to `files/`, keyed/structured exactly like the current organizer/template expects; include only actual image files in the approved numbered folders. Preserve ordering/naming format; do not include .gitkeep or an unindexed incoming file.
- `repos.json` and `all.json.repositories`: only actual starter stash folders, correct IMAGE_OWNER, `images: true`, `issueStartNumber: 1`, `issueEndNumber` equal to the actual number of files in that folder. Initial S11 had two entries each on in7; in needs only its actual first folder. Preserve all existing selector fields, formulas and scheduler-max. No fabricated file counts.
- Verify all JSON parses, no duplicate keys, and every path/reference exists on the correct branch. Check the root HTML and JS for stale OWNER/OLD_N literals and broken relative resources. Never change the randomizer logic to fix provisioning.

The verified initial img11 baseline commit is [9b64aadc](https://github.com/sktoushi/img11/commit/9b64aadcac7398f7c1bd4911a9a229b636a50b72). [Initial comparison against main](https://github.com/sktoushi/img11/compare/main...9b64aadcac7398f7c1bd4911a9a229b636a50b72) illustrates the scaffold, not a license to clone its photos.

### 4a. Inherit the corrected image randomizer (Dec 30, 2026 onward)

The initial img11 scaffold above is **not** the recommended randomizer-code snapshot anymore. Use the latest verified **operational** predecessor revision, checking that it includes at least the seven-page correction in [70402b4](https://github.com/sktoushi/img11/commit/70402b405bffd29ace1830d56a0ec8c237d37a3b), successfully deployed at [17a4643](https://github.com/sktoushi/img11/commit/17a4643c2f595758ea5194d703b7ff660b3c6914). Later [384158b](https://github.com/sktoushi/img11/commit/384158ba41decec9a336bf1dcf802be2fe9419d0) deployed the next image batch with the updated inventory. Read all seven source files from the intended operational branch and port the corrected code to the corresponding new imgN pages; use the corrected versions also for any other **intended active** gallery branch, while preserving its own branch-specific destination. Do not copy old img10 scripts or the initial pre-fix img11 scripts solely because they are a convenient clean scaffold.

The observed failure mechanism: allv4–6 could indefinitely reuse a stale IndexedDB inventory, including a one-image inventory. An img11 simulation using that stale singleton reproduced excessive selection of a particular photo, while actual device state was not independently observed. The correction deliberately preserves some familiarity rather than making every pick independent.

Preserve these code invariants when retargeting **all.html and allv1.html through allv6.html**, including optional scoped variants, fallback paths and modals:

- Keep `all.html` routing evenly across the six versions with `crypto.getRandomValues`; do not collapse the variants to one uniform algorithm. Preserve each variant's existing formulas, time-aware weights, Deja Vu/SRS behavior, modal timing and Save & Continue semantics.
- Refresh the actual `all.json` and `files.json` on a new draw using `cache: "no-store"`. In v4–6 the paired inventory fetch is memoized only within the current page; a versioned timestamped IndexedDB cache is fallback-only on a failed network fetch and expires after 3,600,000 ms (one hour). Reject empty, invalid, expired or foreign-family cached inventories. Never make an old unversioned config the authoritative source, and do not require the user to clear their browser data.
- Keep stable candidate identity by the correct canonical owner/repo/branch/file URL or normalized path, not mutable array position. Reconcile legacy positional history with its stored URL list; discard unmappable legacy counts, rather than attributing them to the wrong image when inventory ordering changes. Preserve URL-keyed v3/v6 history and ensure no accidental multiplication of noise/weights.
- Maintain a **single shared recent-history key per image family** across all seven pages. Exclude the previous three selected paths whenever eligible alternatives exist. Maintain up to 12 recent paths, with a 10% intentionally familiar-return lane choosing older eligible positions 4–12 when available; otherwise use the original adjusted weights. With a small inventory relax the cooldown only as necessary; an explicitly scoped singleton (e.g. a one-image stash folder) must still return that one image deterministically. Keep filters such as `?stash=stash3` scoped; never widen them merely to force variety.
- **Namespace storage for the new family:** GitHub Pages repos under the same account share an origin, and localStorage/IndexedDB are origin-scoped, not folder-scoped. Replace the shared `img11_recent_paths_v2` key with `imgN_recent_paths_v2` (actual N), and give every variant's legacy/positional memory key, `DB_NAME`, `NS`, config store/cache, and SRS/MEM key an unambiguous repository-family namespace. Some predecessor names are opaque (e.g. `repo_randomizer_memory_*`, `repoRandomizerDB_*`, `rrx_*`); a search for literal `img11` alone is insufficient. Inspect all storage declarations and their read/write sites, including shared scripts. Preserve per-variant separation, the intentional family-wide recent history, and the stored-record schema; avoid resetting the active predecessor's history or changing its code. New family caches must not read another repo's state, even if the new gallery shares its hostname. Validate cached identity/URLs and stale-cache expiry before fallback.
- Retarget every embedded image URL, JS identifier, storage prefix and config reference to verified new OWNER/imgN/BRANCH, without copying old images, old indexed lists, unrelated data, or old gallery URLs. Use a precise source/target diff; preserve logic outside identity and initial inventory wiring.

**Regression gates for the new family before activation:**

1. Parse all seven HTML scripts; test all entrypoints against actual generated inventory. Validate each redirect against its exact target owner/repo/branch/path, both unscoped and explicitly stash-scoped.
2. Seed representative simulations (including multi-image and singleton scopes) and exercise all six variant routes with their own preserved weights. Verify all eligible identities remain reachable in a representative large draw sample, no path is selected inside the previous-three window when alternatives exist, and older familiarity returns occur without one item dominating. Do not require statistically uniform outcomes from intrinsically weighted variants.
3. Reorder inventory and introduce a new image while historical memory exists. Verify a newly uploaded file is eligible without cache clearing, old counts follow paths instead of array indices, and a stale singleton does not lock the picker. Test fresh fetch, network fallback within one hour, expired fallback, bad/mismatched cache, unavailable IndexedDB/localStorage and a named singleton stash.
4. Test two imgN repositories under the same Pages origin in the same browser profile with distinct storage namespaces; neither loads the other family's cache or history. Copying the predecessor's opaque DB names unchanged fails this gate.
5. Verify modal flows and timeout/direct-fallback redirects, mobile layout and existing dark initial background, and smoke-test the actual deployed Pages endpoints. Keep the original pre-fix snapshot for rollback comparison only, not as a substitute for verification.

Historical verification of img11 fix: 10,000 simulated draws over 145 actual eligible images, all 145 appeared, repeated target 0.69% versus 50.31% in the simulated stale-singleton baseline, zero repeats in the preceding-three window. Two live draws reached different stash folders. These are observed results of that test, not an obligation to reproduce precisely the same percentage in a future inventory or a claim of the owner's device state.

For subsequent ordinary image batches use [img-new-skill.md](img-new-skill.md) (command `imgN new <keyword>`). That workflow intentionally does not change randomizer code, settings, or registry membership.


## 5. Reproduce organizer and configure GitHub Pages

For in7 copy the currently verified predecessor's `.github/workflows/organize-uploads.yml` as a template. The img11 rollout used the same organizer logic as img10, including:

- Push trigger on in7 and a guard against reprocessing github-actions[bot] pushes.
- Workflow-scoped `permissions: contents: write` and dependencies including pngquant, jpegoptim, webp, ImageMagick and jq.
- Ignore incoming/.gitkeep; move a **real nonempty** new batch from incoming into the next unused `files/stashN` folder; optimize the new photos; regenerate files.json, repos.json and all.json from the actual files. Never create a phantom empty stash when an ordinary configuration/HTML/workflow push has no incoming assets; omit empty folders from repos.json and all.json. The img12 first organizer run exposed this edge case: only four files in stash and stash2, but a zero-count stash3 config. The minimal tested [img12 organizer correction](https://github.com/sktoushi/img12/commit/fdf0bac55c5f644ff682e47835c38556d1089f4b) skips moving/optimizing on an empty incoming batch, still ensures incoming/.gitkeep, and omits zero-count folders. Verify no-input run preserves actual two initial folders and counts 2/2; verify next real incoming upload creates stash3 normally. Prefer this corrected current predecessor workflow for later img families. Do not manually change the generated indexes just to simulate a successful upload.
- The existing upstream template uses a commit amendment and `git push --force-with-lease` for the organizer's own commit. Preserve this already-approved behavior only if still the verified template; it is not authorization for a human/agent to force-push. Review its scope and check bot permissions/branch rules before enabling. Never add an unrestricted workflow token or print credentials.

Verify the exact target branch contains the workflow, placeholder and correct source folder. Settings → Actions → General: permitted actions and workflow permissions must allow the verified organizer to run. Verify actual Actions status; leave existing workflows alone. Test image upload only if the owner authorizes a real photo batch: an upload is not a no-op because the organizer consumes the next numbered folder. Verify the commit with all exact incoming paths and author, then the organizer's resulting branch/state, next stash folder, image count and index entries. If a run fails, preserve input files and reconcile actual state before retrying; do not duplicate the batch.

Settings → Pages: Deploy from a branch, select `in7` and root `/`; Save. Verify HTTPS enforcement when available, a successful Pages build/deploy, and actual live gallery `https://IMAGE_OWNER.github.io/imgN/all.html` plus `index.html`, variants and image URLs. Confirm it is the intended new gallery, not the predecessor. The verified img11 endpoint is [img11/all.html](https://sktoushi.github.io/img11/all.html).

Only mark the gallery available after the successful operational Pages build and live smoke test. If reserving starter issue #1 before deployment is necessary, its URL is pending and must not be presented as working. In the image repo, create or update the approved existing #1 issue to advertise the verified gallery and upload form (do not create an extra issue if #1 exists):

Title: `https://IMAGE_OWNER.github.io/imgN/all.html`

Body:
```markdown
# https://IMAGE_OWNER.github.io/imgN/all.html

## https://github.com/IMAGE_OWNER/imgN/upload/in7/incoming
```

Pin the intended image repo #1 and verify both links, correct branch and pin. Leave the other approved starter slots as intended. Public repo issue bodies must not contain private issue content or credentials.

## 6. Register and activate the family only with explicit approval

The existing [increment-stash skill](stash-increment-skill.md) contains the precise JSON presets and six-file registration procedure. Do not execute legacy increment scripts, overwrite formulas, replace customized files or change unrelated JSON/CSV config. Register the imgN entry separately from issue ranges: image picker registration can go live independently only with authorization; a mapping in the live config immediately makes it eligible in v10.

Before editing live su, verify the active posting route, current capacity, exact registry branch SHA, and live Pages configuration. Create a dated backup branch of the exact current `in` head and verify its SHA. Create an isolated review branch from that same base; for example `stashN-upgrade-YYYYMMDD`. Prepare the changes there and use a pull request targeting `in`. Do not switch active posting or clear cap holds on the basis of a proposed PR. Never overwrite an existing backup, force-push live registry, or discard concurrent changes.

The exact registration set from the companion skill includes:

1. `config/all.json`: membership in repositories (base), repositories2x (base+x2), repositories3x (base+x2+x3), repositories10x (base+x2+x3+x10). Each actual endpoint is unweighted and consistent across presets. Preserve existing probability booster unless owner requests a change, base-only images flag, repository ages metadata, and unrelated entries. Verify the live schema, not an assumed historical version. Under `imageRepositories` add `imgN: {"username":"IMAGE_OWNER","stash":"stashN"}` only if the approved gallery Pages endpoint is live.
2. `config/allrecent.json` and `config/allrecent100.json`: base registration with actual verified issueStartNumber/endNumber (check the live picker consumes the intended config). Do not put new issue numbers in a range that doesn't exist.
3. `config/values.json`: string-valued base progress scaffold, whole-token progress formula term exactly once, recent5Settings CSV reference exactly once. Verify referenced `skyway-stashN.csv` actually exists before calling the CSV feed operational; a reference does not create the file. Existing scaffold defaults are not real issue counts.
4. Root `ISSUE_OWNER-stashN.html`: copy the existing issue redirect, preserve ?max= inclusive selection and invalid-input behavior, verify exact GitHub destination.
5. Root `stashN-images.html`: adapt the common template to the correct actual stash repo owner/branch and authorized image paths; preserve the empty-list fallback and refresh behavior. This is separate from imgN's Pages picker.

The actual Dec22 S11 cutover also included an isolated **one-time** change to `config/allconfigurator-wrapper.html` for rollover counter isolation. Do not reapply that migration routinely or reset legacy counts. Determine if the current code already isolates each new family; only change it if a demonstrated bug and separate authorization justify it. Test new-family counters plus old counters and migration cases without touching existing selector formulas.

Verify new repo access and real issue lists again just before merge. With five actual issues in each variant, original weighted capacity is:

```text
base + (2 × x2) + (3 × x3) + (10 × x10)
= 5 + (2×5) + (3×5) + (10×5) = 80/4500
```

Use the **current** audited formula/cap and actual open+closed issues excluding PRs (including verified offsets as applicable). Do not multiply the JSON `issueEndNumber` values themselves. Reconcile gaps, PR-number collisions, and late issue creations; if randomizers select ranges, never mark non-existent numbers as live. Close the outgoing family at the exact approved cap where possible: verify actual counts in all four repositories, calculate remaining weighted headroom before each write, stop at 4500 and put writes on hold. Do not infer counts from stale registry values, fill with invented material, or exceed the cap to fit a multiplier. If exact capacity cannot be reached using eligible material, hold and ask rather than manufacturing entries. Preserve queues and final verified outgoing endpoints consistently across the three registry JSON files. The S12 cutover preflight verified S11 at 2828 + 703×2 + 72×3 + 5×10 = 4500, and S12 at 80/4500. Earlier rollouts differed; never reuse those counts as a current range.

## 7. Test, cut over, and report

Before merge, parse JSON, reject duplicate keys, verify exact diff and ownership/ranges, check all changed HTML syntax, smoke-test ?max=1 and invalid/max input, image fallback and Pages URLs, all variants, configurator and recent pickers. Test old families and unchanged behavior with seeded selection/simulation where feasible, and verify no hidden changes to algorithms, formulas, time weights, CSV, workflow files or unrelated pages. If no activation approval has been given, stop at the tested review branch; share the PR/diff and pending checklist.

Once the owner explicitly authorizes activation and required gates pass:

1. Recheck the exact current `in` head, original blob SHAs and review diff immediately before merging. An older draft may be stale or conflicting: transplant only its approved additive changes onto a fresh branch from current `in`, preserve intervening work and final outgoing ranges, and open a replacement review rather than merging a stale draft blindly. Verify every staged changed blob against the locally tested content. Preserve both entrypoint pages' current mobile styling and prior behavior. Merge the reviewed changes into `in` without losing unrelated concurrent fixes. Verify commit SHA and exact changed files. Check deployed Pages build success.
2. Verify the actual deployed registry's new entries, actual issue and image redirects (including highest variant, v10 image picker opening imgN's gallery and v9 issue variant selection), configurator counts and absence of inherited counters, and old families still working. Do not mark missing CSV/feeds operational.
3. Verify the live posting destination is the new **authorized** private base and corresponding variant repos; correct identity, private audience and current weighted range before writes. Only then update posting workflows/routes that the owner approved, release cap hold for the new family, and preserve the schedules, cursors, pending queues and old stash closure. Reconcile any backlog using the companion skill; never duplicate a source pair or restart unrelated workflows.
4. Report the five repo links, branch SHAs, issue counts per variant, weighted cap, image Pages/gallery and upload paths, workflow/settings parity, backup/review branch, merged commit/PR and explicitly unresolved mismatches. Always provide actual commit links.

Historical rollout evidence: [S11 registration review PR #4](https://github.com/sktoushi/su/pull/4), [S11 activation merge 19b855df](https://github.com/sktoushi/su/commit/19b855df43d18888e95a058db43d237c8358c300). Backup branch `in-20261222` was created from SHA `9bf9f5c2f6f85103a982f48e96ca1a42adf6ee74`; review branch `stash11-upgrade-20261222`. Seven files changed at activation (the registration set plus the one-time counter isolation); verification exercised 5,058 selections and 11 migration cases, confirmed the old and new live Pages, v9 actual x10, all four initial counts at five, and no inherited counters. The skyway CSV reference existed but the file was absent and reported as a separate non-blocking gap. Only then was the authorized hold released.

## 8. Idempotency, failure recovery, and rollback

At every write, read current state and compare the intended exact diff. Existing correct repos, branches, settings, seed issues, registry entries, labels, pins and files are **no-ops**, not reasons for duplicate creation. Keep a private checkpoint of pending/verified steps with stable IDs, SHAs, counts and links; no secrets or private raw content.

If a step fails, do not guess that it succeeded. Reconcile actual issues, branch refs, workflow logs and deployed content; stop on permission errors. If Pages or registry smoke tests fail after merge, hold new posting and repair or revert only the approved rollout changes, using the recorded backup SHA as a comparison reference, not a destructive reset. Preserve later unrelated commits and existing wiki/issues/image archives. A rollback or routing change after cutover must be explicitly approved where it changes live behavior. Never delete source repositories, alter permissions, force-push, erase history, mask a broken dependency with fabricated counts, or create another family as a workaround.

### Final checklist

- [ ] All five exact repositories exist under approved owner(s), correct visibility.
- [ ] Each matching source branch/default branch and clean template tree confirmed; target branch SHA/settings/templates/labels checked.
- [ ] Private issue repo audiences match approved roster; image visibility and write access verified; invites accepted.
- [ ] Actual starter issue counts, states and pins verified; no duplicate seeds.
- [ ] Operational `in7` populated first; only approved starter folders through the inclusive cutoff copied, no phantom zero-count folders, accurate three generated indexes, incoming and organizer. Minimal `main` and secondary `in` mirrored without claiming they serve the gallery.
- [ ] All seven corrected randomizer pages inherited from current operational predecessor; family-specific storage keys, fresh inventory, bounded familiarity, small scope/fallback behavior and cross-family isolation regression verified.
- [ ] Pages source `in7` and `/ (root)` saved, HTTPS enforced, successful latest deployment and actual live `all.html` redirects reach the intended in7 images; gallery and upload links work, issue #1 pinned, organizer verified or explicitly pending. Never call the gallery ready until these checks succeed.
- [ ] Registry backup and review branch; exact allowed config/redirect diff; range and weighted cap actual; no missing dependencies treated as live.
- [ ] Explicit cutover approval, merge and deployed function verified before releasing hold; old route/history/workflows preserved.
- [ ] User receives links and remaining blockers. If user requested provisioning only, leave rollout staged and do not activate.
