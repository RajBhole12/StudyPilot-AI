# Codex Evidence Pack — StudyPilot

This pack maps the current StudyPilot implementation to evidence relevant to competition judging. It distinguishes source evidence and recorded verification from evidence that must be collected separately.

## 1. Problem and planning

**Problem addressed:** students need help choosing what to study, fitting work into available time, and recovering when they miss sessions before an exam. The project overview is in [README.md](../README.md); the implementation journey is in [PROJECT_JOURNEY.md](PROJECT_JOURNEY.md).

**Planning visible in the implementation:** topic state, exam dates, daily goals, and session outcomes inform rule-based recommendations, daily plans, exam recovery, and progress summaries. The planner exposes understandable reasons for its recommendations.

**Repository history:** the repository has seven commits, from `0a5de2d` (initial commit) through `eff96fa` (upcoming exam count fix). The working tree was clean when this state was inspected, before this evidence-pack edit. Git history does not establish the authoring process or the planning behind each feature.

## 2. Architecture and technical decisions

| Decision | Repository evidence | Reason visible in the design |
| --- | --- | --- |
| React and Vite frontend | `package.json`, `src/main.jsx`, `src/App.jsx` | The existing interface and state live in the app. |
| Separate pure planning helpers | `src/planner.js` | Topic ranking, daily fitting, exam-day capacity, and recovery calculations can be tested apart from the UI. |
| Derived progress helpers | `src/performance.js` | Progress metrics and attention reasons derive from topic and session data. |
| Browser-local persistence | `src/App.jsx`; keys `studypilot.subjects.v1`, `studypilot.sessions.v1`, `studypilot.settings.v1` | Current single-browser use needs no database service. |
| Server-side Study Coach endpoint | `api/study-coach.js`, `vite.config.js` | OpenAI credentials and upstream requests stay out of frontend code. Vite alone does not serve the API route. |
| No extra dependencies for feature logic | `package.json` | Planning and progress calculations use local JavaScript helpers. |

The planner uses mastery, exam proximity, difficulty, time since study, and recent skips. Exam Rescue estimates capacity from today’s selected availability and the daily goal on later days. Upcoming exam counts use the same date-only calendar calculation as Exam Rescue, include today and future dates, and exclude past or invalid dates.

## 3. Recent reliability and product fixes

- **Study plan reload and regeneration:** reloaded plans include active planned and in-progress sessions, not skipped history. Skipped records remain saved, completed history is preserved, and skipped sessions no longer inflate planned minutes. Regression coverage checks reload and regeneration.
- **Recommendation labels:** “Not studied yet” is presented as “No completed study session.” Recently skipped topics retain “Previously skipped; bring it forward” without the redundant generic explanation. Existing saved reasons are updated at display time.
- **Upcoming exam count:** My Subjects counts only valid dates on or after today using the Exam Rescue calendar-day logic. Historical exam dates remain visible on subject cards.
- **Study Coach without a key:** when `OPENAI_API_KEY` is not configured, the server endpoint returns a local rule-based explanation, revision summary, and five practice questions, labeled as offline and not AI-generated. The OpenAI route remains available when a key is configured.

## 4. Codex-assisted implementation evidence

The workspace conversation records iterative Codex-assisted implementation and review, including planner and progress features, API security and request-size handling, the offline Study Coach, and the reliability fixes above. Current source and tests provide implementation evidence.

This is not a complete prompt or tool-use log. The repository does not include original prompts, a Codex session export, per-change attribution, or verifiable Codex model and reasoning-effort settings. Do not reconstruct missing prompts or claim model metadata.

## 5. Testing and debugging

**Latest verified results recorded for the current repository state:**

- ESLint (`npm run lint`) — passed.
- Production build (`npm run build`) — passed.
- Node unit and API tests (`node --test tests/*.test.js`) — 13 passed.
- Playwright E2E tests (`npm run test:e2e`) — 12 passed.

Relevant test coverage includes:

- `tests/planner.test.js`: exam-day differences, past/today/future date filtering, capacity, recommendation ordering, and recovery-plan fit.
- `tests/performance.test.js`: attention reasons, completion handling, consistency and time calculations, next recommendations, and empty data.
- `tests/study-coach-api.test.js`: configured and unconfigured API-key scenarios, request validation, and streamed request-size limits.
- `tests/e2e/study-pilot.spec.js`: Study Coach, plan reload/regeneration, session completion, exam count and date display, Exam Rescue, progress, and navigation.

No CI report or test transcript is committed. The results above reflect the latest verified run; retain fresh terminal output or CI artifacts if submission evidence requires independently reviewable logs.

## 6. Security and model configuration

`api/study-coach.js` reads `OPENAI_API_KEY` server-side; it is not configured as a frontend `VITE_` variable. The endpoint validates request method, JSON shape, subject and topic inputs, and model output. Its streamed request-body limit is 16,000 bytes and oversized streams are cancelled; tests cover this behavior.

The OpenAI model expression in source is `process.env.OPENAI_MODEL || 'gpt-6-luna'`. This is the application’s configured fallback string, not evidence of a Codex model. With no OpenAI key, the endpoint returns the offline guide instead of calling OpenAI.

**Rate limiting limitation:** no shared rate limiter or deployed Vercel Firewall rule is evidenced in the repository. Do not claim active rate limiting without deployment or dashboard evidence.

## 7. Capabilities and limitations

**Capabilities evidenced in code:** subject and topic tracking; explainable rule-based recommendations; plans fitted to available time and daily goals; session status and actual-time recording; exam recovery capacity and overflow reporting; derived progress and attention summaries; and an optional server-side OpenAI Study Coach with a free offline fallback.

**Limitations evidenced in code:** data is stored in browser localStorage without accounts, sync, or a backend database. Recommendations and estimated topic durations are heuristics, not guarantees of learning or exam readiness. The API endpoint must be hosted for the Study Coach to work; OpenAI-generated content additionally requires a configured key. No shared API rate limiter or deployed firewall rule is evidenced. The repository alone does not prove production deployment, accessibility evaluation, or performance at scale.

## Evidence to collect manually before submission

- A Codex session export or screenshots showing the actual prompts and resulting work. Preserve original wording; do not recreate missing prompts as if recorded.
- Codex UI/session metadata for model and reasoning-effort settings, if judging requires them.
- Fresh terminal output or CI artifacts for lint, production build, all Node tests, and Playwright browser tests, with date and environment noted.
- A short screen recording or screenshots of planning, Exam Rescue including an insufficient-capacity example, Performance Intelligence, and Study Coach.
- A deployed demo URL and proof of any project-level Vercel environment or Firewall configuration, if required. Never expose secrets in screenshots or logs.
- A clean Git commit history or tagged submission revision making the final source and documentation reviewable.
