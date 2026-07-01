# Plan 002 — Edit Your Own Questions and Answers

**Spec:** [`specs/002-edit-posts.md`](002-edit-posts.md) · **Branch:** `main`
**Assumed decisions:** D1 explicit `isEdited` flag · D2 inline edit · D3 detail-page only · D4 author-only affordance · plain "edited" text · admin does not see the pencil.

Bottom-up; run the relevant suite after each side.

## Phase 1 — Backend models
- [ ] `models/Question.js`: add `isEdited: { type: Boolean, default: false }`.
- [ ] `models/Answer.js`: add `isEdited: { type: Boolean, default: false }`.

## Phase 2 — Backend services
- [ ] `services/questionService.js` `updateQuestionService`: trim+validate `title`/`description` non-empty → else `createAppError('Title and description are required', 400)`; include `isEdited: true` in the `findByIdAndUpdate`.
- [ ] `services/answerService.js` `updateAnswerService`: trim+validate `answerText` non-empty → else `createAppError('Answer text is required', 400)`; set `answer.isEdited = true` before save.

## Phase 3 — Backend tests
- [ ] `tests/unit/services/questionService.test.js`: updateQuestionService sets `isEdited`, 400 on empty title/description (keep existing 403/404 cases passing — they mock `findByIdAndUpdate`, so include `isEdited` arg).
- [ ] `tests/unit/services/answerService.test.js`: updateAnswerService sets `isEdited`, 400 on empty text.
- [ ] Integration (`tests/integration/questions.test.js` / `answers.test.js` or vote.test): `PUT` returns `isEdited:true`; an upvote does NOT set `isEdited`.

## Phase 4 — Frontend services
- [ ] `services/questionService.js`: `updateQuestion(id, { title, description, tags }, token)` → `PUT QUESTION_API.UPDATE(id)`, returns `res.data.data`.
- [ ] `services/answerService.js`: `updateAnswer(answerId, answerText, token)` → `PUT ANSWER_API.UPDATE(answerId)`, returns `res.data.data`.

## Phase 5 — Frontend slice (`reducers/questionSlice.js`)
- [ ] Thunk `updateQuestion({ id, title, description, tags })` (token from state) → service.
- [ ] Thunk `updateAnswer({ answerId, answerText })` → service.
- [ ] `updateQuestion.fulfilled`: merge returned fields into `state.currentQuestion` (preserve populated `author`/`tags`/`answers` if the API returns unpopulated — merge title/description/isEdited; if tags returned unpopulated, keep displaying but mark edited). Update matching entry in `state.questions` if present.
- [ ] `updateAnswer.fulfilled`: replace the matching answer inside `state.currentQuestion.answers` in place.
- [ ] rejected cases set `state.error`.

## Phase 6 — QuestionContent (detail page question)
- [ ] `components/Question/QuestionContent.jsx`: read `userInfo`; `isAuthor = question.author?._id === userInfo?.userId`.
- [ ] If author, render a pencil (`FaPencilAlt`/`FaEdit`) toggling local `isEditing`.
- [ ] Edit mode: form pre-filled with title, description, tags (join tag names with ", "); Save dispatches `updateQuestion`; Cancel restores. Save disabled when title or description blank (trimmed).
- [ ] Show an "edited" badge when `question.isEdited`.

## Phase 7 — AnswerList (detail page answers)
- [ ] `components/Answer/AnswerList.jsx`: for each answer, `isAuthor = answer.author?._id === userInfo?.userId`.
- [ ] If author, pencil toggling per-answer edit state (track editing answerId). Textarea pre-filled; Save dispatches `updateAnswer`; Cancel restores; Save disabled when blank.
- [ ] "edited" badge when `answer.isEdited`.

## Phase 8 — Frontend tests + MSW
- [ ] MSW handlers: `PUT /questions/:id` (returns body merged + `isEdited:true`), `PUT /answers/:answerId` (returns updated answer + `isEdited:true`).
- [ ] `tests/unit/components/QuestionContent.test.jsx`: pencil only for author; edit→save shows new content + "edited"; blank disables Save; cancel restores; no pencil for non-author.
- [ ] `tests/unit/components/AnswerList.test.jsx`: per-answer pencil only on own answers; edit→save in place; blank prevented; "edited" badge.
- [ ] `tests/unit/reducers/questionSlice.test.jsx`: updateQuestion/updateAnswer fulfilled update currentQuestion / nested answer.
- [ ] Confirm `QuestionCard` has NO pencil (existing tests + a negative assertion if convenient).

## Phase 9 — Verify
- [ ] `npm test` green in both projects; frontend `npm run lint` introduces no new errors.

**Risks / notes**
- The question update endpoint returns the raw updated doc (tags as ids, no populated author). Reducer must merge carefully so the detail view keeps populated author/tags — merge `title`, `description`, `isEdited` (and re-render tags from the form input or keep existing). Decide in Phase 5; simplest: merge scalar fields + `isEdited`, keep existing populated `author`/`tags`/`answers`.
- Keep edit affordance out of `QuestionCard` (Phase 6/7 only touch detail components).
- Trim before validating on both client and server.
