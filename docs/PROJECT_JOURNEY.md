# StudyPilot project journey

This account describes the implementation visible in the repository and the development decisions recorded for this project. The repository has a single initial Git commit, so it cannot support a dated commit-by-commit timeline. No claim is made here about which development tools produced individual changes.

## From topic lists to study plans

StudyPilot is a React and Vite app centered on subjects, topics, exam dates, and a daily study goal. The planner uses explicit topic signals to recommend what to study and fits estimated topic durations into available study time. Its calculations live in `src/planner.js`, keeping the scheduling logic separate from the screen code.

Study state is kept locally in the browser. Subject and topic data, session history, and settings use versioned localStorage keys. The session flow distinguishes planned, in-progress, completed, and skipped work. Completing a session records actual duration and updates the related topic’s study and mastery data. This gave later progress features a consistent source of evidence without introducing a database dependency.

## Adding recovery planning

The Exam Rescue Engine builds on the existing recommendation and planner functions. It lets the student choose a subject with a usable upcoming exam date, calculates calendar days remaining, and estimates capacity from the remaining time today plus the daily goal on subsequent days. It then ranks weak or unfinished topics and reports both what fits and what does not.

Missed or unfinished planned sessions feed back into topic priority through skip timestamps when a plan is regenerated. Completed sessions remain completed and are not reintroduced as unfinished work. The plan reports insufficient capacity explicitly; it does not imply that every topic can be covered before the exam.

## Summarizing progress

Performance Intelligence derives its values from topic mastery and saved session records. It reports overall topic mastery, completed versus skipped session consistency, planned versus recorded actual minutes, topics and subjects needing attention, and the highest-ranked next study recommendation with its reason. Empty topic and session histories have explicit empty-state values. Topic attention logic avoids labelling a completed topic “Not studied yet,” while still surfacing genuinely low mastery.

## Introducing the Study Coach

The optional AI Study Coach is separate from the local planner. The frontend sends the selected subject and topic context to `/api/study-coach`; `api/study-coach.js` reads the OpenAI key on the server and calls the Responses API. The endpoint bounds request input, validates fields, requests a structured guide, and checks the returned explanation, summary, and five question-and-answer items before sending them to the browser.

Local Vite alone serves the frontend, so the documented local path for the API is Vercel’s development server. `.env.example` documents variable names, and `.gitignore` excludes actual `.env` files. A 16 KB request limit is enforced while consuming the incoming stream, so oversized chunked requests are stopped before the full body is buffered.

The API code does not include a shared rate limiter. An in-memory counter would not be reliable across serverless instances. A shared Vercel Firewall rate-limit rule was identified as the simplest project-level option, but this repository does not contain or prove that dashboard configuration.

## UI corrections

The interface was refined around usability findings while retaining the existing layout and styles: the dashboard date became dynamic; completed topics were removed from the “Not studied yet” attention signal; the no-upcoming-exam state explains how to enable rescue planning; mobile navigation labels became accessible; and the next-study recommendation moved higher on Progress with repeated summary information reduced.

## Verification approach

The repository includes Node tests for planner/date/capacity/recovery behavior, Performance Intelligence calculations, and Study Coach request handling. Playwright browser tests cover the app’s study flows and selected responsive and empty-state behavior. The documented project checks are:

```sh
npm run lint
npm run build
node --test tests/*.test.js
npm run test:e2e
```

These commands describe available verification. This document does not assert a new run or a current pass result.
