# Repository guide

Use this file as the project-specific guide for future changes. Keep changes focused on the requested behavior and preserve existing browser data and flows.

## Project structure

- `src/App.jsx` — main React app, screens, state transitions, localStorage persistence, and user interactions.
- `src/App.css`, `src/index.css` — component and global styles.
- `src/planner.js` — pure planning and recommendation helpers, including Exam Rescue calculations.
- `src/performance.js` — pure Performance Intelligence calculations.
- `api/study-coach.js` — Vercel Function for the OpenAI-backed Study Coach.
- `tests/*.test.js` — Node unit tests for planner, performance, and API behavior.
- `tests/e2e/` — Playwright browser tests and their local Vite runner.
- `public/` — static assets.

## Data and behavior conventions

- Browser state is stored under `studypilot.subjects.v1`, `studypilot.sessions.v1`, and `studypilot.settings.v1`. Keep these keys and compatible object shapes stable unless a migration is deliberately included.
- Subjects contain topics. Topic progress includes fields such as `mastery`, `done`, `duration`, `difficulty`, and study timestamps. Session records refer to `subjectId` and `topicIndex`; account for missing or stale references when rendering history.
- Keep date-only exam calculations in local calendar days and test today, tomorrow, past, and invalid dates when changing them.
- Prefer small pure functions in `planner.js` or `performance.js` for calculations. Keep reasons visible to students and derived from understandable inputs.
- Treat completed, skipped, planned, and in-progress sessions distinctly. Regeneration must not count completed sessions as unfinished work or create duplicate credit.
- Keep the interface responsive and use existing design tokens and components where possible.

## Coding and security conventions

- Use the existing JavaScript/JSX and ES module conventions. Avoid adding dependencies for logic that can stay small and local.
- Do not change unrelated behavior or redesign screens when implementing a focused task.
- Keep secrets server-side. Never expose `OPENAI_API_KEY` through frontend variables, code, logs, or build assets; do not add a `VITE_` key.
- Preserve API request validation and the 16 KB streaming request-body limit in `api/study-coach.js`. Do not implement rate limiting with a process-local in-memory counter; serverless instances do not share that state.
- Do not claim that a test, deployment, service configuration, or tool was used unless it was actually run or inspected.

## Commands

```sh
npm install
npm run dev
npm run lint
npm run build
node --test tests/*.test.js
npm run test:e2e
```

`npm run dev` serves the Vite frontend only. Use `vercel dev` to run the Vercel API function locally. The browser suite launches Vite on port `4175` and runs Playwright with Chromium.

## Testing changes

- Add or update focused Node tests for pure calculations and API validation.
- Add or update Playwright coverage for user-visible behavior and responsive navigation when relevant.
- Run the relevant test file while iterating. For a full verification request, run lint, build, all Node unit tests, and browser tests, then report the exact commands and outcomes.
- Documentation-only edits do not require application tests, but check the docs against the current scripts, files, and configuration.
