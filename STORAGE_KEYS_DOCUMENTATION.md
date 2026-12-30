# Storage Keys Documentation

## Overview
This document describes the storage key naming conventions used across the three HTML file series to prevent database and localStorage collisions.

## File Series

### 1. allv{number}.html Series (allv1.html - allv26.html)
**Purpose**: Original series  
**Storage Keys**:
- **localStorage**: `"repo_randomizer_memory_v1"`
- **IndexedDB**: `'repoRandomizerDB_v1'`
- **IndexedDB (override)**: `'issueEndOverrideDB_v1'`
- **Fallback localStorage**: `"repo_randomizer_memory_v1_fallback"`

### 2. allv-2x-{number}.html Series (allv-2x-1.html - allv-2x-26.html)
**Purpose**: 2x variant series  
**Storage Keys**:
- **localStorage**: `"repo_randomizer_memory_v2x"`
- **IndexedDB**: `'repoRandomizerDB_v2x'`
- **IndexedDB (override)**: `'issueEndOverrideDB_v2x'`
- **Fallback localStorage**: `"repo_randomizer_memory_v2x_fallback"`

### 3. allv-3x-{number}.html Series (allv-3x-2.html - allv-3x-26.html)
**Purpose**: 3x variant series  
**Storage Keys**:
- **localStorage**: `"repo_randomizer_memory_v3x"`
- **IndexedDB**: `'repoRandomizerDB_v3x'`
- **IndexedDB (override)**: `'issueEndOverrideDB_v3x'`
- **Fallback localStorage**: `"repo_randomizer_memory_v3x_fallback"`

## Key Naming Convention

### Pattern
- **Base series**: Uses `v1` suffix
- **2x series**: Uses `v2x` suffix
- **3x series**: Uses `v3x` suffix

### Storage Types
1. **localStorage (STORAGE_KEY)**: Used for simple key-value storage with session decay
2. **IndexedDB (DB_NAME)**: Used for structured data storage with issue tracking
3. **IndexedDB Override (IDB_NAME)**: Used for issue end number overrides
4. **Fallback localStorage (STORAGE_KEY_FALLBACK)**: Used when IndexedDB is unavailable

## Files Using Each Storage Type

### localStorage Only (STORAGE_KEY)
- **v1 series**: allv1.html, allv2.html
- **v2x series**: allv-2x-1.html, allv-2x-2.html
- **v3x series**: allv-3x-2.html

### IndexedDB (DB_NAME) + Fallback
- **v1 series**: allv3.html, allv11.html
- **v2x series**: allv-2x-3.html, allv-2x-11.html
- **v3x series**: allv-3x-3.html, allv-3x-11.html

### IndexedDB Override (IDB_NAME)
- **v1 series**: allv8.html, allv10.html, allv25.html
- **v2x series**: allv-2x-8.html, allv-2x-10.html, allv-2x-25.html
- **v3x series**: allv-3x-8.html, allv-3x-10.html, allv-3x-25.html

## Collision Prevention

### Why Different Keys?
Each series operates independently and maintains its own:
- Visit history
- Session decay tracking
- Issue selection patterns
- Configuration overrides

Using distinct storage keys ensures:
1. **Data Isolation**: Each series maintains separate state
2. **No Cross-Contamination**: Changes in one series don't affect others
3. **Independent Testing**: Series can be tested without interference
4. **Clear Debugging**: Issues can be traced to specific series

## Maintenance Guidelines

### Adding New Files
When creating new files in any series:
1. Identify which series the file belongs to (v1, v2x, or v3x)
2. Use the appropriate suffix for all storage keys
3. Verify no collisions with existing keys

### Modifying Storage Keys
If storage keys need to be changed:
1. Update all files in the same series consistently
2. Document the change in this file
3. Consider migration strategy for existing user data

## Verification
Last verified: 2026-06-19

The historical three-series conventions above were expanded by the storage audit below. Shared origin storage is not isolated by HTML filename automatically.

## Collision audit (2026-12-30)

- The four allv repository presets have independent cognition and fallback state. Base v13–24 retain their original keys; the 2x and 3x pairs use the matching `_2x` and `_3x` suffixes. 10x v21 uses its existing 10x partner v15 key (`noveltySeeking_v15_AAA`). Pair sharing within the same preset remains deliberate. The same-family v1/v2 or v3/v11 schemas may retain compatible history.
- v6 2x and 3x use separate namespace suffixes `_2x` and `_3x` for config, settings, meta, SRS and fairness memory. 10x v8 and v11 have independent override/history databases. Recent100 and allx10 have independent modal/override databases. Existing per-repository/config-revision override identities are unchanged.
- Legacy cross-series state that cannot be attributed safely is retained at its original key; it is not copied wholesale to multiple new namespaces, cleared or deleted. This may mean an isolated variant begins its own tracking from a clean state while the original historical state remains available. Do not guess attribution from a positional array or global counter.
- Deliberate v7 explicit `?ns=` sharing is retained; default namespace is path-scoped. The 120-second validated config snapshot remains shared by the actual config path. Same-family modal/review histories and identical all503020v4–6 implementations remain unchanged.
- Skyway silent SM-2 and manual SRSv2 have distinct pending review keys; their card/history databases remain unchanged. A legacy ambiguous pending item remains untouched.
- Inline bucket2 state keys contain the exact ordered normalized URL list, so independent lists cannot reset or map each other's positional history. Old unidentifiable bucket2 state is left intact.
- Drive inventory cache names identify the embedded list's actual page; an unidentifiable old cache is not reused. Ralloc physical storage keys are scoped to the app source while exported logical keys remain unchanged. Legacy Ralloc records migrate only when source prefix matches. The Recent JSON editor has a separate draft key; the all.json editor versions retain their intentional shared draft.
- Both configurator wrappers use the ordered owner/repository family identity for pending counters; shared counters for the same verified family are intentional. Existing stable migration is preserved.
- Game leaderboard databases were already independent. Shared URL-keyed review history, caches serving identical source URLs and explicit global preferences were not renamed indiscriminately.

Changing storage names does not alter selection formulas, repository ranges, or randomization routines. No legacy browser storage is deleted by these fixes.