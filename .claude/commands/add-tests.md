---
description: Add Vitest tests for an area following the project's testing conventions
argument-hint: <file, feature-slug, or area to test>
---

You are adding tests for the DevAnswers project. Read @CLAUDE.md (Testing section) first.

Target: $ARGUMENTS

Do this:

1. Identify the source under test and read it plus its nearest existing tests to match style. Tests mirror the source layout under `tests/unit/` and `tests/integration/`.
2. Determine which project: backend (`devanswers-backend`) or frontend (`devanswers-frontend`).
   - **Backend unit:** test the service/controller in isolation. Integration: drive the Express app via `supertest`; the in-memory Mongo from `tests/setup.js` is already running — do not spin up your own DB.
   - **Frontend:** jsdom + `@testing-library/react`. Mock HTTP by adding/extending MSW handlers in `tests/mocks/handlers.js` and fixtures in `tests/mocks/mockData.js` — do NOT mock axios directly.
3. Cover the meaningful cases: happy path, auth required / unauthorized (401/403), not-found (404), validation errors, and ownership rules where relevant. Assert on the `{ success, message, data }` envelope for backend responses.
4. Run the new tests with `npx vitest run <file>` (or `npm test`) and iterate until green.

End by listing the test files added and the pass/fail count.
