# 🚀 The Last-Minute Life Saver

> An AI-powered productivity companion that proactively helps you plan, prioritize, and complete tasks before deadlines are missed.

![Next.js](https://img.shields.io/badge/Next.js-15-black?style=for-the-badge&logo=next.js)
![Gemini](https://img.shields.io/badge/Google%20Gemini-Pro-blue?style=for-the-badge&logo=google)
![Google AI Studio](https://img.shields.io/badge/Google%20AI%20Studio-Deployed-green?style=for-the-badge&logo=google)

---

## 📌 Problem Statement

**Problem Statement 1 — The Last-Minute Life Saver**

Students, professionals, and entrepreneurs frequently miss deadlines, assignments, meetings, bill payments, and important commitments. Existing productivity tools rely on passive reminders that are easy to ignore and do little to actually help users complete their tasks.

---

## 💡 Solution Overview

The Last-Minute Life Saver is a fully agentic AI productivity companion built with Google Gemini Pro. Unlike traditional to-do apps, it actively engages with users — analyzing their workload, predicting crunch points, and autonomously helping them take action before it's too late.

---

## ✨ Key Features

### 🗂️ Mission Dashboard
- Central hub with an AI Morning Brief generated fresh each session
- Real-time overview of fire drills, plan progress, consistency score, and defense rating
- Top focus priority surfaced automatically by the AI

### ✅ Deadline Action Desk
- Intelligent task intake with urgency and complexity analysis
- AI-generated step-by-step action plans for each task
- Proactive deadline warnings based on current workload

### 🔥 Consistency Builder
- Habit and goal tracking with streak monitoring
- Personalized recommendations based on past behavior
- AI nudges to keep users on track day over day

### 📅 Focus Time-Blocker
- Smart calendar integration for scheduling focus sessions
- AI-powered time allocation based on task priority and energy levels
- Conflict detection and automatic rescheduling suggestions

### 🚨 AI Emergency Coordinator
- Detects and escalates critical last-minute tasks
- Triage mode: breaks overwhelming situations into immediate next steps
- Calm, structured guidance under high-pressure deadlines

### 🎙️ Voice-Enabled Assistance
- Hands-free task input and status queries
- Voice-activated emergency mode for urgent situations

---

## 🛠️ Technologies Used

| Category | Technology |
|---|---|
| Frontend Framework | Next.js 15 (App Router) |
| Language | TypeScript |
| Styling | Tailwind CSS |
| AI Model | Google Gemini Pro Latest |
| AI Platform | Google AI Studio |
| Database & Auth | Firebase (Firestore + Auth) |
| Calendar | Google Calendar API |
| Spreadsheet Sync | Google Sheets API |
| Voice | Web Speech API + Gemini Voice |
| Deployment | Google AI Studio (Cloud) |

---

## 🔧 Google Technologies Utilized

- **Google AI Studio** — Core development and deployment platform
- **Gemini Pro Latest** — Powers all AI features: morning briefs, task analysis, emergency coordination, and personalized recommendations
- **Gemini API** — Backend model calls for agentic task planning and real-time intelligence
- **Firebase Firestore** — Real-time database for task storage, habit tracking, and user progress
- **Firebase Authentication** — Secure user login and session management
- **Google Calendar API** — Reads and writes calendar events; Focus Time-Blocker syncs sessions directly to the user's calendar
- **Google Sheets API** — Exports task data, habit logs, and productivity reports to Google Sheets for analysis
- **Web Speech API + Gemini Voice** — Voice-enabled task input, voice commands, and hands-free emergency mode

---

## 🚀 Getting Started (Local Development)

```bash
# Clone the repository
git clone https://github.com/YOUR_USERNAME/last-minute-life-saver.git
cd last-minute-life-saver

# Install dependencies
npm install

# Add your Gemini API key
cp .env.example .env.local
# Edit .env.local and add: GEMINI_API_KEY=your_key_here

# Run the development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) to view the app.

---

## 📁 Project Structure

```
├── app/
│   ├── page.tsx              # Mission Dashboard
│   ├── deadline-desk/        # Deadline Action Desk
│   ├── consistency/          # Consistency Builder
│   ├── time-blocker/         # Focus Time-Blocker
│   └── emergency/            # AI Emergency Coordinator
├── components/
│   ├── ui/                   # Shared UI components
│   └── ai/                   # AI-powered components
├── lib/
│   ├── gemini.ts             # Gemini API integration
│   ├── firebase.ts           # Firebase Firestore & Auth
│   ├── calendar.ts           # Google Calendar API
│   ├── sheets.ts             # Google Sheets API
│   └── voice.ts              # Web Speech API + Voice assistance
└── public/
```

---

## 🏆 Hackathon Submission

- **Event:** BlockseBlock Hackathon — June 2026
- **Problem Statement:** Problem Statement 1 — The Last-Minute Life Saver
- **Deadline:** June 29, 2026, 2:00 PM

---

## 📄 License

MIT License — feel free to build on this!
