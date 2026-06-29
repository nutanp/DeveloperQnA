---
description: Turn a feature spec into a file-by-file implementation plan
argument-hint: <feature-slug>
---

You are turning an approved spec into an implementation plan for the DevAnswers project. Read @CLAUDE.md for conventions.

Target feature: $ARGUMENTS

Do this:

1. Read `specs/$ARGUMENTS/spec.md`. If it does not exist, list the directories under `specs/` and ask which one to plan.
2. Inspect the actual code paths the spec touches (models, services, controllers, routes, frontend services/components/slices) so the plan references real files and matches current patterns — e.g. service-layer ownership checks, `createAppError`, no try/catch in controllers, `handleVote` reuse, MSW for frontend tests.
3. Write the plan to `specs/$ARGUMENTS/plan.md` as an **ordered checklist** grouped by layer, bottom-up:
   - **Backend** — model → service → controller → route, each step naming the exact file and the change.
   - **Frontend** — `config.js` endpoint → `src/services/` call → Redux slice → component/page.
   - **Tests** — which unit and integration tests to add/update (backend: in-memory Mongo + supertest; frontend: MSW handlers + Testing Library), with the cases to cover from the spec's acceptance criteria.
   Each item is a `- [ ]` checkbox with a one-line description and the file path.
4. Call out risks, ordering constraints, and anything that needs a decision.

Do not implement anything. End by printing the plan path and the number of steps.
