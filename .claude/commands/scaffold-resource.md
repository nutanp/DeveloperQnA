---
description: Scaffold a new backend resource across all layers (model→service→controller→route) following the layered pattern
argument-hint: <ResourceName> [field:type, field:type ...]
---

You are scaffolding a new REST resource in `devanswers-backend` for the DevAnswers project. Read @CLAUDE.md first and mirror the existing `question`/`answer` resources exactly.

Resource: $ARGUMENTS  (first token = ResourceName in PascalCase; remaining tokens = optional `field:type` schema hints)

Do this, generating idiomatic files that match the existing ones:

1. **Model** — `src/models/<ResourceName>.js`: a Mongoose schema with `{ timestamps: true }`, an `author` ref to `User` if the resource is user-owned, and the requested fields. Export `mongoose.model(...)`.
2. **Service** — `src/services/<resource>Service.js`: CRUD functions (`getAll`, `getById`, `create`, `update`, `delete`) that hold all logic and DB access, throw via `createAppError`, and enforce ownership with the `author.toString() !== loggedInUser.id.toString() && !loggedInUser.isAdmin` pattern on mutations. Reuse `handleVote` if the resource is votable.
3. **Controller** — `src/controllers/<resource>Controller.js`: thin async handlers (no try/catch) that call the service and return `{ success, message, data }`.
4. **Route** — `src/routes/<resource>s.js`: public GETs, `authenticate`-protected mutations. Then register it in `src/routes/index.js` under `/api/<resource>s`.
5. **Tests** — add `tests/unit/services/<resource>Service.test.js` and `tests/integration/<resource>s.test.js` covering happy path, 401/403, and 404, following existing test style (in-memory Mongo + supertest).
6. Run `npm test` and fix any failures.

Before writing, confirm the ResourceName, fields, whether it's user-owned, and whether it's votable if not clear from the arguments. End with the list of files created and test results.
