---
name: stash-split1
description: Split an explicitly supplied source into coherent private stash issues with the exact original followed by a faithful Tagalog translation in each issue.
---

# split1 — Original excerpt + Tagalog translation

Invoke with case-insensitive `split1` and a source (issue URL, supplied text, or explicitly specified recent response). Honor the explicitly specified stash family and multiplier; otherwise use the largest currently active family, never a provisioned but inactive family. Verify owner, destination and private visibility. For example, `S12x2 split1 <issue URL>` creates one issue per section in stash12x2. Each split is one issue, not a separate issue for each language.

1. Read the complete authorized source, preserving exact substantive text, Markdown, headings, examples, tables, and safe source links. Do not copy expiring signed URLs, credentials, or restricted information. Recurring decorative issue-template images are not substantive excerpts.
2. Split at meaningful conceptual boundaries, one substantive idea per issue where practicable, keeping original order. Exact concatenation of original chunks must account for the full substantive source; do not silently summarize, omit, adapt or invent content.
3. Give each issue a descriptive title and the following body structure:

```markdown
## Part 1 — Original

[Exact original excerpt, including formatting]

## Part 2 — Tagalog

[Complete faithful Tagalog equivalent of that same excerpt, including examples, tables, qualifications, and nuances]

Parent: [original source URL]
```

Translate faithfully, not as a new explanation or a summary. Keep technical terminology, names, formulas and URLs where translating them would distort the meaning. Preserve a safe clickable Parent source link; never create a public ChatGPT share link. For user-supplied text with no source URL, do not fabricate one.

4. Before each submission, verify destination, title, exact original and full translation coverage. Read back each created issue; reconcile uncertain submissions rather than blindly retrying. Report actual issue links and unresolved sections. Respect the existing weighted cap and registry refresh rules.
5. `split1` does **not** imply adding issues to a randomizer. Randomizer additions are a separate ordinary Dot request, executed only when explicitly requested. Do not modify unrelated workflows or repositories.
