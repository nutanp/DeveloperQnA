---
description: Turn a feature idea into a structured spec at specs/<slug>/spec.md
argument-hint: <feature description>
---

You are writing a feature specification for the DevAnswers project. Read @CLAUDE.md first so the spec respects the existing architecture, data model, and conventions.

Feature request: $ARGUMENTS

Do this:

1. Pick a short kebab-case `<slug>` for the feature (e.g. `bookmark-questions`).
2. If anything material is ambiguous (scope, who can do it, edge cases), ask the user up to 3 focused questions before writing. Do not invent requirements.
3. Write the spec to `specs/<slug>/spec.md` with these sections:
   - **Summary** — one paragraph: what and why.
   - **User stories** — `As a <role>, I want <goal>, so that <reason>`.
   - **Acceptance criteria** — numbered, testable, Given/When/Then style.
   - **Backend impact** — which layers change (routes / controllers / services / models), new endpoints (method + path + auth required + response shape using the `{ success, message, data }` envelope), and any data-model/schema changes.
   - **Frontend impact** — affected pages/components, new `src/services/` calls, `config.js` endpoints, and Redux slice/state changes.
   - **Out of scope** — what this feature explicitly does NOT include.
   - **Open questions** — anything still unresolved.

Keep it concrete and aligned with the layered architecture. Do not write code yet. End by printing the spec path and a one-line summary.
