# DevAnswers `.claude/` toolkit

Reusable project toolkit for driving development with Claude Code. It pairs **project memory** (`../CLAUDE.md`) with a **spec-driven pipeline** of custom slash commands.

## Project memory

- `../CLAUDE.md` — architecture, conventions, data model, API surface, testing setup, and known gotchas. Loaded into context automatically. Keep it current when conventions change.
- `settings.json` — permission allowlist so the pipeline's test/lint/build commands run without prompts. `npm run populate` and reading `.env` are explicitly denied (the seed script wipes the DB).

## The pipeline

Each step writes a durable artifact, so a feature has a paper trail under `specs/<feature-slug>/`.

```
/spec  →  /plan-feature  →  /implement  →  /add-tests
```

| Command | Input | Output |
|---|---|---|
| `/spec <feature description>` | a feature idea | `specs/<slug>/spec.md` (stories, acceptance criteria, backend/frontend impact) |
| `/plan-feature <slug>` | an approved spec | `specs/<slug>/plan.md` (ordered, layer-by-layer checklist incl. tests) |
| `/implement <slug>` | an approved plan | code changes; checks off `plan.md`; runs tests |
| `/add-tests <area>` | a file/feature/area | Vitest tests matching project conventions |

### Standalone helper

| Command | Input | Output |
|---|---|---|
| `/scaffold-resource <Name> [field:type ...]` | a new REST resource | model + service + controller + route + tests, wired into `/api` |

## Typical flow

```
/spec let users bookmark questions and see them on their profile
# review specs/bookmark-questions/spec.md, refine if needed
/plan-feature bookmark-questions
# review specs/bookmark-questions/plan.md
/implement bookmark-questions
```

## Conventions the commands enforce

All commands read `CLAUDE.md` and uphold its rules: strict `routes → controllers → services → models` layering, `{ success, message, data }` response envelope, `createAppError` for errors, no try/catch in controllers (Express 5 forwards to the error handler), service-layer ownership checks, `handleVote` reuse, centralized endpoints in frontend `src/config/config.js`, and MSW-based frontend tests / in-memory-Mongo backend tests.

## Reusing this toolkit elsewhere

Copy the `.claude/` directory into another project and adapt `CLAUDE.md` plus the convention reminders inside each command to that project's architecture. The pipeline shape (spec → plan → implement → test) is project-agnostic.
