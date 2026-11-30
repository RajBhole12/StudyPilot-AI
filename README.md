# StudyPilot AI 📚

### An adaptive study planner designed to help students study smarter.

StudyPilot AI is a student-focused study planning application that helps organize subjects, prioritize topics, plan study sessions, and track learning progress.

Instead of relying on a fixed timetable, it recommends what to study next based on exam urgency, topic mastery, difficulty, and revision needs.

---

## ✨ Features

### 📊 Dashboard
- Overview of subjects, completed topics, study sessions, and study time
- Upcoming exams with urgency indicators
- Personalized study recommendations
- Current study plan
- Recent study activity

### 📚 Subject & Topic Management
- Create and manage subjects
- Set examination dates
- Organize subjects into topics
- Track topic mastery
- Set topic difficulty and estimated duration
- Mark topics as completed

### 🧠 Adaptive Study Planner
- Prioritize topics based on multiple factors
- Consider exam urgency and topic mastery
- Account for difficulty and revision timing
- Generate study plans based on available time
- Display explanations for recommendations

### 📈 Progress Tracking
- Overall learning statistics
- Subject-wise mastery
- Completed topics and study sessions
- Weekly study activity
- Areas needing attention
- Dynamic learning insights

### ⚙️ Settings
- Manage student profile
- Set daily study goals
- Reset study progress
- Clear application data

### 💾 Local Data Persistence
Application data is stored locally in the browser using `localStorage`, allowing information to persist after refreshing the page.

---

## 🛠️ Tech Stack

| Technology | Purpose |
|---|---|
| React | UI development |
| JavaScript | Application logic |
| Vite | Development server and build tool |
| HTML5 | Application structure |
| CSS3 | Styling and responsive design |
| localStorage | Client-side data persistence |

---

## 🧠 Recommendation System

StudyPilot uses a rule-based recommendation algorithm to prioritize topics.

The algorithm considers factors including:

- Exam urgency
- Topic mastery
- Topic difficulty
- Time since last revision
- Topic completion status

Topics are ranked according to their calculated priority, and the planner uses these recommendations to generate a study plan that fits the available time.

Each recommendation includes an explanation to help students understand why a topic was selected.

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

Start the development server:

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

## 📁 Project Structure

```text
StudyPilot-AI/
├── public/
├── src/
│   ├── App.jsx
│   ├── App.css
│   ├── planner.js
│   └── ...
├── index.html
├── package.json
├── package-lock.json
├── vite.config.js
└── README.md
```

---

## 🎯 Problem Statement

Students often struggle to manage multiple subjects, identify weak topics, decide what to study next, and distribute limited study time effectively before examinations.

Traditional fixed timetables don't adapt easily to changes in topic mastery, revision needs, or exam urgency.

## 💡 Solution

StudyPilot provides an interactive study planning workspace where students can organize their subjects, track learning progress, receive prioritized recommendations, generate flexible study plans, and monitor their preparation.

The goal is to make study planning more adaptive, organized, and data-driven.

---

## 🔮 Future Scope

- AI-powered study assistance
- Cloud synchronization
- User authentication
- Study reminders and notifications
- More advanced learning analytics
- Enhanced recommendation algorithms

---

## 👨‍💻 Developer

**Raj Bhole**  
Diploma Computer Engineering Student

Developed as a student software project using React and modern frontend technologies.

---

*Study smarter. Stay organized. Make every study session count.*
