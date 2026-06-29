---
description: Execute a feature plan step by step, checking off items as you go
argument-hint: <feature-slug>
---

You are implementing an approved plan for the DevAnswers project. Read @CLAUDE.md for conventions and obey them strictly.

Target feature: $ARGUMENTS

Do this:

1. Read `specs/$ARGUMENTS/plan.md` (and `spec.md` for context). If the plan is missing, stop and tell the user to run `/plan-feature $ARGUMENTS` first.
2. Use a todo list to track the plan's steps. Work them in order, bottom-up (model → service → controller → route → frontend → tests).
3. For each step, follow the existing patterns exactly:
   - Errors via `createAppError(message, status)`; never `res.status().json()` an error in a service.
   - No try/catch in controllers — let Express 5 forward to the error handler.
   - All business logic and DB access in the service layer; controllers stay thin and return `{ success, message, data }`.
   - Ownership checks: `resource.author.toString() !== loggedInUser.id.toString() && !loggedInUser.isAdmin`.
   - Reuse `handleVote` for voting; add new endpoint paths to frontend `src/config/config.js`; route component API calls through `src/services/` + `axiosInstance`.
4. After each meaningful chunk, edit `plan.md` to check off (`- [x]`) the completed items.
5. When code is written, run the relevant test suite (`npm test` in the affected project) and fix failures. Add tests per the plan (backend: in-memory Mongo/supertest; frontend: MSW + Testing Library).
6. Do NOT run `npm run populate` (it wipes the DB) and do NOT commit unless asked.

End with a summary of what changed (by file) and the test results.
