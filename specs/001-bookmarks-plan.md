# Plan 001 — Bookmark Questions for Later

**Spec:** [`specs/001-bookmarks.md`](001-bookmarks.md)
**Branch / worktree:** `feature/bookmarks` @ `../th-bookmarks`
**Decisions assumed:** D1 dedicated `Bookmark` collection · D2 lightweight `/bookmarks/ids` endpoint · D3 POST/DELETE verbs · D4 list returns feed-shaped questions. (Confirm D1 before starting; it changes the model + service.)

Work strictly bottom-up. Run the relevant suite after each layer; do not move up a layer until the one below is green. Do **not** run `npm run populate`.

---

## Phase 1 — Backend: data layer

- [x] **Model** — `devanswers-backend/src/models/Bookmark.js`: schema `{ user: ObjectId ref "User" required, question: ObjectId ref "Question" required }` with `{ timestamps: true }`. Add unique compound index `bookmarkSchema.index({ user: 1, question: 1 }, { unique: true })`. Export `mongoose.model("Bookmark", ...)`.
- [x] Register the model so it loads with the app: import `Bookmark` in `devanswers-backend/src/app.js` alongside the other model imports (the existing models are imported there to register schemas).

## Phase 2 — Backend: service layer (`devanswers-backend/src/services/bookmarkService.js`)

All logic + DB access here; throw via `createAppError`; never touch `res`.

- [x] `addBookmarkService(questionId, userId)` — `Question.findById(questionId)`; if absent → `createAppError("Question not found", 404)`. Create the bookmark; treat a duplicate-key error (code `11000`) as success (already saved). Return `{ questionId, bookmarked: true }`.
- [x] `removeBookmarkService(questionId, userId)` — `Bookmark.deleteOne({ user: userId, question: questionId })`; idempotent if none deleted. Return `{ questionId, bookmarked: false }`.
- [x] `getBookmarkedQuestionsService(userId)` — find this user's bookmarks sorted `createdAt: -1`, `.populate({ path: "question", populate: [{ path: "author", select: "name" }, { path: "tags" }] })`. Drop bookmarks whose `question` is null (deleted). For each remaining question attach `answerCount` via `Answer.countDocuments({ questionId })`, mirroring `getAllQuestionsService`. Return the array of plain question objects (feed shape).
- [x] `getBookmarkedIdsService(userId)` — `Bookmark.find({ user: userId }).select("question").lean()`; return array of question id strings.

## Phase 3 — Backend: controller layer (`devanswers-backend/src/controllers/bookmarkController.js`)

Thin async handlers, **no try/catch**, `{ success, message, data }` envelope, caller via `req.user.id`.

- [x] `addBookmark` — `req.params.id`, `req.user.id` → `addBookmarkService`; 201.
- [x] `removeBookmark` — same params → `removeBookmarkService`; 200.
- [x] `getBookmarkedQuestions` — `req.user.id` → `getBookmarkedQuestionsService`; 200.
- [x] `getBookmarkedIds` — `req.user.id` → `getBookmarkedIdsService`; 200.

## Phase 4 — Backend: routes

- [x] Per-question routes in `devanswers-backend/src/routes/questions.js` (protected, beside `:id/upvote`): `router.post("/:id/bookmark", authenticate, addBookmark)` and `router.delete("/:id/bookmark", authenticate, removeBookmark)` (import from `bookmarkController.js`).
- [x] New `devanswers-backend/src/routes/bookmarks.js`: `GET "/"` → `getBookmarkedQuestions`, `GET "/ids"` → `getBookmarkedIds`, both behind `authenticate`. Declare `/ids` before any param route to avoid shadowing.
- [x] Mount in `devanswers-backend/src/routes/index.js`: `import bookmarksRouter` and `router.use("/bookmarks", bookmarksRouter)`.

## Phase 5 — Backend: cascade

- [x] In `devanswers-backend/src/services/questionService.js` `deleteQuestionService`, after deleting the question add `await Bookmark.deleteMany({ question: id })` (next to the existing `Answer.deleteMany`). Import `Bookmark`.

## Phase 6 — Backend tests (run `npm test` in `devanswers-backend`)

- [x] `devanswers-backend/tests/unit/services/bookmarkService.test.js` — add (happy + idempotent duplicate), remove (happy + idempotent absent), 404 unknown question, per-user scoping, list shape/order + `answerCount`, dangling-ref filtering, ids list.
- [x] `devanswers-backend/tests/integration/bookmarks.test.js` (supertest, in-memory Mongo from `tests/setup.js`) — 401 without token; save → `GET /bookmarks` + `/ids` reflect it → DELETE removes it; isolation between two users; cascade: deleting a question drops it from the owner's saved list.

## Phase 7 — Frontend: data plumbing

- [x] **Config** — `devanswers-frontend/src/config/config.js`: add `BOOKMARK_API = { ADD: id => \`/questions/${id}/bookmark\`, REMOVE: id => \`/questions/${id}/bookmark\`, GET_ALL: "/bookmarks", GET_IDS: "/bookmarks/ids" }`.
- [x] **Service** — `devanswers-frontend/src/services/bookmarkService.js`: `addBookmark(questionId, token)`, `removeBookmark(questionId, token)`, `getBookmarkedQuestions(token)`, `getBookmarkedIds(token)` — via `axiosInstance` with per-call `Authorization: Bearer <token>`, returning `res.data.data`.

## Phase 8 — Frontend: state

- [x] **Slice** — `devanswers-frontend/src/reducers/bookmarkSlice.js`:
  - state `{ savedIds: [], savedQuestions: [], loading: false, error: null }`.
  - thunks `fetchBookmarkIds`, `fetchSavedQuestions`, `toggleBookmark({ questionId })` (read membership from `getState`, call add/remove, optimistically add/remove id in `pending`, revert in `rejected`). Token from `getState().user.userInfo`.
  - reducers handle the `user/logout` action type → reset `savedIds`/`savedQuestions`.
  - export selector `selectIsBookmarked(questionId)`.
- [x] **Store** — `devanswers-frontend/src/store.js`: register `bookmark: bookmarkReducer`.

## Phase 9 — Frontend: UI

- [x] **Component** — `devanswers-frontend/src/components/Shared/BookmarkButton.jsx`: mirror `VoteButtons` — read `userInfo` + `selectIsBookmarked` from store; render `FaBookmark` (saved) vs `FaRegBookmark` (unsaved); on click `e.preventDefault()/stopPropagation()`, guard anonymous with an alert, else `dispatch(toggleBookmark({ questionId }))`.
- [x] **Feed card** — `devanswers-frontend/src/components/Question/QuestionCard.jsx`: render `<BookmarkButton questionId={question._id} />` (stats column / meta row).
- [x] **Detail** — `devanswers-frontend/src/components/Question/QuestionContent.jsx`: render `<BookmarkButton questionId={question._id} />` near the vote controls.
- [x] **Profile** — `devanswers-frontend/src/pages/Profile/Profile.jsx`: add a "Saved Questions" section that on mount dispatches `fetchSavedQuestions` and renders `<QuestionList questions={savedQuestions} />`; empty → "No saved questions yet."

## Phase 10 — Frontend: saved-state on load

- [x] In `devanswers-frontend/src/App.jsx` (or a small `useEffect` hook): when authenticated, dispatch `fetchBookmarkIds` on mount and after login so icons render saved immediately.

## Phase 11 — Frontend tests (run `npm test` in `devanswers-frontend`; extend MSW, never mock axios)

- [x] Add MSW handlers in `devanswers-frontend/tests/mocks/handlers.js` for the four endpoints; fixtures in `tests/mocks/mockData.js`.
- [x] `tests/unit/components/BookmarkButton.test.jsx` — saved vs unsaved icon, anonymous guard (no dispatch), authenticated toggle + optimistic flip.
- [x] `tests/unit/reducers/bookmarkSlice.test.jsx` — thunks, `selectIsBookmarked`, reset on logout, optimistic update + revert on rejection.
- [x] Extend `tests/unit/pages/profile.test.jsx` — Saved Questions renders via `QuestionList`; empty state shown when none.

## Phase 12 — Verify & wrap

- [x] `npm test` green in both projects; `npm run lint` clean in frontend.
- [x] Manual smoke (optional): save/unsave from feed and detail, profile list + empty state, log out/in as another user (no leaked saved state).

---

## Ordering constraints & risks
- Strictly bottom-up: model → service → controller → route → cascade, then config → service → slice → store → UI → app-load, then tests per side.
- **Logout reset (Phase 8)** and **optimistic revert** are the easiest things to miss and map to spec criteria #4 and the edge cases — implement them with the slice, not later.
- Declare `/bookmarks/ids` before param routes (Phase 4) to avoid route shadowing.
- Swallow the Mongo `11000` duplicate-key error in `addBookmarkService` so a save race returns success, not 500 (spec edge case).
- Keep public `GET /questions` and `/questions/:id` unchanged (per D2) — saved state comes only from the ids endpoint.

**Step count: 28 checklist items across 12 phases.**
