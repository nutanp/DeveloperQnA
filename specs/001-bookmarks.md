# Spec 001 — Bookmark Questions for Later

**Status:** Draft (ready for `/plan-feature`)
**Slug:** `bookmarks`

## Summary

Let a logged-in user save ("bookmark") questions and revisit them later from a **Saved Questions** section on their profile. A bookmark control appears on every question rendering (feed and detail page) and reflects whether the question is currently saved. Bookmarks are per-user, require authentication, and the saved state is known app-wide as soon as an authenticated session loads, so icons render correctly without a page reload.

## User stories

1. As a logged-in user, I want to save a question from the feed or its detail page, so that I can find it again later.
2. As a logged-in user, I want to unsave a question, so that I can keep my saved list relevant.
3. As a logged-in user, I want a "Saved Questions" section on my profile, so that I can see and open everything I've saved in one place.
4. As a logged-in user, I want my bookmark icons to already show the saved state when the app loads, so that I don't have to interact to learn what's saved.
5. As an anonymous visitor, I should not be able to bookmark, consistent with posting and voting.

## Key design decisions

These resolve the "your job in Stage 2" implementation choices. They are defaults with rationale; override before planning if you disagree.

- **D1 — Storage: dedicated `Bookmark` collection** (`{ user, question, createdAt }`) with a unique compound index on `(user, question)`.
  - *Why over an array on `User`/`Question`:* avoids unbounded array growth, gives natural "saved-at" ordering for the profile list, and the unique index makes save idempotent at the DB level. It also mirrors how the app already keeps `Answer` as a separate collection linked by id rather than embedding.
- **D2 — Saved-state delivery: a lightweight IDs endpoint.** The feed (`GET /questions`) and detail (`GET /questions/:id`) endpoints are public and stay unchanged. On authenticated app load the frontend fetches the set of saved question IDs once (`GET /api/bookmarks/ids`) into Redux; each bookmark icon checks membership in that set. The profile fetches full saved questions separately.
  - *Why:* keeps existing public endpoints untouched (no optional-auth refactor), and the feed doesn't need full question payloads just to color an icon.
- **D3 — Toggle via REST verbs:** `POST` to save, `DELETE` to unsave (not a single toggle endpoint), matching the resource-oriented style of the existing routes.
- **D4 — Saved list shape matches the feed.** `GET /api/bookmarks` returns fully-populated question objects (author name, tags, `answerCount`) identical in shape to `GET /questions`, so the existing `QuestionList` UI renders them with no changes.

## Backend impact

New resource `Bookmark`, following the layered pattern (`routes → controllers → services → models`).

### Data model — `src/models/Bookmark.js`
```
user:      ObjectId ref "User", required
question:  ObjectId ref "Question", required
createdAt: timestamps
```
Unique compound index: `bookmarkSchema.index({ user: 1, question: 1 }, { unique: true })`.

### Endpoints
All require auth (Bearer token via existing `authenticate` middleware). All responses use the `{ success, message, data }` envelope.

| Method | Path | Auth | Body | `data` returned |
|---|---|---|---|---|
| POST | `/api/questions/:id/bookmark` | ✓ | — | `{ questionId, bookmarked: true }` |
| DELETE | `/api/questions/:id/bookmark` | ✓ | — | `{ questionId, bookmarked: false }` |
| GET | `/api/bookmarks` | ✓ | — | array of populated questions (feed shape, incl. `answerCount`), newest-saved first |
| GET | `/api/bookmarks/ids` | ✓ | — | array of question id strings the user has saved |

Routing: the two per-question routes are registered in `src/routes/questions.js` (alongside `:id/upvote`, like answers/votes are); the listing routes live in a new `src/routes/bookmarks.js` mounted at `/api/bookmarks` in `src/routes/index.js`.

### Service — `src/services/bookmarkService.js`
- `addBookmarkService(questionId, userId)` — verify the question exists (`Question.findById`, else `createAppError('Question not found', 404)`); upsert the bookmark; idempotent if it already exists.
- `removeBookmarkService(questionId, userId)` — delete the `(user, question)` bookmark; idempotent if absent (still 200).
- `getBookmarkedQuestionsService(userId)` — find this user's bookmarks sorted by `createdAt` desc, populate the referenced questions with `author` (name) and `tags`, attach `answerCount` per question exactly as `getAllQuestionsService` does, and skip any whose question was deleted.
- `getBookmarkedIdsService(userId)` — return the question ids only (lean).

### Controller — `src/controllers/bookmarkController.js`
Thin async handlers (no try/catch), reading `req.user.id` and `req.params.id`, returning the envelope.

### Cascade
Extend `deleteQuestionService` (`src/services/questionService.js`) to also `Bookmark.deleteMany({ question: id })` when a question is deleted, alongside the existing `Answer.deleteMany`. (Belt-and-suspenders: `getBookmarkedQuestionsService` already filters out dangling references.)

## Frontend impact

### API config — `src/config/config.js`
```js
export const BOOKMARK_API = {
  ADD:    (questionId) => `/questions/${questionId}/bookmark`,
  REMOVE: (questionId) => `/questions/${questionId}/bookmark`,
  GET_ALL: "/bookmarks",
  GET_IDS: "/bookmarks/ids",
};
```

### Service — `src/services/bookmarkService.js`
`addBookmark(questionId, token)`, `removeBookmark(questionId, token)`, `getBookmarkedQuestions(token)`, `getBookmarkedIds(token)` — each via `axiosInstance` with the `Authorization: Bearer <token>` header (per-call, like the other services).

### Redux — `src/reducers/bookmarkSlice.js` (registered in `src/store.js`)
- State: `{ savedIds: [], savedQuestions: [], loading: false, error: null }`.
- Thunks:
  - `fetchBookmarkIds` — populates `savedIds`; dispatched on authenticated app load.
  - `fetchSavedQuestions` — populates `savedQuestions` for the profile.
  - `toggleBookmark({ questionId })` — reads current membership from state, calls add or remove, and **optimistically** updates `savedIds` so the icon flips immediately; reverts on rejection.
- The `user/logout` action must reset this slice (clear `savedIds`/`savedQuestions`) so one user's saved set never leaks to the next session. (Handle the `logout` action type in `extraReducers`.)
- Selector `selectIsBookmarked(questionId)` → boolean.

### Components
- **New** `src/components/Shared/BookmarkButton.jsx` — mirrors `VoteButtons`' self-contained pattern: reads auth + `savedIds` from the store, shows a filled icon (`FaBookmark`) when saved and an outline (`FaRegBookmark`) when not, and on click guards auth (alert "You must be logged in to bookmark a question." when anonymous) then dispatches `toggleBookmark`. Stops event propagation (cards are wrapped in links).
- **Edit** `src/components/Question/QuestionCard.jsx` — render `<BookmarkButton questionId={question._id} />` in the card (e.g. stats column or meta row).
- **Edit** `src/components/Question/QuestionContent.jsx` — render `<BookmarkButton questionId={question._id} />` near the vote controls / title.
- **Edit** `src/pages/Profile/Profile.jsx` — add a "Saved Questions" section that dispatches `fetchSavedQuestions` on mount and renders `<QuestionList questions={savedQuestions} />`; when empty, show "No saved questions yet."
- **Edit** app-load trigger (`src/App.jsx` or a small hook): when authenticated, dispatch `fetchBookmarkIds` on mount and after login.

## Acceptance criteria

1. **Save (happy path):** Given a logged-in user viewing a question they haven't saved, when they click the bookmark control, then a `Bookmark` record is created, the icon switches to the filled/saved state immediately (no reload), and the response is `{ success: true, data: { bookmarked: true } }`.
2. **Unsave:** Given a logged-in user viewing a question they have saved, when they click the control, then the `Bookmark` record is removed and the icon returns to the outline state immediately.
3. **Auth required:** Given an anonymous visitor, when they attempt to bookmark, then the UI blocks it with a prompt to log in and no request is made; and a direct `POST /api/questions/:id/bookmark` without a valid token returns 401.
4. **Per-user isolation:** Given users A and B, when A bookmarks question Q, then B's `GET /api/bookmarks` and `/ids` do not include Q, and Q's icon is unsaved for B.
5. **Profile list:** Given a logged-in user with ≥1 saved question, when they open their profile, then the Saved Questions section renders those questions using the existing `QuestionList` UI, newest-saved first, each openable via its normal link.
6. **Empty state:** Given a logged-in user with no saved questions, when they open their profile, then "No saved questions yet" is shown.
7. **Unsave from profile:** Given the profile Saved Questions section, when the user unsaves a question there, then it is removed from the list without a full reload.
8. **State on load:** Given a logged-in user with saved questions, when the app loads with a valid session, then `savedIds` is populated and all matching bookmark icons render in the saved state without user interaction.
9. **Idempotency:** Saving an already-saved question, or unsaving a not-saved question, succeeds (2xx) and does not create duplicates or error (enforced by the unique index).
10. **Nonexistent question:** `POST /DELETE` a bookmark for an unknown question id returns 404.
11. **Cascade:** When a question is deleted, its bookmarks are removed and it no longer appears in any user's saved list.

## Edge cases

- Optimistic toggle must revert the icon if the request fails (e.g. network/401), and surface the error consistently with the app (alert or slice `error`).
- A question saved by the user but later deleted by its author must not crash the profile list — filtered out server-side (dangling ref) and tolerated client-side.
- Logout/login as a different user must not show the previous user's saved icons (slice reset on `logout`).
- Rapid double-clicks on the toggle should not create duplicate records (unique index + membership check make this safe).
- Unique-index violation on a race during save should be caught and treated as success (already bookmarked), not a 500.

## Test plan (for `/add-tests` / the plan)

**Backend** (in-memory Mongo + supertest):
- `tests/unit/services/bookmarkService.test.js` — add/remove idempotency, 404 on unknown question, per-user scoping, populated list shape + ordering, dangling-ref filtering.
- `tests/integration/bookmarks.test.js` — full flow incl. 401 without token, save→list→unsave, isolation between two users, cascade on question delete.

**Frontend** (Testing Library + MSW; add handlers to `tests/mocks/handlers.js`, fixtures to `tests/mocks/mockData.js`):
- `tests/unit/components/BookmarkButton.test.jsx` — saved vs unsaved icon, anonymous guard, toggle dispatch + optimistic flip.
- `tests/unit/reducers/bookmarkSlice.test.jsx` — thunks, membership selector, reset on logout, optimistic update + revert.
- Extend profile page test — Saved Questions section renders via `QuestionList` and shows the empty state.

## Out of scope

- Bookmarking answers (only questions).
- Folders/collections, tags, or notes on bookmarks.
- Bookmark counts shown to other users or any social/aggregate features.
- Sorting/filtering controls specific to the saved list beyond what `QuestionList` already provides.
- Pagination of the bookmarks API (the existing `QuestionList` paginates client-side).

## Open questions

1. Confirm storage decision **D1** (dedicated `Bookmark` collection) vs. an embedded array on `User`. Affects the model + service shape.
2. Where exactly should the bookmark icon sit in `QuestionCard` (stats column vs. top-right of the card)? Cosmetic; default = near the meta/stats area.
3. Should `GET /api/bookmarks` paginate server-side eventually, or is client-side pagination via `QuestionList` acceptable for now? (Spec assumes the latter.)
