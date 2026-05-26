# 🔍 DevPulse — AI-Powered Code Review Platform

Paste any GitHub Pull Request URL and get an instant AI-powered code review.

## What it does
- Fetches real PR diffs from GitHub API
- Reviews each changed file using **LLaMA 3.3 70B** via Groq
- Detects bugs, security issues, performance problems, style violations
- Gives a **quality score (0–100)** per file and overall
- Shows highlights and actionable suggestions

## Demo
Analyzed a real Facebook/React PR (#31959) — scored 80/100, detected 6 issues across 3 TypeScript files.

## Tech stack
**Frontend:** React + Vite + Lucide icons  
**Backend:** FastAPI (Python) + uvicorn  
**AI:** Groq API (LLaMA 3.3 70B)  
**Data:** GitHub REST API  

## Run locally

### Backend
```bash
cd backend
pip install -r requirements.txt
# Add GROQ_API_KEY and GITHUB_TOKEN to .env
uvicorn main:app --reload --port 8000
```

### Frontend
```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`