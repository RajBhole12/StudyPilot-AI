# Codex Evidence Pack — StudyPilot

This pack maps the current StudyPilot implementation to evidence relevant to competition judging. It distinguishes evidence in the repository from evidence that must be captured separately. It does not treat uncommitted code as a verified commit history.

## 1. Problem and planning

**Problem addressed:** students need help choosing what to study, fitting work into available time, and recovering when they miss sessions before an exam. The project overview and feature goals are in [README.md](../README.md); the implementation journey is in [PROJECT_JOURNEY.md](PROJECT_JOURNEY.md).

**Planning visible in the implementation:** the app combines topic state, exam dates, daily goals, and session outcomes. Rule-based recommendations feed both daily planning and exam recovery. Progress summaries reuse the same local data. This keeps the feature set coherent and avoids a separate data service.

**Evidence limitation:** the repository has no planning brief, issue history, or dated development commits. The single Git commit is `0a5de2d Initial commit - StudyPilot`, and current application and documentation changes are not committed. Therefore the repository does not establish when or by whom each feature was planned or implemented.

## 2. Architecture and technical decisions

| Decision | Repository evidence | Reason visible in the design |
| --- | --- | --- |
| React and Vite frontend | `package.json`, `src/main.jsx`, `src/App.jsx` | Existing interface and state are kept in the current app. |
| Separate pure planning helpers | `src/planner.js` | Topic ranking, daily fitting, exam-day capacity, and recovery planning can be reasoned about and tested separately from the UI. |
| Derived progress helpers | `src/performance.js` | Performance metrics and attention reasons are calculated from topic and session data. |
| Browser-local persistence | `src/App.jsx`, keys `studypilot.subjects.v1`, `studypilot.sessions.v1`, and `studypilot.settings.v1` | No database dependency is needed for current single-browser use. |
| Vercel API for the Study Coach | `api/study-coach.js`, `vite.config.js` | The OpenAI credential and upstream request stay server-side; Vite alone serves the frontend. |
| No additional app dependencies for feature logic | `package.json` | Planner and progress calculations use JavaScript; React/Vite and the existing test stack remain in use. |

The planner uses explainable signals including mastery, exam proximity, difficulty, time since study, and recent skips. Exam Rescue estimates capacity from today’s remaining availability and the daily goal on later days, then reports topics that do not fit. Performance Intelligence derives values from topic mastery and saved session outcomes.

## 3. Codex-assisted implementation

The development conversation available in this workspace records iterative Codex requests to implement the Exam Rescue Engine and Performance Intelligence, review edge cases, run verification, audit the interface, fix the resulting usability issues, review API security, and harden request-size handling. The current source contains corresponding implementations and tests; see `src/planner.js`, `src/performance.js`, `api/study-coach.js`, and `tests/`.

This is evidence of an iterative Codex-assisted workflow in the available conversation, not a complete prompt or tool-use log. The repository does not contain the original prompts, Codex session export, generated diffs, or per-change attribution. Do not present reconstructed or paraphrased requests as verbatim prompts.

## 4. Testing and debugging

**Test code present:**

- `tests/planner.test.js` checks exam-day differences, capacity calculations, recommendation ordering, and recovery-plan fit/overflow behavior.
- `tests/performance.test.js` checks attention reasons, completed-topic handling, consistency and time calculations, next recommendations, and empty data.
- `tests/study-coach-api.test.js` checks oversized request rejection (including a streamed body), valid API behavior, and other handler cases.
- `tests/e2e/study-pilot.spec.js` exercises browser flows for the Study Coach, planner/session completion, Exam Rescue, progress states, the dynamic date, and mobile navigation.
- `tests/e2e/run.js` starts the local Vite server and Playwright runner; `playwright.config.js` selects Chromium.

The development conversation records requests to run lint, build, unit, and browser verification. This evidence pack does not claim a fresh test run. No CI report or test transcript is committed. Before submission, run the commands in [README.md](../README.md) and retain their exact output, including any browser prerequisites or failures.

## 5. Security improvements

The API reads `OPENAI_API_KEY` in `api/study-coach.js`; it is not configured as a frontend `VITE_` variable. `.env.example` documents the variable names, and `.gitignore` ignores `.env` and `.env.*` while allowing `.env.example`.

The API validates method, JSON shape, subject and topic inputs, and model output. It applies a 16,000-byte limit while reading the request stream, cancelling the stream when the limit is exceeded. The corresponding oversized-stream behavior is covered in `tests/study-coach-api.test.js`.

**Known limitation:** the repository has no shared rate limiter. An in-memory counter would not coordinate across serverless instances. A Vercel Firewall rate-limit rule was identified as a project-level option, but no configuration or deployed rule is evidenced here. Do not claim rate limiting is active without collecting dashboard or deployment evidence.

## 6. Model and reasoning-effort discipline

The code makes a clear product distinction: planner and performance decisions are deterministic rules, while the Study Coach calls the OpenAI Responses API. The API model is configured with `OPENAI_MODEL` and falls back to `gpt-6-luna` in `api/study-coach.js`. This documents application configuration only; it does not identify the Codex model used to develop the project.

No repository file or Git metadata records Codex model selection, reasoning-effort settings, or whether those settings changed between tasks. The available conversation does not provide a verifiable settings export. Do not claim a particular Codex model or reasoning effort. Capture the relevant Codex UI/session metadata manually if the competition asks for it.

## 7. Capabilities and limitations

**Current capabilities evidenced in code:** subject and topic tracking; rule-based recommendations; daily plans; session status and actual-time recording; exam recovery capacity and overflow reporting; derived progress and attention summaries; and an optional server-side AI study guide with five practice questions.

**Current limitations evidenced in code:** data is stored in browser localStorage, without accounts, sync, or a backend database. Recommendations and estimated topic durations are heuristic inputs, not guarantees of learning or exam readiness. The AI feature requires Vercel API hosting and a configured OpenAI key. No shared API rate limiter or deployed firewall rule is included in the repository. The repository alone does not prove production deployment, accessibility evaluation, or performance at scale.

## Evidence to collect manually before submission

- A Codex session export or screenshots that show the actual prompts and resulting work. Preserve original wording; do not recreate missing prompts as if they were recorded.
- Codex UI/session metadata for the model and reasoning-effort settings, if competition judging requires them.
- Fresh terminal output or CI artifacts for lint, production build, all Node tests, and Playwright browser tests, with date and environment noted.
- A short screen recording or screenshots of the main user flows: planning, Exam Rescue including an insufficient-capacity example, Performance Intelligence, and Study Coach.
- A deployed demo URL and proof of any project-level Vercel environment or Firewall configuration, if those are part of the submission. Never expose secrets in screenshots or logs.
- A clean Git commit history or tagged submission revision that makes the final source and documentation reviewable.
