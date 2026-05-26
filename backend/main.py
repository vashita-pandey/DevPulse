from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import requests
import os
import json
from groq import Groq
from dotenv import load_dotenv

load_dotenv()

app = FastAPI(title="DevPulse API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

GITHUB_TOKEN = os.getenv("GITHUB_TOKEN")
GROQ_API_KEY = os.getenv("GROQ_API_KEY")
groq_client  = Groq(api_key=GROQ_API_KEY)

HEADERS = {
    "Authorization": f"token {GITHUB_TOKEN}",
    "Accept": "application/vnd.github.v3+json"
}

# ── Models ─────────────────────────────────────────────────────
class PRRequest(BaseModel):
    pr_url: str

# ── Helper: parse GitHub PR URL ────────────────────────────────
def parse_pr_url(url: str):
    # https://github.com/owner/repo/pull/123
    parts = url.strip("/").split("/")
    try:
        idx   = parts.index("pull")
        owner = parts[idx - 2]
        repo  = parts[idx - 1]
        pr_num= parts[idx + 1]
        return owner, repo, int(pr_num)
    except:
        raise HTTPException(status_code=400, detail="Invalid GitHub PR URL")

# ── Helper: AI review of a file diff ──────────────────────────
def review_diff(filename: str, patch: str, language: str) -> dict:
    prompt = f"""You are an expert code reviewer. Review this code diff and provide structured feedback.

File: {filename}
Language: {language}

Diff:
{patch[:3000]}

Return a JSON object with exactly these fields:
{{
  "quality_score": number 0-100,
  "issues": [
    {{
      "type": "bug/security/performance/style/logic",
      "severity": "critical/high/medium/low",
      "description": "clear description of the issue",
      "line_hint": "approximate area in the code"
    }}
  ],
  "highlights": ["positive thing 1", "positive thing 2"],
  "summary": "2-3 sentence overall assessment",
  "suggestions": ["actionable suggestion 1", "actionable suggestion 2"]
}}

Return ONLY the JSON object."""

    response = groq_client.chat.completions.create(
        model="llama-3.3-70b-versatile",
        messages=[{"role": "user", "content": prompt}],
        temperature=0.2
    )
    raw = response.choices[0].message.content.strip()
    if "```" in raw:
        raw = raw.split("```")[1]
        if raw.startswith("json"): raw = raw[4:]
    try:
        return json.loads(raw)
    except:
        return {
            "quality_score": 50,
            "issues": [],
            "highlights": [],
            "summary": "Could not parse review.",
            "suggestions": []
        }

# ── Routes ─────────────────────────────────────────────────────
@app.get("/")
def root():
    return {"status": "DevPulse API running"}

@app.post("/analyze-pr")
def analyze_pr(req: PRRequest):
    owner, repo, pr_num = parse_pr_url(req.pr_url)

    # Fetch PR metadata
    pr_res = requests.get(
        f"https://api.github.com/repos/{owner}/{repo}/pulls/{pr_num}",
        headers=HEADERS
    )
    if pr_res.status_code != 200:
        raise HTTPException(status_code=404, detail="PR not found")
    pr = pr_res.json()

    # Fetch files changed
    files_res = requests.get(
        f"https://api.github.com/repos/{owner}/{repo}/pulls/{pr_num}/files",
        headers=HEADERS
    )
    files = files_res.json()

    # Review each file with a patch
    reviewed_files = []
    total_score    = 0
    score_count    = 0
    all_issues     = []

    for f in files[:8]:  # limit to 8 files
        filename = f.get("filename", "")
        patch    = f.get("patch", "")
        if not patch:
            continue

        ext = filename.split(".")[-1] if "." in filename else "unknown"
        lang_map = {"py":"Python","js":"JavaScript","ts":"TypeScript",
                    "jsx":"React","tsx":"React","java":"Java",
                    "cpp":"C++","c":"C","go":"Go","rs":"Rust"}
        language = lang_map.get(ext, ext.upper())

        review = review_diff(filename, patch, language)
        total_score  += review.get("quality_score", 50)
        score_count  += 1
        all_issues   += review.get("issues", [])

        reviewed_files.append({
            "filename":      filename,
            "language":      language,
            "additions":     f.get("additions", 0),
            "deletions":     f.get("deletions", 0),
            "status":        f.get("status", "modified"),
            "review":        review
        })

    overall_score = int(total_score / score_count) if score_count > 0 else 0

    # Count issues by severity
    severity_counts = {"critical":0, "high":0, "medium":0, "low":0}
    for issue in all_issues:
        sev = issue.get("severity", "low")
        severity_counts[sev] = severity_counts.get(sev, 0) + 1

    return {
        "pr": {
            "title":     pr.get("title"),
            "author":    pr.get("user", {}).get("login"),
            "state":     pr.get("state"),
            "created_at":pr.get("created_at"),
            "body":      pr.get("body", "")[:500],
            "url":       pr.get("html_url"),
            "additions": pr.get("additions"),
            "deletions": pr.get("deletions"),
            "changed_files": pr.get("changed_files"),
        },
        "overall_score":    overall_score,
        "severity_counts":  severity_counts,
        "total_issues":     len(all_issues),
        "files":            reviewed_files,
        "repo":             f"{owner}/{repo}",
        "pr_number":        pr_num,
    }

@app.get("/repo-prs/{owner}/{repo}")
def get_repo_prs(owner: str, repo: str):
    res = requests.get(
        f"https://api.github.com/repos/{owner}/{repo}/pulls?state=all&per_page=10",
        headers=HEADERS
    )
    if res.status_code != 200:
        raise HTTPException(status_code=404, detail="Repo not found")
    prs = res.json()
    return [{
        "number":     p["number"],
        "title":      p["title"],
        "author":     p["user"]["login"],
        "state":      p["state"],
        "created_at": p["created_at"],
        "url":        p["html_url"],
        "additions":  p.get("additions", 0),
        "deletions":  p.get("deletions", 0),
    } for p in prs]