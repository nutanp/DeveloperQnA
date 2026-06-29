# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

DevAnswers is a Stack Overflow–style developer Q&A application, split into two independent npm projects in this directory:

- `devanswers-backend/` — Express 5 + Mongoose REST API (ES modules)
- `devanswers-frontend/` — React 19 + Vite SPA, Redux Toolkit for state

They are decoupled: the frontend reaches the backend only over HTTP at `http://localhost:3000/api`, hardcoded in `devanswers-frontend/src/api/axiosInstance.js`. There is no shared package or workspace config — treat each directory as its own project and run commands from inside it.

## Commands

### Backend (`devanswers-backend/`)
- `npm run dev` — start API with nodemon (hot reload)
- `npm start` — start API once (`node main.js`)
- `npm test` — run full Vitest suite (`vitest run`)
- `npm run populate` — seed MongoDB from `src/scripts/seed-data.js` (**wipes all existing data first**)
- Single test file: `npx vitest run tests/unit/services/questionService.test.js`
- Tests matching a name: `npx vitest run -t "upvote"`

### Frontend (`devanswers-frontend/`)
- `npm run dev` — Vite dev server
- `npm run build` — production build
- `npm run lint` — ESLint over the project
- `npm test` — run Vitest suite
- Single test file: `npx vitest run tests/unit/pages/home.test.jsx`

## Required environment (backend)

A `.env` in `devanswers-backend/` is loaded via dotenv (in `main.js` and the seed script):
`MONGODB_URI`, `PORT` (default 3000), `JWT_SECRET`, `JWT_EXPIRATION`, `GEMINI_API_KEY`, `NODE_ENV`.

The app needs a reachable MongoDB at `MONGODB_URI`; the test suite does **not** (it starts its own in-memory Mongo).

## Backend architecture

Strict layering — keep each concern in its layer:

```
routes/ → controllers/ → services/ → models/
```

- **routes/** (`src/routes/`) — declare paths and attach `authenticate` to protected ones. `index.js` mounts sub-routers under `/api/{auth,questions,answers,tags}`.
- **controllers/** — thin. Read from `req`, call one service, send the response. Every success response uses the envelope `{ success, message, data }`.
- **services/** — all business logic, authorization, and DB access live here. Nothing else should touch Mongoose models.
- **models/** (`src/models/`) — Mongoose schemas (see Data model below).

### App entry / boot
`main.js` → `connectToDB()` (`db.js`) then `startServer()` (`server.js`) → `src/app.js` builds the Express app. `app.js` is also what the integration tests import via supertest, so it must stay free of side effects beyond wiring middleware and routes. Middleware order in `app.js`: helmet → rate limit (100 req / 15 min per IP) → cors → json/urlencoded (10mb) → `/api` router → `errorHandler` (must remain last).

### Cross-cutting conventions
- **Errors:** throw `createAppError(message, statusCode)` (`src/utils/createAppError.js`) from anywhere in services/middleware. The central `errorHandler` (`src/middleware/errorHandler.js`, registered last) converts it to `{ success: false, message }` with the right status, adding `stack` only when `NODE_ENV === 'development'`. Don't `res.status().json()` errors manually in services.
- **Async errors propagate automatically:** controllers and middleware are plain `async` functions with **no try/catch** — Express 5 forwards rejected promises to `errorHandler`. Follow this; do not wrap controllers in try/catch.
- **Auth:** `src/middleware/authHandler.js` reads `Authorization: Bearer <jwt>`, verifies it, loads the user, and sets `req.user = { id, isAdmin }`. Controllers get the caller via `req.user.id`. Tokens are signed in `userService.login`.
- **Authorization (ownership):** services gate mutations with the pattern
  `resource.author.toString() !== loggedInUser.id.toString() && !loggedInUser.isAdmin` → throw 403. Admins bypass ownership everywhere.
- **Voting:** centralized in `src/services/voteService.js` `handleVote(Model, id, userId, voteType)`, shared by questions and answers. It toggles a user's vote idempotently across the `upvotes`/`downvotes` arrays and recomputes the denormalized `voteCount`. Reuse it rather than mutating vote arrays directly.
- **AI (Google Gemini):** model `gemini-2.5-flash` via `@google/genai`, wrapped in `src/utils/geminiClient.js` (`getAI()` lazy singleton, `extractJSON()` to parse model output). Prompts live inside the services. Two features:
  - `POST /api/questions/improve` → `questionService.improveQuestionService` (rewrites a draft, returns JSON title/description/tags)
  - `POST /api/answers/summarize` → `answerService.summarizeAnswersService` (summarizes; requires ≥3 answers)

### Data model (`src/models/`)
- **User** — `name`, unique `email`, hashed `password` (bcrypt), `profileImage`, `isAdmin`. Passwords are stripped before returning (`register` omits it; `authHandler` selects `-password`).
- **Question** — `title`, `description`, `tags` (→ Tag[]), `author` (→ User), `upvotes`/`downvotes` (→ User[]), `voteCount`, `views`, timestamps.
- **Answer** — `questionId` (→ Question), `answerText`, `author` (→ User), `upvotes`/`downvotes`, `voteCount`, timestamps. Answers are a separate collection linked by `questionId`, not embedded.
- **Tag** — unique `name`. Tags are created on demand: when a question is created/updated, `questionService` splits the comma-separated `tags` string and upserts each tag by name.

Deleting a question cascades to its answers (`deleteQuestionService`). `getQuestionByIdService` increments `views` and attaches the question's answers; `getAllQuestionsService` attaches a computed `answerCount` per question.

### API surface
Base path `/api`. `auth` = requires Bearer token.

| Method | Path | Auth | Purpose |
|---|---|---|---|
| POST | `/auth/register` | | create user |
| POST | `/auth/login` | | returns `{ token, userId, name }` |
| GET | `/questions` | | list (with `answerCount`) |
| GET | `/questions/:id` | | one question + answers (increments views) |
| GET | `/questions/:questionId/answers` | | answers for a question |
| POST | `/questions` | ✓ | create |
| PUT | `/questions/:id` | ✓ | update (owner/admin) |
| DELETE | `/questions/:id` | ✓ | delete + cascade answers (owner/admin) |
| POST | `/questions/:id/upvote` \| `/downvote` | ✓ | vote |
| POST | `/questions/:questionId/answers` | ✓ | create answer (handled by answerController) |
| POST | `/questions/improve` | ✓ | AI improve draft |
| PUT/DELETE | `/answers/:answerId` | ✓ | update/delete (owner/admin) |
| POST | `/answers/:answerId/upvote` \| `/downvote` | ✓ | vote |
| POST | `/answers/summarize` | ✓ | AI summarize |
| GET | `/tags`, `/tags/:tagId/questions` | | tags + questions by tag |

## Frontend architecture

- **Routing** (`src/App.jsx`) — React Router v7. Most pages render inside `BaseLayout` → `SideBarLayout`; `/login` and `/register` render outside the sidebar layout.
- **State** (`src/store.js`) — Redux Toolkit, three slices in `src/reducers/`:
  - `user` — auth; hydrated from and persisted to `localStorage` under `userInfo`. The localStorage side effects live in the `loginUser`/`logoutUser` thunks, deliberately kept out of reducers.
  - `question` — question list/detail state.
  - `theme` — dark mode; persisted to `localStorage` (`darkMode`) and applied to the DOM via `data-theme`/`data-bs-theme` attributes in `themeSlice` itself.
- **API access:** components call domain service modules in `src/services/` (`authService`, `questionService`, `answerService`, `tagService`, `aiService`), which use the shared `axiosInstance` plus endpoint builders from `src/config/config.js`. Add new endpoints to `config.js`, not inline.
- **Auth headers** are passed per request as `{ headers: { Authorization: \`Bearer ${token}\` } }` (token from Redux user state) — there is no global axios interceptor.
- **Components** (`src/components/`) are grouped by domain (Answer, Question, Header, Navbar, Footer, Shared); page composition is in `src/pages/`.

## Testing

Both projects use **Vitest**; tests mirror the source layout under `tests/unit/` and `tests/integration/`.

- **Backend:** `tests/setup.js` boots an in-memory MongoDB (`mongodb-memory-server`) for the whole run; integration tests drive the real Express app through `supertest`. `vitest.config.js` sets `fileParallelism: false` with 60s timeouts because of the real Mongo instance — startup is slow, that's expected.
- **Frontend:** jsdom + `@testing-library/react`. HTTP is mocked with **MSW** — handlers in `tests/mocks/handlers.js`, fixtures in `tests/mocks/mockData.js`, server wired in `tests/setup.js`. When adding a component/page that calls the API, extend the MSW handlers rather than mocking axios directly.

## Known gotchas

- `src/pages/Profile/Profile.jsx` is the one place that imports raw `axios` (not `axiosInstance`) and calls `USER_API.STATS` → `/auth/stats/:userId`. That endpoint is **not implemented in the backend**, so profile stats currently fail silently (the catch only logs). Implementing it means adding the route/controller/service on the backend and switching the call to `axiosInstance`.
- The base API URL is hardcoded in `axiosInstance.js`; there is no environment-based config for it.
