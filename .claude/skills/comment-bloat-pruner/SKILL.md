---
name: comment-bloat-pruner
description: Audit a repository's comments, delete pure noise, and surface comments that excuse shortcuts or technical debt. Use when asked to prune, audit or clean up code comments, or to find TODO/HACK/suppression debt.
---

# Comment Bloat Pruner

Audit a repository's comments, delete pure noise, and surface comments that excuse shortcuts or technical debt. The governing rule: **comments explain *why*, not *what*.** Never make the code look cleaner than it is.

## Hard Rules

1. **Never delete a debt comment without fixing the debt.** Removing `// TODO: handle null` while leaving the null path unhandled hides a bug. Fix it or leave it flagged.
2. **Never strip comments with line-based regex** (`s|//.*||`, `sed`, etc.). It corrupts URLs, regex literals, and strings. Edit each comment in context, or use an AST/tokenizer-aware tool.
3. **Never remove a suppression directive** (`@ts-ignore`, `# type: ignore`, `eslint-disable`, `#[allow(...)]`, `nolint`) unless you also fix the error it hides. If removal surfaces an error you can't fix in scope, restore the directive and flag it.
4. **Change comments only.** Apart from deliberate debt fixes, no logic, formatting, or blank-line changes. Keep diffs reviewable.
5. **Report before editing** unless the user explicitly asked for immediate edits.

## Scope

- Enumerate files with `git ls-files`, limited to the path the user named (default: whole repo).
- Exclude: `node_modules/`, `vendor/`, `dist/`, `build/`, `out/`, `target/`, `.next/`, `*.min.*`, lockfiles, generated files (look for `@generated` / `DO NOT EDIT` headers), snapshots, fixtures, and third-party code copied into the repo.
- Docstrings / JSDoc / GoDoc are in scope **only** for stale or contradictory claims; otherwise leave them.

## Classification

Put every comment into exactly one bucket.

### A. Debt & Lazy-Shortcut Comments → fix or flag, never silently delete

| Pattern | Examples |
|---|---|
| Scope-dodging excuses | `// For simplicity, we assume...`, `// Edge cases handled later`, `// Assuming valid input`, `// Skipping validation for now` |
| Unjustified suppressions | `@ts-ignore`, `@ts-expect-error`, `# type: ignore`, `eslint-disable`, `#[allow(...)]` with no linked upstream issue or concrete constraint |
| Swallowed errors | Empty `catch` / `except: pass` with `// Ignore errors` or no comment at all |
| Deferred TODO/FIXME/HACK | `// TODO: handle error`, `// FIXME: race condition`, `// HACK: temporary workaround` |
| Truncation & stub markers | `// ... existing code ...`, `// rest of implementation unchanged`, `// implement logic here` — check whether real code is actually missing |
| Hardcoding excuses | `// Hardcoded for now`, `// Arbitrary timeout` |
| Stale / contradictory | Comment claims behavior the code below doesn't have |

For each A item, choose one remediation:
- **Fix** — when the correct fix is local, low-risk, and testable (add validation, handle the error, replace `any` with a real type). Then remove the excuse comment.
- **Correct** — for stale comments, rewrite the comment to match the code (or fix the code if the comment states the intended behavior and the code is wrong — flag this, don't guess).
- **Flag** — anything touching auth, security, concurrency, data migrations, public APIs, or cross-module design. Leave the comment and code in place and list it in the report.

### B. Pure Bloat → delete

- **Syntax narration:** `// Increment counter` above `count += 1`; `// Return the result` above `return result`.
- **Edit-history chatter:** `// Updated to fix bug #123`, `// Added null check`, `// Refactored for clarity`. Git holds history.
- **Commented-out code:** dead implementations, unused imports, debug logging. Exceptions: code examples inside docs/docstrings, and config templates meant to be uncommented by users.
- **Closing-brace labels & banners:** `} // end if`, `// ===== HELPERS =====`.

### C. Keep

- Non-obvious *why*: business rules, protocol quirks, performance constraints, links to upstream issues.
- Public API docs that state contracts, invariants, or side effects beyond the signature.
- Directives with a concrete justification; build tags; license headers.
- Concise explanations of non-trivial regexes, bitmasks, or formulas.

**When unsure between B and C, keep it.** When unsure between A and B, treat it as A.

## Workflow

1. **Baseline.** Record the repo's formatter, linter, type-checker, and test commands (from `package.json`, `Makefile`, `pyproject.toml`, CI config, etc.) and run them. Note pre-existing failures so you don't attribute them to your changes.
2. **Audit (dry run).** Scan in-scope files and classify every comment. Make no edits.
3. **Report.** Output the report (format below). Stop and wait for approval unless immediate edits were requested.
4. **Prune bloat (B).** Delete confirmed bloat. Remove the whole comment line when it stands alone; don't leave stray blank lines or trailing whitespace.
5. **Remediate debt (A).** Apply the Fix/Correct items. Add or update tests for every behavioral fix. Leave Flag items untouched.
6. **Verify.** Rerun the baseline commands. New failures must be fixed or the change reverted. Review `git diff` to confirm only intended lines changed.
7. **Commit separately** (if committing is in scope): one commit for bloat removal (comments only), and one commit per debt fix or small group of related fixes, so each can be reviewed or reverted on its own.

## Report Format

```
## Summary
Files scanned: N | Bloat: N | Debt: N (fix N / correct N / flag N) | Kept: N

## Debt & Lazy-Shortcut Comments
| Location | Comment | Problem | Remediation |
|---|---|---|---|
| src/api/user.ts:42 | // Assuming valid input | No validation on request body | Fix: add schema validation + test |
| src/auth/session.ts:88 | // HACK: skip expiry check | Auth bypass | Flag: needs owner review |

## Bloat (to delete)
| Location | Comment | Category |
|---|---|---|
| src/utils/math.ts:12 | // Increment counter | Syntax narration |

## Verification
Baseline: <commands + pre-existing failures>
After: <results>
```

For large repos, group the bloat table by file and summarize counts; list every debt item individually.

## Stop and Ask When

- A fix would change public API behavior or require a design decision.
- A truncation marker (`// ... existing code ...`) indicates code is genuinely missing and you can't reconstruct it from git history.
- Removing a suppression surfaces more than a handful of errors.
- Tests were already failing in the area you'd need to change.
