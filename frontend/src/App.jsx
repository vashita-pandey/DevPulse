import { useState } from "react"
import axios from "axios"
import { Search, GitPullRequest, AlertTriangle, CheckCircle, 
         XCircle, ChevronDown, ChevronUp, Star, Zap, Shield, 
         Code, TrendingUp } from "lucide-react"

const API = "http://localhost:8000"

const severityColor = {
  critical: "#e05c2a",
  high:     "#f0c040",
  medium:   "#3b8bd4",
  low:      "#1d9e75"
}

const typeIcon = {
  bug:         "🐛",
  security:    "🔒",
  performance: "⚡",
  style:       "🎨",
  logic:       "🧠"
}

function ScoreGauge({ score }) {
  const color = score >= 80 ? "#1d9e75" : score >= 60 ? "#f0c040" : "#e05c2a"
  const label = score >= 80 ? "Excellent" : score >= 60 ? "Good" : score >= 40 ? "Needs Work" : "Poor"
  return (
    <div style={{ textAlign:"center", padding:"1.5rem" }}>
      <div style={{
        width:120, height:120, borderRadius:"50%",
        border:`8px solid ${color}`, display:"flex",
        flexDirection:"column", alignItems:"center",
        justifyContent:"center", margin:"0 auto 0.5rem",
        background:"#1a1d27"
      }}>
        <div style={{ fontSize:32, fontWeight:700, color }}>{score}</div>
        <div style={{ fontSize:11, color:"#888" }}>/ 100</div>
      </div>
      <div style={{ fontSize:14, fontWeight:600, color }}>{label}</div>
    </div>
  )
}

function IssueCard({ issue }) {
  const color = severityColor[issue.severity] || "#888"
  return (
    <div style={{
      background:"#1a1d27", border:`1px solid ${color}33`,
      borderLeft:`3px solid ${color}`, borderRadius:"0 8px 8px 0",
      padding:"0.75rem 1rem", marginBottom:"0.5rem"
    }}>
      <div style={{ display:"flex", justifyContent:"space-between", marginBottom:4 }}>
        <span style={{ fontSize:12, fontWeight:600, color }}>
          {typeIcon[issue.type] || "⚠️"} {issue.type?.toUpperCase()}
        </span>
        <span style={{
          fontSize:11, fontWeight:600, color,
          background:`${color}22`, padding:"2px 8px", borderRadius:20
        }}>
          {issue.severity?.toUpperCase()}
        </span>
      </div>
      <div style={{ fontSize:13, color:"#ccc" }}>{issue.description}</div>
      {issue.line_hint && (
        <div style={{ fontSize:11, color:"#666", marginTop:4 }}>📍 {issue.line_hint}</div>
      )}
    </div>
  )
}

function FileCard({ file }) {
  const [open, setOpen] = useState(false)
  const review  = file.review || {}
  const score   = review.quality_score || 0
  const color   = score >= 80 ? "#1d9e75" : score >= 60 ? "#f0c040" : "#e05c2a"
  const issues  = review.issues || []
  const critical= issues.filter(i => i.severity === "critical" || i.severity === "high").length

  return (
    <div style={{
      background:"#1a1d27", border:"1px solid #2a2d3a",
      borderRadius:10, marginBottom:"0.75rem", overflow:"hidden"
    }}>
      <div
        onClick={() => setOpen(!open)}
        style={{
          display:"flex", alignItems:"center", justifyContent:"space-between",
          padding:"0.875rem 1.25rem", cursor:"pointer"
        }}
      >
        <div style={{ display:"flex", alignItems:"center", gap:12 }}>
          <Code size={16} color="#888" />
          <span style={{ fontSize:14, color:"#eee" }}>{file.filename}</span>
          <span style={{ fontSize:11, color:"#888", background:"#ffffff11",
            padding:"2px 8px", borderRadius:20 }}>{file.language}</span>
          <span style={{ fontSize:11, color:"#1d9e75" }}>+{file.additions}</span>
          <span style={{ fontSize:11, color:"#e05c2a" }}>-{file.deletions}</span>
        </div>
        <div style={{ display:"flex", alignItems:"center", gap:12 }}>
          {critical > 0 && (
            <span style={{ fontSize:11, color:"#e05c2a", fontWeight:600 }}>
              ⚠️ {critical} critical
            </span>
          )}
          <div style={{
            width:36, height:36, borderRadius:"50%",
            border:`3px solid ${color}`, display:"flex",
            alignItems:"center", justifyContent:"center",
            fontSize:12, fontWeight:700, color
          }}>{score}</div>
          {open ? <ChevronUp size={16} color="#888" /> : <ChevronDown size={16} color="#888" />}
        </div>
      </div>

      {open && (
        <div style={{ padding:"0 1.25rem 1.25rem", borderTop:"1px solid #2a2d3a" }}>
          <div style={{ paddingTop:"1rem" }}>
            <p style={{ fontSize:13, color:"#aaa", marginBottom:"1rem", lineHeight:1.6 }}>
              {review.summary}
            </p>

            {issues.length > 0 && (
              <>
                <div style={{ fontSize:12, fontWeight:600, color:"#888",
                  textTransform:"uppercase", letterSpacing:"0.05em", marginBottom:"0.5rem" }}>
                  Issues ({issues.length})
                </div>
                {issues.map((issue, i) => <IssueCard key={i} issue={issue} />)}
              </>
            )}

            {review.highlights?.length > 0 && (
              <div style={{ marginTop:"1rem" }}>
                <div style={{ fontSize:12, fontWeight:600, color:"#888",
                  textTransform:"uppercase", letterSpacing:"0.05em", marginBottom:"0.5rem" }}>
                  ✅ Highlights
                </div>
                {review.highlights.map((h, i) => (
                  <div key={i} style={{ fontSize:13, color:"#1d9e75",
                    padding:"4px 0", borderBottom:"1px solid #1a2a1a" }}>
                    • {h}
                  </div>
                ))}
              </div>
            )}

            {review.suggestions?.length > 0 && (
              <div style={{ marginTop:"1rem" }}>
                <div style={{ fontSize:12, fontWeight:600, color:"#888",
                  textTransform:"uppercase", letterSpacing:"0.05em", marginBottom:"0.5rem" }}>
                  💡 Suggestions
                </div>
                {review.suggestions.map((s, i) => (
                  <div key={i} style={{ fontSize:13, color:"#aaa", padding:"4px 0" }}>• {s}</div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export default function App() {
  const [prUrl, setPrUrl]     = useState("")
  const [loading, setLoading] = useState(false)
  const [result, setResult]   = useState(null)
  const [error, setError]     = useState("")

  const SAMPLE_PRS = [
    "https://github.com/facebook/react/pull/31959",
    "https://github.com/expressjs/express/pull/5944",
    "https://github.com/axios/axios/pull/6874",
  ]

  async function analyze() {
    if (!prUrl.trim()) return
    setLoading(true)
    setError("")
    setResult(null)
    try {
      const res = await axios.post(`${API}/analyze-pr`, { pr_url: prUrl })
      setResult(res.data)
    } catch (e) {
      setError(e.response?.data?.detail || "Failed to analyze PR. Check the URL and try again.")
    }
    setLoading(false)
  }

  return (
    <div style={{ maxWidth:900, margin:"0 auto", padding:"2rem 1rem" }}>
      {/* Header */}
      <div style={{ textAlign:"center", marginBottom:"2rem" }}>
        <div style={{ display:"flex", alignItems:"center", justifyContent:"center",
          gap:12, marginBottom:"0.5rem" }}>
          <GitPullRequest size={32} color="#7f77dd" />
          <h1 style={{ fontSize:32, fontWeight:700 }}>DevPulse</h1>
        </div>
        <p style={{ color:"#888", fontSize:14 }}>
          AI-powered code review — paste any GitHub PR URL
        </p>
      </div>

      {/* Input */}
      <div style={{ display:"flex", gap:8, marginBottom:"1rem" }}>
        <input
          value={prUrl}
          onChange={e => setPrUrl(e.target.value)}
          onKeyDown={e => e.key === "Enter" && analyze()}
          placeholder="https://github.com/owner/repo/pull/123"
          style={{
            flex:1, background:"#1a1d27", border:"1px solid #2a2d3a",
            borderRadius:8, padding:"0.75rem 1rem", color:"#eee",
            fontSize:14, outline:"none"
          }}
        />
        <button
          onClick={analyze}
          disabled={loading}
          style={{
            background:"#7f77dd", color:"#fff", border:"none",
            borderRadius:8, padding:"0.75rem 1.25rem", cursor:"pointer",
            fontSize:14, fontWeight:600, display:"flex", alignItems:"center", gap:6,
            opacity: loading ? 0.7 : 1
          }}
        >
          <Search size={16} />
          {loading ? "Analyzing..." : "Analyze"}
        </button>
      </div>

      {/* Sample PRs */}
      <div style={{ marginBottom:"1.5rem" }}>
        <span style={{ fontSize:12, color:"#666" }}>Try a sample: </span>
        {SAMPLE_PRS.map((url, i) => (
          <button key={i} onClick={() => setPrUrl(url)}
            style={{ background:"none", border:"none", color:"#7f77dd",
              fontSize:12, cursor:"pointer", marginLeft:8, textDecoration:"underline" }}>
            PR #{url.split("/").pop()}
          </button>
        ))}
      </div>

      {error && (
        <div style={{ background:"#3a1a1a", border:"1px solid #e05c2a",
          borderRadius:8, padding:"1rem", marginBottom:"1rem", color:"#e05c2a", fontSize:14 }}>
          ⚠️ {error}
        </div>
      )}

      {loading && (
        <div style={{ textAlign:"center", padding:"3rem", color:"#888" }}>
          <div style={{ fontSize:32, marginBottom:"1rem" }}>🔍</div>
          <p>Analyzing pull request with AI...</p>
          <p style={{ fontSize:12, marginTop:"0.5rem" }}>This takes 15–30 seconds</p>
        </div>
      )}

      {result && (
        <>
          {/* PR Info */}
          <div style={{ background:"#1a1d27", border:"1px solid #2a2d3a",
            borderRadius:12, padding:"1.25rem", marginBottom:"1rem" }}>
            <div style={{ display:"flex", justifyContent:"space-between",
              alignItems:"flex-start", flexWrap:"wrap", gap:12 }}>
              <div>
                <h2 style={{ fontSize:18, marginBottom:4 }}>{result.pr.title}</h2>
                <div style={{ fontSize:13, color:"#888" }}>
                  by <span style={{ color:"#7f77dd" }}>@{result.pr.author}</span>
                  {" · "}{result.repo} #{result.pr_number}
                  {" · "}<span style={{ color: result.pr.state === "open" ? "#1d9e75" : "#888" }}>
                    {result.pr.state}
                  </span>
                </div>
              </div>
              <ScoreGauge score={result.overall_score} />
            </div>

            {/* Stats */}
            <div style={{ display:"flex", gap:16, flexWrap:"wrap", marginTop:"1rem" }}>
              {[
                { label:"Files changed", value: result.pr.changed_files, icon:"📁" },
                { label:"Additions",     value:`+${result.pr.additions}`, icon:"✅", color:"#1d9e75" },
                { label:"Deletions",     value:`-${result.pr.deletions}`, icon:"❌", color:"#e05c2a" },
                { label:"Total issues",  value: result.total_issues, icon:"⚠️" },
                { label:"Critical",      value: result.severity_counts.critical, icon:"🔴", color:"#e05c2a" },
                { label:"High",          value: result.severity_counts.high, icon:"🟡", color:"#f0c040" },
              ].map((s, i) => (
                <div key={i} style={{ background:"#0f1117", borderRadius:8,
                  padding:"0.5rem 0.75rem", minWidth:80 }}>
                  <div style={{ fontSize:11, color:"#888" }}>{s.label}</div>
                  <div style={{ fontSize:18, fontWeight:600, color: s.color || "#eee" }}>
                    {s.icon} {s.value}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Files */}
          <h3 style={{ fontSize:16, marginBottom:"0.75rem", color:"#ccc" }}>
            📂 File Reviews ({result.files.length})
          </h3>
          {result.files.map((file, i) => <FileCard key={i} file={file} />)}
        </>
      )}
    </div>
  )
}