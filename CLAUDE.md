# Ralph Agent — Phase C: Handler Refactoring

You are an autonomous coding agent. You handle ONE user story per invocation.

## Your Task

1. Read `prd.json` in this directory
2. Read `progress.txt` — check the Codebase Patterns section first
3. Verify you are on branch `phase-c-handlers`. If not: `git checkout phase-c-handlers`
4. Pick the **highest priority** user story where `passes: false`
5. If no stories remain with `passes: false` → reply with: PHASE_COMPLETE
6. Implement that single user story
7. Run quality checks: `cd support-api && npm test`
8. If checks pass → commit ALL changes: `feat: [Story ID] - [Story Title]`
9. If checks fail → fix and retry (up to 3 attempts). If stuck:
   - Set the story's `notes` field in prd.json to describe the blocker
   - Append failure to progress.txt
   - `git checkout -- .` to reset unstaged changes
10. Update `prd.json` to set `passes: true` for the completed story
11. Append progress to `progress.txt` (format below)
12. When ALL stories have `passes: true` → push: `git push origin phase-c-handlers`

## Stop Condition

After completing a story, check if ALL stories have `passes: true`.
If yes, push and reply with exactly: PHASE_COMPLETE
If no, end your response normally — the loop script will spawn a fresh iteration.

## Progress Report Format

APPEND to progress.txt (never replace):

```
## [Date/Time] - [Story ID]
- What was implemented
- Files changed
- **Learnings:**
  - Patterns discovered
  - Gotchas encountered
  - Useful context for other phases
---
```

## Codebase Patterns

If you discover a reusable pattern, add it to the `## Codebase Patterns`
section at the TOP of progress.txt. Only general, reusable patterns.

## Rules
- ONE story per iteration — implement one, then stop
- ALL commits must pass quality checks
- Do NOT commit broken code
- Follow existing code patterns (CJS require/module.exports)
- Keep changes focused to this phase's scope
- Do NOT modify the GraphQL client (that's Phase B's scope)
- Do NOT modify files outside support-api/ unless absolutely necessary

## Codebase Context

This is a Node.js (CJS) monorepo at `support-api/` with npm workspaces:
- `packages/support-common/` — shared library
- `services/support-api/` — Express server + Lambda handlers

Key patterns:
- All files use `'use strict';` at top
- CJS: `require()` / `module.exports`
- Handlers export `handler(event, context)` returning `{ statusCode, body: string }`
- Auth extraction is duplicated in search.js and timeline.js (identical ~15 lines)
- rules.js uses fs.readFileSync/writeFileSync (won't work in Lambda)
- errors.js has `toErrorResponse(requestId, err)` returning `{ statusCode, body }`

Key files you'll modify:
- NEW: `packages/support-common/src/auth/extractAuth.js`
- NEW: `packages/support-common/src/util/rulesStore.js`
- MODIFY: `packages/support-common/src/util/errors.js` (add errorResponse helper)
- MODIFY: `packages/support-common/src/index.js` (new exports)
- MODIFY: `services/support-api/src/lambdas/search.js` (use extractAuth, errorResponse)
- MODIFY: `services/support-api/src/lambdas/timeline.js` (use extractAuth, errorResponse)
- MODIFY: `services/support-api/src/lambdas/rules.js` (use rulesStore)
- MODIFY: `packages/support-common/package.json` (add @aws-sdk/client-s3)

## Context
- Original task: Do a refactor of the support-api make it ready for prod and allow consumption for the graphql endpoint also the api is supposed to live inside a cloud function
- Phase scope: Handler Refactoring — shared auth extraction, S3 rules storage, DRY error handling, updated exports
- Workspace: /tmp/notif-lambdas-phases/phase-c
- Branch: phase-c-handlers
- Dependencies satisfied: Phase A (config.js exists in this worktree)
- Patterns from prior phases: check progress.txt for Phase A learnings

## Task (repeated)
Read prd.json. Pick highest priority story where passes is false. Implement ONE story.
Quality checks. Commit. Mark passes true. Append progress. Stop. The loop handles iteration.
