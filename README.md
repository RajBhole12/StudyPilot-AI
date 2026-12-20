# StudyPilot AI 📚

### An adaptive study planner designed to help students study smarter.

StudyPilot AI is a browser-based study planning application built with React and Vite. It helps students organize subjects, prioritize topics, plan study sessions, and track learning progress.

Instead of relying on a fixed timetable, it recommends what to study next based on exam urgency, topic mastery, difficulty, and revision needs.

An optional server-side AI Study Coach provides explanations, revision summaries, and practice questions.

---

## ✨ Features

### 📊 Dashboard
- Overview of subjects, completed topics, study sessions, and study time.
- Upcoming exams with urgency indicators.
- Personalized study recommendations.
- Current study plan and recent activity.

### 📚 Subject & Topic Management
- Create and manage subjects.
- Set examination dates.
- Organize subjects into topics.
- Track topic mastery and difficulty.
- Set estimated study durations.
- Mark topics as completed.

### 🧠 Adaptive Study Planner
- Prioritizes topics using multiple factors.
- Considers exam urgency, mastery, difficulty, and revision timing.
- Generates study plans based on available time.
- Explains why topics are recommended.
- Carries unfinished topics into future plans.

### 🚨 Exam Rescue Engine
- Select an upcoming examination.
- Identify weak and unfinished topics.
- Estimate available preparation time.
- Prioritize topics according to urgency and learning needs.
- Identify topics that cannot fit into the available time instead of promising unrealistic completion.

### 📈 Performance Intelligence
- Overall learning progress and average mastery.
- Completed topics and session consistency.
- Planned versus actual study time.
- Areas requiring attention.
- Next-topic recommendations with explanations.

### 🤖 AI Study Coach
- Generate beginner-friendly topic explanations.
- Get revision summaries.
- Practice with five questions and answers.
- Uses subject and topic progress as learning context.
- Communicates with the OpenAI API through a server-side endpoint.

### ⚙️ Settings & Local Persistence
- Manage daily study goals.
- Reset study progress and application data.
- Preserve subjects, sessions, and settings using browser localStorage.

---

## 🛠️ Technology Stack

| Technology | Purpose |
|---|---|
| React | User interface |
| JavaScript | Application logic |
| Vite | Development and build tooling |
| HTML5 | Application structure |
| CSS3 | Styling and responsive design |
| localStorage | Client-side data persistence |
| OpenAI API | Optional AI Study Coach |
| Vercel Functions | Server-side API endpoint |
| Playwright | End-to-end browser testing |
| Node.js Test Runner | Automated unit and API tests |

---

## 🧠 Recommendation System

StudyPilot uses a rule-based recommendation algorithm to prioritize topics.

It considers:
- Exam urgency.
- Topic mastery.
- Topic difficulty.
- Time since last revision.
- Topic completion status.
- Recent skipped sessions.

Topics are ranked according to their calculated priority. The planner uses these recommendations to generate study sessions that fit the available time.

Recommendations include explanations so students can understand why a topic was selected.

Performance summaries are calculated from saved topic and session data rather than generated scores.

---

## 🏗️ Architecture

| File | Responsibility |
|---|---|
| `src/App.jsx` | Main React interface and application state |
| `src/planner.js` | Topic ranking, daily planning, and exam calculations |
| `src/performance.js` | Progress and performance summaries |
| `api/study-coach.js` | Server-side OpenAI Study Coach endpoint |
| `tests/` | Automated tests |
| `playwright.config.js` | Browser testing configuration |

### Data Storage

Application data is stored locally in the browser using:

- `studypilot.subjects.v1`
- `studypilot.sessions.v1`
- `studypilot.settings.v1`

There is currently no application database, account system, or cloud synchronization.

---

## 🚀 Getting Started

### Prerequisites

- Node.js
- npm
- Git

### Installation

Clone the repository:

```bash
git clone https://github.com/RajBhole12/StudyPilot-AI.git
```

Navigate to the project directory:

```bash
cd StudyPilot-AI
```

Install dependencies:

```bash
npm install
```

Start the frontend development server:

```bash
npm run dev
```

Open the local URL displayed in your terminal.

### Production Build

```bash
npm run build
```

### Lint

```bash
npm run lint
```

---

## 🤖 AI Study Coach Setup

The AI Study Coach requires an OpenAI API key.

Create a local environment file using `.env.example` as a reference.

Configure:

```env
OPENAI_API_KEY=your_openai_api_key
```

Optionally configure the model:

```env
OPENAI_MODEL=your_available_model
```

Never expose the API key in frontend code or commit a real `.env` file.

The frontend-only Vite development server does not serve `/api/study-coach`.

To run the serverless API locally, link the project to Vercel and configure its environment variables:

```bash
vercel link
vercel env pull
vercel dev
```

---

## 🧪 Tests and Verification

Run the automated checks:

```bash
npm run lint
npm run build
node --test tests/*.test.js
npm run test:e2e
```

The test suite covers:

- Planner calculations and recommendations.
- Performance summaries.
- Study Coach API validation and error handling.
- API request-body size limits.
- Main application workflows using Playwright.

Playwright uses Chromium, which may need to be installed separately.

---

## 🔐 Security

- OpenAI credentials remain server-side.
- The Study Coach endpoint validates incoming requests.
- Request bodies are limited to 16 KB.
- Oversized requests are rejected.
- API responses are validated before being returned.
- Environment files containing secrets are excluded from Git.

The repository does not configure a shared API rate limiter. A Vercel Firewall rule can be configured separately to limit public endpoint requests.

---

## ☁️ Deployment

StudyPilot can be deployed using Vercel.

The serverless function:

```text
api/study-coach.js
```

is deployed as:

```text
/api/study-coach
```

Configure `OPENAI_API_KEY` under:

**Vercel → Project Settings → Environment Variables**

Select the required deployment environments and redeploy.

---

## 🎯 Problem Statement

Students often struggle to manage multiple subjects, identify weak topics, decide what to study next, and distribute limited study time effectively before examinations.

Traditional fixed timetables do not adapt easily to changes in topic mastery, revision needs, or exam urgency.

## 💡 Solution

StudyPilot provides an interactive study planning workspace where students can organize subjects, track learning progress, receive prioritized recommendations, generate flexible study plans, and monitor their preparation.

Its goal is to make study planning more adaptive, organized, and data-driven.

---

## 🔮 Future Scope

- Cloud synchronization.
- User authentication.
- Study reminders and notifications.
- More advanced learning analytics.
- Enhanced recommendation algorithms.

---

*Study smarter. Stay organized. Make every study session count.*