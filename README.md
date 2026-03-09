# ⬡ CodePulse

### Developer Productivity Hub

**A full-stack web app built with React + FastAPI + SQLite**  
AI-powered code review · Snippet vault · Pomodoro focus timer · Activity tracking

![Version](https://img.shields.io/badge/version-4.0.0-00ffc8?style=for-the-badge)
![React](https://img.shields.io/badge/React-18-61dafb?style=for-the-badge&logo=react)
![FastAPI](https://img.shields.io/badge/FastAPI-0.115-009688?style=for-the-badge&logo=fastapi)
![Python](https://img.shields.io/badge/Python-3.11+-3572A5?style=for-the-badge&logo=python)
![SQLite](https://img.shields.io/badge/SQLite-Database-003b57?style=for-the-badge&logo=sqlite)

[Live Demo](#) · [API Docs](http://localhost:8000/api/docs) · [Report Bug](../../issues)

![CodePulse Screenshot](https://i.imgur.com/placeholder.png)

</div>

---

## 📌 About

CodePulse is a **full-stack developer productivity application** I built to solve a real problem — keeping track of reusable code snippets, staying focused during deep work sessions, and getting instant feedback on code quality.

It features a **React frontend** with a custom design system, a **FastAPI Python backend** with JWT authentication, **SQLite database** for persistent storage, and **Claude AI integration** for real-time code review.

---

## ✨ Features

### 🔐 Authentication
- Secure register & login with JWT tokens (24h expiry)
- Passwords hashed with PBKDF2-SHA256 (310,000 iterations)
- Protected routes — all data is per-user

### 📊 Dashboard
- Real-time stats pulled from your actual usage
- Recent focus sessions and snippets at a glance
- Quick action shortcuts to every feature

### 🤖 AI Code Review
- Paste any code and get instant senior-level feedback
- Powered by Claude AI (Anthropic API)
- Returns: quality score, grade, issues by severity, suggestions, strengths
- Supports Python, TypeScript, JavaScript, Go, Rust

### ❏ Snippet Vault
- Full CRUD — create, read, update, delete snippets
- Search by title, language, or tags
- Star favourites, track copy count
- Persistent SQLite storage per user

### ⏱ Focus Timer
- Pomodoro technique (25 / 5 / 15 minute modes)
- Every session saved to database with task + mood
- Session history and streak tracking
- Mood-based music suggestions (Flow, Creative, Debug, Grind)

### 📈 Activity Tracker
- Real contribution heatmap built from your focus sessions
- Language breakdown chart from your snippets
- All data is live — no dummy numbers

---

## 🏗 Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18, Vite, CSS Custom Properties |
| Backend | Python 3.11+, FastAPI 0.115 |
| Database | SQLite with WAL mode |
| Auth | JWT (python-jose), PBKDF2-SHA256 |
| AI | Anthropic Claude API |
| Fonts | Syne + JetBrains Mono |

---

## 🚀 Getting Started

### Prerequisites
- Node.js 18+
- Python 3.11+

### 1. Clone the repo
```bash
git clone https://github.com/YOUR_USERNAME/codepulse.git
cd codepulse
```

### 2. Start the backend
```bash
cd backend
pip install -r requirements.txt
uvicorn main:app --reload
# API running at http://localhost:8000
# Swagger docs at http://localhost:8000/api/docs
```

### 3. Start the frontend
```bash
cd frontend
npm install
npm run dev
# App running at http://localhost:5173
```

### 4. Add your Anthropic API key (for AI Review)
In `frontend/src/App.jsx`, find:
```js
const ANTHROPIC_KEY = "YOUR_KEY_HERE";
```
Replace with your key from [console.anthropic.com](https://console.anthropic.com)

---

## 📡 API Reference

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/api/health` | ❌ | Health check + uptime |
| POST | `/api/auth/register` | ❌ | Create account |
| POST | `/api/auth/login` | ❌ | Get JWT token |
| GET | `/api/auth/me` | ✅ | Current user info |
| GET | `/api/snippets` | ✅ | List snippets (search/filter) |
| POST | `/api/snippets` | ✅ | Create snippet |
| PATCH | `/api/snippets/:id` | ✅ | Update snippet |
| DELETE | `/api/snippets/:id` | ✅ | Delete snippet |
| POST | `/api/snippets/:id/copy` | ✅ | Track copy count |
| POST | `/api/focus/start` | ✅ | Start focus session |
| POST | `/api/focus/:id/complete` | ✅ | Complete session |
| GET | `/api/focus/history` | ✅ | Session history |
| GET | `/api/activity/stats` | ✅ | Real usage stats |

Full interactive docs at **`/api/docs`** (Swagger UI).

---

## 📁 Project Structure

```
codepulse/
├── frontend/                  # React 18 + Vite
│   ├── src/
│   │   ├── App.jsx            # Full app — all components, auth, API
│   │   └── main.jsx           # React entry point
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
│
├── backend/                   # Python FastAPI
│   ├── main.py                # All routes, auth, DB logic
│   └── requirements.txt
│
├── .gitignore
└── README.md
```

---

## 🔮 Roadmap

- [ ] GitHub OAuth for real commit/PR activity data
- [ ] PostgreSQL migration for production scale
- [ ] VS Code extension for snippet sync
- [ ] WebSocket real-time collaboration
- [ ] Mobile responsive layout
- [ ] Dark/light theme toggle
- [ ] Export snippets as Gist

---

## 🙋 Author

**Your Name**  
[![GitHub](https://img.shields.io/badge/GitHub-yourhandle-181717?style=flat&logo=github)](https://github.com/YOUR_USERNAME)
[![LinkedIn](https://img.shields.io/badge/LinkedIn-yourname-0077b5?style=flat&logo=linkedin)](https://linkedin.com/in/YOUR_USERNAME)

---

## 📄 License

MIT — feel free to use this project in your own portfolio.
