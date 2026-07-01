# Spec 002 — Edit Your Own Questions and Answers

**Status:** Draft (ready for `/plan-feature`)
**Slug:** `edit-posts`

## Summary

Let an author edit the content of their own questions and answers, **only on the individual question page** (the single-question view with its answers). The author sees a small pencil affordance on their own question (edit title/description/tags) and on each of their own answers (edit body). Saving persists via the existing update endpoints and updates the content in place — no full reload. Edited posts show an "edited" indicator; never-edited posts don't. Non-authors never see the affordance, and the server rejects non-author edits.

## What already exists (reuse, don't rebuild)

- `PUT /api/questions/:id` → `updateQuestion` → `updateQuestionService` — authenticated; enforces `author == caller || isAdmin` (403 otherwise), splits the comma-separated `tags` string, returns the updated question.
- `PUT /api/answers/:answerId` → `updateAnswer` → `updateAnswerService` — authenticated; same ownership rule; returns the populated answer.
- Frontend config endpoints already defined: `QUESTION_API.UPDATE(id)`, `ANSWER_API.UPDATE(answerId)`.

So authorization and the write path are done. This feature adds: an **edited indicator**, **empty-content validation**, and the **frontend edit UI + Redux wiring**.

## Key design decisions

- **D1 — Track edits with an explicit `isEdited` boolean** on both `Question` and `Answer` (default `false`), set to `true` inside the update services.
  - *Why not use `updatedAt`?* Voting calls `document.save()`, which bumps `updatedAt`. So `updatedAt !== createdAt` would falsely mark voted-but-never-edited posts as "edited." An explicit flag set only on content edits is correct.
- **D2 — Inline edit, not a separate route/modal.** The pencil toggles the question/answer into an in-place edit form pre-filled with current content; Save/Cancel. Matches "updates in place, no reload."
- **D3 — Affordance lives only in the detail-page components** (`QuestionContent`, `AnswerList`). It is deliberately NOT added to `QuestionCard` (feed) or any list view.
- **D4 — Author check on the client** compares `post.author._id === userInfo.userId` to decide whether to render the pencil. The server remains the source of truth (already enforces it).

## Backend impact

- **Models** (`devanswers-backend/src/models/`):
  - `Question.js`: add `isEdited: { type: Boolean, default: false }`.
  - `Answer.js`: add `isEdited: { type: Boolean, default: false }`.
- **Services** (`devanswers-backend/src/services/`):
  - `updateQuestionService`: trim and validate `title` and `description` are non-empty (else `createAppError('Title and description are required', 400)`); set `isEdited: true` on update. (Tags handling already exists.)
  - `updateAnswerService`: trim and validate `answerText` non-empty (else 400); set `isEdited: true`.
- No new routes or controllers. Responses already carry the full document, so `isEdited` flows to the client automatically.

## Frontend impact

- **Services**:
  - `questionService.js`: add `updateQuestion(id, { title, description, tags }, token)` → `PUT QUESTION_API.UPDATE(id)`.
  - `answerService.js`: add `updateAnswer(answerId, answerText, token)` → `PUT ANSWER_API.UPDATE(answerId)`.
- **Redux** (`reducers/questionSlice.js`): add thunks `updateQuestion` and `updateAnswer`. On fulfilled, update `state.currentQuestion` in place (the question fields, or the matching answer inside `currentQuestion.answers`) so the detail view reflects changes without refetch.
- **Components** (detail page only):
  - `components/Question/QuestionContent.jsx` — if the logged-in user authored the question, render a pencil icon; clicking swaps the title/description/tags display for a pre-filled inline form with Save/Cancel. Show an "edited" badge when `question.isEdited`. Disable Save when title or description is blank.
  - `components/Answer/AnswerList.jsx` — for each answer authored by the user, render a pencil next to it; clicking swaps the answer text for a pre-filled textarea with Save/Cancel. Show "edited" when `answer.isEdited`. Disable Save when blank.
- **Not touched:** `QuestionCard.jsx` and any list view — no edit affordance there.

## Acceptance criteria

1. **Author sees affordance (detail page):** On the single-question page, the author of the question sees a pencil on the question; the author of an answer sees a pencil on that answer.
2. **Non-author / anonymous:** No pencil appears on a question or answer the user did not author (and none appears for logged-out users).
3. **Not in lists:** No edit affordance appears on the home feed or any list/`QuestionCard` view.
4. **Edit question:** Activating the pencil shows a form pre-filled with the current title, description, and tags. Saving persists via `PUT /questions/:id` and the updated content shows immediately without a reload.
5. **Edit answer:** Activating the pencil shows a textarea pre-filled with the current answer text. Saving persists via `PUT /answers/:answerId` and updates in place.
6. **Cancel:** Cancelling exits edit mode and discards changes (original content remains).
7. **Validation:** Saving an empty title or empty description (question), or empty answer text (answer), is prevented client-side (Save disabled) and rejected server-side with 400.
8. **Edited indicator:** After a successful content edit, the post shows an "edited" indicator. A post that was never edited (including one that was only voted on) shows no indicator.
9. **Server authorization:** A `PUT` to edit another user's question or answer is rejected with 403, regardless of the UI.

## Edge cases

- Editing tags: the form shows current tags as a comma-separated string; saving re-resolves them (existing `updateQuestionService` tag logic).
- Whitespace-only content counts as empty (trim before validating, both client and server).
- Voting on a post must not flip `isEdited` (guaranteed by D1 — only update services set it).
- Concurrent state: after edit, `currentQuestion` (and the specific answer) update in place; the "edited" badge appears from the returned `isEdited`.
- An admin editing another user's post is allowed server-side, but the **pencil affordance** is author-only per D4 (admins won't see it in the UI; this is intentional and matches the spec's "only the author").

## Test plan

**Backend** (in-memory Mongo + supertest / unit):
- `updateQuestionService` / `updateAnswerService`: sets `isEdited`, 400 on empty title/description/answerText, still 403 for non-author, 404 when missing.
- Integration: `PUT` happy path returns `isEdited: true`; vote does not set `isEdited`.

**Frontend** (Testing Library + MSW):
- `QuestionContent`: pencil shown only to author; edit→save updates content + shows "edited"; Save disabled on empty; cancel restores.
- `AnswerList`: per-answer pencil only on own answers; edit→save in place; "edited" badge; blank prevented.
- `questionSlice`: `updateQuestion` / `updateAnswer` fulfilled update `currentQuestion` and the nested answer in place.
- Extend MSW handlers with `PUT /questions/:id` and `PUT /answers/:answerId`.

## Out of scope

- Edit history / diffced versions (only a boolean "edited" indicator).
- Showing *when* it was edited (timestamp) — boolean indicator only, unless requested.
- Editing from the feed or any list view.
- Editing other fields (author, votes, etc.).

## Open questions

1. Should the "edited" indicator show a timestamp ("edited 2h ago") or just the word "edited"? Spec assumes just an indicator; `updatedAt` is available if a timestamp is wanted later.
2. Should admins see the pencil on others' posts (server allows it)? Spec says author-only affordance (D4); confirm that's the desired UX.
