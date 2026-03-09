import { useState, useEffect, useRef, useCallback } from "react";

// ============================================================
// CodePulse v4 — Full-Stack Developer Productivity Hub
// Real API · JWT Auth · No dummy data
// ============================================================

const API = "http://localhost:8000";
const TABS = ["Dashboard", "AI Review", "Snippets", "Focus", "Activity"];
const MOODS = [
  { label: "Flow State", emoji: "⚡", color: "#00ffc8", bpm: "120-140 BPM Deep Focus" },
  { label: "Creative",   emoji: "🎨", color: "#ff6b6b", bpm: "Lo-fi & Ambient" },
  { label: "Debugging",  emoji: "🔍", color: "#ffd93d", bpm: "90-100 BPM Calm" },
  { label: "Grinding",   emoji: "💪", color: "#c77dff", bpm: "140+ BPM Energetic" },
];

// ─── API Client ─────────────────────────────────────────────
function apiFetch(path, options = {}, token = null) {
  const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
  if (token) headers["Authorization"] = `Bearer ${token}`;
  return fetch(`${API}${path}`, { ...options, headers })
    .then(async r => {
      if (!r.ok) {
        const err = await r.json().catch(() => ({ detail: r.statusText }));
        throw new Error(err.detail || "Request failed");
      }
      return r.status === 204 ? null : r.json();
    });
}

// ─── AI Review via Anthropic ────────────────────────────────
// TODO: Replace with your key from console.anthropic.com
const ANTHROPIC_KEY = ""; // Get free key: console.anthropic.com → API Keys

async function reviewCode(code, language) {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": ANTHROPIC_KEY,
      "anthropic-version": "2023-06-01",
      "anthropic-dangerous-direct-browser-access": "true",
    },
    body: JSON.stringify({
      model: "claude-sonnet-4-20250514",
      max_tokens: 1000,
      system: `You are a senior software engineer doing a code review. Be concise.
Return ONLY a JSON object with no markdown, no preamble:
{"score":<0-100>,"grade":"A+"|"A"|"B+"|"B"|"C"|"D","summary":"<one sentence>","issues":[{"severity":"critical"|"warning"|"info","line":"<approx line number>","message":"<issue text>"}],"suggestions":["<tip1>","<tip2>","<tip3>"],"positives":["<good1>","<good2>"]}`,
      messages: [{ role: "user", content: `Review this ${language} code:\n\n${code}` }],
    }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.error?.message || `API error ${res.status}`);
  }
  const data = await res.json();
  const text = data.content?.map(c => c.text || "").join("") || "{}";
  const clean = text.replace(/```json|```/g, "").trim();
  return JSON.parse(clean);
}

function cn(...c) { return c.filter(Boolean).join(" "); }

// ═══════════════════════════════════════════════════════════
// AUTH CONTEXT
// ═══════════════════════════════════════════════════════════
function useAuth() {
  const [token, setToken] = useState(() => localStorage.getItem("cp_token") || null);
  const [user,  setUser]  = useState(() => { try { return JSON.parse(localStorage.getItem("cp_user")); } catch { return null; } });

  const login = useCallback(async (username, password) => {
    const data = await apiFetch("/api/auth/login", {
      method: "POST", body: JSON.stringify({ username, password }),
    });
    localStorage.setItem("cp_token", data.access_token);
    localStorage.setItem("cp_user",  JSON.stringify(data.user));
    setToken(data.access_token);
    setUser(data.user);
  }, []);

  const register = useCallback(async (username, email, password) => {
    const data = await apiFetch("/api/auth/register", {
      method: "POST", body: JSON.stringify({ username, email, password }),
    });
    localStorage.setItem("cp_token", data.access_token);
    localStorage.setItem("cp_user",  JSON.stringify(data.user));
    setToken(data.access_token);
    setUser(data.user);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem("cp_token");
    localStorage.removeItem("cp_user");
    setToken(null); setUser(null);
  }, []);

  return { token, user, login, register, logout, authed: !!token };
}

// ═══════════════════════════════════════════════════════════
// LOGIN / REGISTER PAGE
// ═══════════════════════════════════════════════════════════
function AuthPage({ onLogin, onRegister }) {
  const [mode,  setMode]  = useState("login");
  const [form,  setForm]  = useState({ username: "", email: "", password: "" });
  const [error, setError] = useState(null);
  const [busy,  setBusy]  = useState(false);

  const set = (k, v) => setForm(p => ({ ...p, [k]: v }));

  const submit = async () => {
    setBusy(true); setError(null);
    try {
      if (mode === "login")    await onLogin(form.username, form.password);
      else                     await onRegister(form.username, form.email, form.password);
    } catch (e) { setError(e.message); }
    setBusy(false);
  };

  return (
    <div className="auth-page">
      <div className="auth-glow-1" />
      <div className="auth-glow-2" />
      <div className="auth-box">
        <div className="auth-logo">
          <span className="auth-logo-mark">⬡</span>
          <div>
            <div className="auth-logo-name">CodePulse</div>
            <div className="auth-logo-sub">Developer Productivity Hub</div>
          </div>
        </div>

        <div className="auth-tabs">
          <button className={cn("auth-tab", mode === "login" && "active")} onClick={() => { setMode("login"); setError(null); }}>Sign In</button>
          <button className={cn("auth-tab", mode === "register" && "active")} onClick={() => { setMode("register"); setError(null); }}>Create Account</button>
        </div>

        <div className="auth-fields">
          <div className="auth-field">
            <label>Username</label>
            <input value={form.username} onChange={e => set("username", e.target.value)}
              placeholder="yourname" onKeyDown={e => e.key === "Enter" && submit()} />
          </div>
          {mode === "register" && (
            <div className="auth-field">
              <label>Email</label>
              <input value={form.email} type="email" onChange={e => set("email", e.target.value)}
                placeholder="you@example.com" onKeyDown={e => e.key === "Enter" && submit()} />
            </div>
          )}
          <div className="auth-field">
            <label>Password</label>
            <input value={form.password} type="password" onChange={e => set("password", e.target.value)}
              placeholder="••••••••" onKeyDown={e => e.key === "Enter" && submit()} />
          </div>
        </div>

        {error && <div className="auth-error">{error}</div>}

        <button className="auth-submit" onClick={submit} disabled={busy}>
          {busy ? <span className="spin">◌</span> : mode === "login" ? "Sign In →" : "Create Account →"}
        </button>

        <p className="auth-hint">
          {mode === "login" ? "No account? " : "Already have one? "}
          <button className="auth-link" onClick={() => { setMode(mode === "login" ? "register" : "login"); setError(null); }}>
            {mode === "login" ? "Create one free" : "Sign in"}
          </button>
        </p>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════
// DASHBOARD
// ═══════════════════════════════════════════════════════════
function Dashboard({ token, user, setActiveTab }) {
  const [stats, setStats] = useState(null);
  const [history, setHistory] = useState([]);
  const [snippets, setSnippets] = useState([]);

  useEffect(() => {
    apiFetch("/api/activity/stats", {}, token).then(setStats).catch(() => {});
    apiFetch("/api/focus/history?limit=5", {}, token).then(setHistory).catch(() => {});
    apiFetch("/api/snippets?limit=5", {}, token).then(setSnippets).catch(() => {});
  }, [token]);

  const statCards = stats ? [
    { label: "Snippets Created",    value: stats.snippets_created,     icon: "❏", color: "#00ffc8" },
    { label: "Focus Sessions",      value: stats.focus_sessions_total, icon: "◎", color: "#ff6b6b" },
    { label: "Focus Minutes",       value: stats.focus_minutes_total,  icon: "⏱", color: "#ffd93d" },
    { label: "Today's Sessions",    value: stats.focus_sessions_today, icon: "⬡", color: "#c77dff" },
  ] : [];

  return (
    <div className="tab-content fade-in">
      <div className="section-header">
        <h2>Welcome back, <span className="gradient-text">{user?.username}</span> 👋</h2>
        <p className="subtext">Here's your productivity snapshot.</p>
      </div>

      {stats ? (
        <div className="stats-grid">
          {statCards.map(s => (
            <div key={s.label} className="stat-card" style={{ "--accent": s.color }}>
              <div className="stat-icon">{s.icon}</div>
              <div className="stat-body">
                <div className="stat-value">{s.value}</div>
                <div className="stat-label">{s.label}</div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="stats-grid">
          {[1,2,3,4].map(i => <div key={i} className="stat-card skeleton" />)}
        </div>
      )}

      <div className="two-col">
        <div className="card">
          <div className="card-title">Recent Focus Sessions</div>
          {history.length === 0 ? (
            <div className="empty-small">No sessions yet — start your first focus session!</div>
          ) : (
            <div className="commit-list">
              {history.map(s => (
                <div key={s.id} className="commit-row">
                  <span className={cn("commit-dot", s.completed ? "success" : "warning")} />
                  <div className="commit-info">
                    <span className="commit-msg">{s.task}</span>
                    <span className="commit-hash">{s.mode} · {s.duration_seconds ? `${Math.round(s.duration_seconds/60)}m` : "in progress"}</span>
                  </div>
                  <span className="commit-time">{new Date(s.started_at).toLocaleDateString()}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-title">Recent Snippets</div>
          {snippets.length === 0 ? (
            <div className="empty-small">No snippets yet — save your first code snippet!</div>
          ) : (
            <div className="commit-list">
              {snippets.map(s => (
                <div key={s.id} className="commit-row">
                  <span className="commit-dot success" />
                  <div className="commit-info">
                    <span className="commit-msg">{s.title}</span>
                    <span className="commit-hash">{s.language} · {s.copies} copies</span>
                  </div>
                  <span className="commit-time">{s.starred ? "⭐" : ""}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="quick-actions">
        <div className="card-title" style={{ marginBottom: 16 }}>Quick Actions</div>
        <div className="action-grid">
          {[
            { icon: "◈", label: "AI Code Review", tab: "AI Review", color: "#00ffc8" },
            { icon: "❏", label: "Save Snippet",   tab: "Snippets",  color: "#ff6b6b" },
            { icon: "◎", label: "Start Focus",    tab: "Focus",     color: "#ffd93d" },
            { icon: "⎇", label: "View Activity",  tab: "Activity",  color: "#c77dff" },
          ].map(a => (
            <button key={a.label} className="action-btn" style={{ "--c": a.color }}
              onClick={() => setActiveTab(a.tab)}>
              <span className="action-icon">{a.icon}</span>
              <span>{a.label}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════
// AI REVIEW
// ═══════════════════════════════════════════════════════════
function AIReview() {
  const [code, setCode] = useState(`def calculate_discount(price, user_type, quantity):
    discount = 0
    if user_type == "premium":
        discount = 0.2
    elif user_type == "vip":
        discount = 0.35
    if quantity > 100:
        discount = discount + 0.1
    final = price - (price * discount)
    return final`);
  const [lang,    setLang]    = useState("Python");
  const [result,  setResult]  = useState(null);
  const [loading, setLoading] = useState(false);
  const [error,   setError]   = useState(null);

  const handleReview = async () => {
    setLoading(true); setError(null); setResult(null);
    try { setResult(await reviewCode(code, lang)); }
    catch (e) { setError("Review failed — make sure your Anthropic API key is set in reviewCode()."); }
    setLoading(false);
  };

  const sev = { critical: "#ff6b6b", warning: "#ffd93d", info: "#00ffc8" };

  return (
    <div className="tab-content fade-in">
      <div className="section-header">
        <h2>AI <span className="gradient-text">Code Review</span></h2>
        <p className="subtext">Paste code for instant senior-level feedback.</p>
      </div>
      <div className="review-layout">
        <div className="card code-panel">
          <div className="code-toolbar">
            <div className="lang-pills">
              {["Python","TypeScript","JavaScript","Go","Rust"].map(l => (
                <button key={l} className={cn("lang-pill", lang === l && "active")} onClick={() => setLang(l)}>{l}</button>
              ))}
            </div>
            <button className="review-btn" onClick={handleReview} disabled={loading}>
              {loading ? <><span className="spin">◌</span> Analyzing…</> : "⚡ Review Code"}
            </button>
          </div>
          <textarea className="code-editor" value={code} onChange={e => setCode(e.target.value)} spellCheck={false} />
        </div>

        <div className="results-panel">
          {!result && !loading && !error && (
            <div className="empty-state"><div className="empty-icon">◈</div><p>Paste your code and click <strong>Review Code</strong></p></div>
          )}
          {loading && <div className="empty-state"><div className="loading-orb" /><p>Analyzing code quality…</p></div>}
          {error   && <div className="error-box">{error}</div>}
          {result  && (
            <div className="review-results fade-in">
              <div className="score-ring-wrap">
                <div className="score-ring">
                  <svg viewBox="0 0 200 200" style={{width:"120px",height:"120px"}}>
                    <circle cx="100" cy="100" r="90" fill="none" stroke="#ffffff0a" strokeWidth="6"/>
                    <circle cx="100" cy="100" r="90" fill="none" stroke="#00ffc8" strokeWidth="6"
                      strokeDasharray={String(2*Math.PI*90)} strokeDashoffset={String(2*Math.PI*90*(1-Math.max(0,Math.min(100,Number(result.score)||0))/100))}
                      strokeLinecap="round" style={{transform:"rotate(-90deg)",transformOrigin:"center"}}/>
                  </svg>
                  <div className="score-inner"><span className="score-num">{result.score}</span><span className="score-grade">{result.grade}</span></div>
                </div>
                <p className="score-summary">{result.summary}</p>
              </div>
              {result.positives?.length > 0 && (
                <div className="review-section">
                  <div className="review-section-title" style={{color:"#00ffc8"}}>✓ Strengths</div>
                  {result.positives.map((p,i) => <div key={i} className="review-item">{p}</div>)}
                </div>
              )}
              {result.issues?.length > 0 && (
                <div className="review-section">
                  <div className="review-section-title" style={{color:"#ff6b6b"}}>⚠ Issues</div>
                  {result.issues.map((iss,i) => (
                    <div key={i} className="review-item">
                      <span className="severity-badge" style={{background:sev[iss.severity]+"22",color:sev[iss.severity]}}>{iss.severity}</span>
                      {iss.line && <span className="line-ref">L{iss.line}</span>}
                      <span>{iss.message}</span>
                    </div>
                  ))}
                </div>
              )}
              {result.suggestions?.length > 0 && (
                <div className="review-section">
                  <div className="review-section-title" style={{color:"#c77dff"}}>→ Suggestions</div>
                  {result.suggestions.map((s,i) => <div key={i} className="review-item">{s}</div>)}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════
// SNIPPETS — real API
// ═══════════════════════════════════════════════════════════
function Snippets({ token }) {
  const [snippets,  setSnippets]  = useState([]);
  const [search,    setSearch]    = useState("");
  const [selected,  setSelected]  = useState(null);
  const [copied,    setCopied]    = useState(null);
  const [showNew,   setShowNew]   = useState(false);
  const [loading,   setLoading]   = useState(true);
  const [saving,    setSaving]    = useState(false);
  const [newSnip,   setNewSnip]   = useState({ title: "", lang: "JavaScript", tags: "", code: "" });

  const load = useCallback(() => {
    setLoading(true);
    apiFetch(`/api/snippets${search ? `?search=${encodeURIComponent(search)}` : ""}`, {}, token)
      .then(data => { setSnippets(data); setLoading(false); })
      .catch(() => setLoading(false));
  }, [token, search]);

  useEffect(() => { const t = setTimeout(load, 300); return () => clearTimeout(t); }, [load]);

  const copySnippet = (id, code) => {
    navigator.clipboard.writeText(code);
    apiFetch(`/api/snippets/${id}/copy`, { method: "POST" }, token).catch(() => {});
    setCopied(id); setTimeout(() => setCopied(null), 2000);
  };

  const toggleStar = async (s) => {
    const updated = await apiFetch(`/api/snippets/${s.id}`, { method: "PATCH", body: JSON.stringify({ starred: !s.starred }) }, token);
    setSnippets(prev => prev.map(x => x.id === s.id ? updated : x));
    if (selected?.id === s.id) setSelected(updated);
  };

  const deleteSnip = async (id) => {
    await apiFetch(`/api/snippets/${id}`, { method: "DELETE" }, token);
    setSnippets(prev => prev.filter(x => x.id !== id));
    if (selected?.id === id) setSelected(null);
  };

  const addSnippet = async () => {
    if (!newSnip.title || !newSnip.code) return;
    setSaving(true);
    const s = await apiFetch("/api/snippets", {
      method: "POST",
      body: JSON.stringify({ title: newSnip.title, language: newSnip.lang,
        code: newSnip.code, tags: newSnip.tags.split(",").map(t => t.trim()).filter(Boolean) }),
    }, token);
    setSnippets(prev => [s, ...prev]);
    setNewSnip({ title: "", lang: "JavaScript", tags: "", code: "" });
    setShowNew(false); setSaving(false);
  };

  return (
    <div className="tab-content fade-in">
      <div className="section-header">
        <h2>Snippet <span className="gradient-text">Vault</span></h2>
        <p className="subtext">Your personal library of reusable code patterns.</p>
      </div>
      <div className="snippets-toolbar">
        <input className="search-input" placeholder="🔍  Search snippets…" value={search} onChange={e => setSearch(e.target.value)} />
        <button className="review-btn" onClick={() => setShowNew(!showNew)}>+ New Snippet</button>
      </div>

      {showNew && (
        <div className="card new-snippet-form fade-in">
          <div className="form-row">
            <input className="form-input" placeholder="Title" value={newSnip.title} onChange={e => setNewSnip(p => ({...p,title:e.target.value}))} />
            <select className="form-select" value={newSnip.lang} onChange={e => setNewSnip(p => ({...p,lang:e.target.value}))}>
              {["JavaScript","TypeScript","Python","Go","Rust","CSS","SQL","Bash"].map(l => <option key={l}>{l}</option>)}
            </select>
            <input className="form-input" placeholder="Tags (comma-separated)" value={newSnip.tags} onChange={e => setNewSnip(p => ({...p,tags:e.target.value}))} />
          </div>
          <textarea className="code-editor small" placeholder="Paste your code…" value={newSnip.code} onChange={e => setNewSnip(p => ({...p,code:e.target.value}))} />
          <div className="form-actions">
            <button className="review-btn" onClick={addSnippet} disabled={saving}>{saving ? "Saving…" : "Save Snippet"}</button>
            <button className="ghost-btn"  onClick={() => setShowNew(false)}>Cancel</button>
          </div>
        </div>
      )}

      <div className="snippets-layout">
        <div className="snippets-list">
          {loading ? [1,2,3].map(i => <div key={i} className="snippet-card skeleton" style={{height:80}} />) :
           snippets.length === 0 ? <div className="empty-small">No snippets yet. Create your first one!</div> :
           snippets.map(s => (
            <div key={s.id} className={cn("snippet-card", selected?.id === s.id && "selected")} onClick={() => setSelected(s)}>
              <div className="snippet-header">
                <span className="snippet-title">{s.title}</span>
                <span className="lang-badge">{s.language}</span>
              </div>
              <div className="snippet-tags">{s.tags.map(t => <span key={t} className="tag">{t}</span>)}</div>
              <div className="snippet-meta">
                <span>{s.copies} copies</span>
                <button className="star-btn" onClick={e => { e.stopPropagation(); toggleStar(s); }}>{s.starred ? "⭐" : "☆"}</button>
              </div>
            </div>
          ))}
        </div>
        <div className="snippet-detail">
          {selected ? (
            <div className="card fade-in" style={{height:"100%"}}>
              <div className="detail-header">
                <div>
                  <div className="snippet-title large">{selected.title}</div>
                  <div className="snippet-tags" style={{marginTop:8}}>{selected.tags.map(t => <span key={t} className="tag">{t}</span>)}</div>
                </div>
                <div style={{display:"flex",gap:8}}>
                  <button className={cn("copy-btn", copied===selected.id && "copied")}
                    onClick={() => copySnippet(selected.id, selected.code)}>
                    {copied === selected.id ? "✓ Copied!" : "⎘ Copy"}
                  </button>
                  <button className="ghost-btn" onClick={() => deleteSnip(selected.id)}>Delete</button>
                </div>
              </div>
              <pre className="code-display"><code>{selected.code}</code></pre>
            </div>
          ) : <div className="empty-state"><div className="empty-icon">❏</div><p>Select a snippet to view</p></div>}
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════
// FOCUS TIMER — saves sessions to API
// ═══════════════════════════════════════════════════════════
function Focus({ token }) {
  const [mode,      setMode]      = useState("pomodoro");
  const [running,   setRunning]   = useState(false);
  const [seconds,   setSeconds]   = useState(25 * 60);
  const [sessions,  setSessions]  = useState(0);
  const [mood,      setMood]      = useState(null);
  const [task,      setTask]      = useState("");
  const [sessionId, setSessionId] = useState(null);
  const intervalRef = useRef(null);

  const durations = { pomodoro: 25*60, short: 5*60, long: 15*60 };

  useEffect(() => {
    apiFetch("/api/focus/history?limit=1", {}, token)
      .then(data => { if (data?.length) setSessions(data.filter(s => s.completed).length); })
      .catch(() => {});
  }, [token]);

  useEffect(() => { setSeconds(durations[mode]); setRunning(false); clearInterval(intervalRef.current); }, [mode]);

  useEffect(() => {
    if (running) {
      intervalRef.current = setInterval(() => {
        setSeconds(s => {
          if (s <= 1) {
            clearInterval(intervalRef.current);
            setRunning(false);
            setSessions(n => n + 1);
            if (sessionId) {
              apiFetch(`/api/focus/${sessionId}/complete`, { method: "POST" }, token).catch(() => {});
              setSessionId(null);
            }
            return 0;
          }
          return s - 1;
        });
      }, 1000);
    } else clearInterval(intervalRef.current);
    return () => clearInterval(intervalRef.current);
  }, [running, sessionId, token]);

  const startTimer = async () => {
    if (!running && task) {
      try {
        const s = await apiFetch("/api/focus/start", {
          method: "POST", body: JSON.stringify({ task, mode, mood: mood?.label }),
        }, token);
        setSessionId(s.id);
      } catch {}
    }
    setRunning(r => !r);
  };

  const reset = () => { setRunning(false); setSeconds(durations[mode]); setSessionId(null); };
  const mins = String(Math.floor(seconds/60)).padStart(2,"0");
  const secs = String(seconds%60).padStart(2,"0");
  const progress = 1 - seconds / durations[mode];
  const C = 2 * Math.PI * 90;

  return (
    <div className="tab-content fade-in">
      <div className="section-header">
        <h2>Focus <span className="gradient-text">Mode</span></h2>
        <p className="subtext">Deep work sessions with Pomodoro technique.</p>
      </div>
      <div className="focus-layout">
        <div className="card focus-card">
          <div className="mode-tabs">
            {[["pomodoro","25:00"],["short","5:00"],["long","15:00"]].map(([m,l]) => (
              <button key={m} className={cn("mode-tab", mode===m && "active")} onClick={() => setMode(m)}>
                {m.charAt(0).toUpperCase()+m.slice(1)} · {l}
              </button>
            ))}
          </div>
          <div className="timer-wrap">
            <svg className="timer-ring" viewBox="0 0 200 200">
              <circle cx="100" cy="100" r="90" fill="none" stroke="#ffffff0a" strokeWidth="6"/>
              <circle cx="100" cy="100" r="90" fill="none" stroke={running?"#00ffc8":"#ffffff30"} strokeWidth="6"
                strokeDasharray={C} strokeDashoffset={C*(1-progress)} strokeLinecap="round"
                style={{transform:"rotate(-90deg)",transformOrigin:"center",transition:"stroke-dashoffset 1s linear,stroke 0.3s"}}/>
            </svg>
            <div className="timer-display">
              <div className="timer-time">{mins}:{secs}</div>
              <div className="timer-mode">{mode==="pomodoro"?"Focus":mode==="short"?"Short Break":"Long Break"}</div>
            </div>
          </div>
          {task && <div className="current-task">Working on: <strong>{task}</strong></div>}
          <div className="timer-controls">
            <button className="timer-btn secondary" onClick={reset}>↺ Reset</button>
            <button className="timer-btn primary"   onClick={startTimer}>{running?"⏸ Pause":"▶ Start"}</button>
          </div>
          <div className="sessions-row">
            {Array.from({length:Math.max(4,sessions+1)}).map((_,i) => (
              <div key={i} className={cn("session-dot", i<sessions && "done")}/>
            ))}
            <span className="sessions-label">{sessions} sessions</span>
          </div>
        </div>

        <div className="focus-sidebar">
          <div className="card">
            <div className="card-title">What are you working on?</div>
            <input className="form-input full" placeholder="e.g. Fix WebSocket race condition"
              value={task} onChange={e => setTask(e.target.value)} style={{marginTop:12}}/>
          </div>
          <div className="card">
            <div className="card-title">Coding Mood</div>
            <div className="mood-grid">
              {MOODS.map(m => (
                <button key={m.label} className={cn("mood-btn", mood?.label===m.label && "active")}
                  style={{"--mc":m.color}} onClick={() => setMood(m)}>
                  <span className="mood-emoji">{m.emoji}</span>
                  <span className="mood-label">{m.label}</span>
                  <span className="mood-bpm">{m.bpm}</span>
                </button>
              ))}
            </div>
            {mood && <div className="mood-playing">🎵 {mood.label} playlist · {mood.bpm}</div>}
          </div>
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════
// ACTIVITY — real stats from API
// ═══════════════════════════════════════════════════════════
function Activity({ token }) {
  const [stats,   setStats]   = useState(null);
  const [history, setHistory] = useState([]);
  const [snips,   setSnips]   = useState([]);

  useEffect(() => {
    apiFetch("/api/activity/stats", {}, token).then(setStats).catch(() => {});
    apiFetch("/api/focus/history?limit=50", {}, token).then(setHistory).catch(() => {});
    apiFetch("/api/snippets?limit=100", {}, token).then(setSnips).catch(() => {});
  }, [token]);

  // Build 52-week contribution grid from real focus sessions
  const buildGrid = () => {
    const grid = Array(52*7).fill(0);
    history.forEach(s => {
      const d = new Date(s.started_at);
      const now = new Date();
      const diff = Math.floor((now - d) / (1000*60*60*24));
      const idx = (52*7-1) - diff;
      if (idx >= 0 && idx < 52*7) grid[idx]++;
    });
    return grid;
  };

  const grid = buildGrid();
  const getColor = c => c===0?"#1a1a1a":c<=1?"#00ffc822":c<=2?"#00ffc855":c<=4?"#00ffc888":"#00ffc8";

  // Language breakdown from real snippets
  const langMap = {};
  snips.forEach(s => { langMap[s.language] = (langMap[s.language]||0)+1; });
  const total = snips.length || 1;
  const langs = Object.entries(langMap).sort((a,b) => b[1]-a[1]).slice(0,5).map(([name,count]) => ({
    name, pct: Math.round(count/total*100),
    color: {TypeScript:"#3178c6",Python:"#3572A5",JavaScript:"#f7df1e",Go:"#00acd7",Rust:"#ce422b",CSS:"#c77dff"}[name]||"#666",
  }));

  return (
    <div className="tab-content fade-in">
      <div className="section-header">
        <h2>Dev <span className="gradient-text">Activity</span></h2>
        <p className="subtext">Your real productivity data.</p>
      </div>

      {stats && (
        <div className="stats-grid" style={{marginBottom:20}}>
          {[
            {label:"Total Snippets",   value:stats.snippets_created,     color:"#00ffc8", icon:"❏"},
            {label:"Focus Sessions",   value:stats.focus_sessions_total,  color:"#ff6b6b", icon:"◎"},
            {label:"Minutes Focused",  value:stats.focus_minutes_total,   color:"#ffd93d", icon:"⏱"},
            {label:"Top Language",     value:stats.top_language,          color:"#c77dff", icon:"⬡"},
          ].map(s => (
            <div key={s.label} className="stat-card" style={{"--accent":s.color}}>
              <div className="stat-icon">{s.icon}</div>
              <div className="stat-body"><div className="stat-value">{s.value}</div><div className="stat-label">{s.label}</div></div>
            </div>
          ))}
        </div>
      )}

      <div className="card contribution-card">
        <div className="card-title">Focus Session Heatmap · Last 12 Months</div>
        {history.length === 0
          ? <div className="empty-small">Complete focus sessions to populate your heatmap!</div>
          : (
          <>
            <div className="contrib-grid">
              {Array.from({length:52},(_,week) => (
                <div key={week} className="contrib-week">
                  {Array.from({length:7},(_,day) => {
                    const c = grid[week*7+day];
                    return <div key={day} className="contrib-cell" style={{background:getColor(c)}} title={`${c} sessions`}/>;
                  })}
                </div>
              ))}
            </div>
            <div className="contrib-legend">
              <span>Less</span>
              {["#1a1a1a","#00ffc822","#00ffc855","#00ffc888","#00ffc8"].map(c => (
                <div key={c} className="contrib-cell" style={{background:c}}/>
              ))}
              <span>More</span>
            </div>
          </>
        )}
      </div>

      <div className="two-col">
        <div className="card">
          <div className="card-title">Language Breakdown</div>
          {langs.length === 0
            ? <div className="empty-small">Save snippets to see your language breakdown.</div>
            : <div className="lang-bars">
                {langs.map(l => (
                  <div key={l.name} className="lang-row">
                    <span className="lang-name">{l.name}</span>
                    <div className="lang-bar-bg"><div className="lang-bar-fill" style={{width:`${l.pct}%`,background:l.color}}/></div>
                    <span className="lang-pct">{l.pct}%</span>
                  </div>
                ))}
              </div>
          }
        </div>

        <div className="card">
          <div className="card-title">Recent Focus Sessions</div>
          {history.length === 0
            ? <div className="empty-small">No sessions yet.</div>
            : <div className="repo-list">
                {history.slice(0,5).map(s => (
                  <div key={s.id} className="repo-row">
                    <div className="repo-info">
                      <span className="repo-name">{s.task}</span>
                      <span className="repo-desc">{s.mode} · {s.mood || "no mood"}</span>
                    </div>
                    <div className="repo-meta">
                      <span className="repo-lang" style={{color:s.completed?"#00ffc8":"#ffd93d"}}>
                        {s.completed?"✓ done":"in progress"}
                      </span>
                      <span className="repo-stars">
                        {s.duration_seconds ? `${Math.round(s.duration_seconds/60)}m` : "—"}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
          }
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════
// MAIN APP
// ═══════════════════════════════════════════════════════════
export default function App() {
  const { token, user, login, register, logout, authed } = useAuth();
  const [activeTab, setActiveTab] = useState("Dashboard");
  const [time, setTime] = useState(new Date());

  useEffect(() => { const t = setInterval(() => setTime(new Date()), 1000); return () => clearInterval(t); }, []);

  if (!authed) return (
    <>
      <style>{CSS}</style>
      <AuthPage onLogin={login} onRegister={register} />
    </>
  );

  const renderTab = () => {
    switch (activeTab) {
      case "Dashboard": return <Dashboard token={token} user={user} setActiveTab={setActiveTab} />;
      case "AI Review": return <AIReview />;
      case "Snippets":  return <Snippets  token={token} />;
      case "Focus":     return <Focus     token={token} />;
      case "Activity":  return <Activity  token={token} />;
      default: return null;
    }
  };

  return (
    <>
      <style>{CSS}</style>
      <div className="app">
        <aside className="sidebar">
          <div className="logo">
            <div className="logo-mark">⬡</div>
            <div className="logo-text">
              <span className="logo-name">CodePulse</span>
              <span className="logo-version">v3.0.0</span>
            </div>
          </div>
          <nav className="nav">
            {TABS.map(tab => (
              <button key={tab} className={cn("nav-item", activeTab===tab && "active")} onClick={() => setActiveTab(tab)}>
                <span className="nav-icon">
                  {tab==="Dashboard"?"⬡":tab==="AI Review"?"◈":tab==="Snippets"?"❏":tab==="Focus"?"◎":"⎇"}
                </span>
                {tab}
                {tab==="AI Review" && <span className="nav-badge">AI</span>}
              </button>
            ))}
          </nav>
          <div className="sidebar-footer">
            <div className="avatar-row">
              <div className="avatar">{user?.username?.slice(0,2).toUpperCase()}</div>
              <div className="avatar-info">
                <span className="avatar-name">{user?.username}</span>
                <span className="avatar-status">● Online</span>
              </div>
            </div>
            <button className="logout-btn" onClick={logout}>Sign Out</button>
            <div className="clock">{time.toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"})}</div>
          </div>
        </aside>
        <main className="main">
          <header className="topbar">
            <div className="breadcrumb">
              <span className="bc-home">Home</span>
              <span className="bc-sep">/</span>
              <span className="bc-active">{activeTab}</span>
            </div>
            <div className="topbar-right">
              <div className="search-bar"><span>⌕</span><input placeholder="Quick search… (⌘K)" readOnly /></div>
              <button className="icon-btn">🔔</button>
            </div>
          </header>
          <div className="content">{renderTab()}</div>
        </main>
      </div>
    </>
  );
}

// ═══════════════════════════════════════════════════════════
// STYLES
// ═══════════════════════════════════════════════════════════
const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Syne:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500&display=swap');
*,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
:root{--bg:#0a0a0a;--surface:#111;--surface2:#161616;--border:#222;--text:#e8e8e8;--muted:#666;--green:#00ffc8;--red:#ff6b6b;--yellow:#ffd93d;--purple:#c77dff;--font:'Syne',sans-serif;--mono:'JetBrains Mono',monospace}
html,body,#root{height:100%;background:var(--bg);color:var(--text);font-family:var(--font)}

/* AUTH */
.auth-page{min-height:100vh;display:flex;align-items:center;justify-content:center;background:var(--bg);position:relative;overflow:hidden}
.auth-glow-1{position:absolute;width:500px;height:500px;background:#00ffc8;opacity:.04;border-radius:50%;filter:blur(120px);top:-100px;left:-100px;pointer-events:none}
.auth-glow-2{position:absolute;width:400px;height:400px;background:#c77dff;opacity:.04;border-radius:50%;filter:blur(100px);bottom:-80px;right:-80px;pointer-events:none}
.auth-box{background:var(--surface);border:1px solid var(--border);border-radius:16px;padding:40px;width:100%;max-width:420px;position:relative;z-index:1}
.auth-logo{display:flex;align-items:center;gap:14px;margin-bottom:32px}
.auth-logo-mark{font-size:36px;color:var(--green);filter:drop-shadow(0 0 12px #00ffc855)}
.auth-logo-name{font-size:22px;font-weight:800;letter-spacing:-0.5px;display:block}
.auth-logo-sub{font-size:12px;color:var(--muted);display:block;margin-top:2px}
.auth-tabs{display:flex;gap:0;margin-bottom:28px;background:var(--surface2);border-radius:8px;padding:4px}
.auth-tab{flex:1;padding:8px;border-radius:6px;border:none;background:transparent;color:var(--muted);font-family:var(--font);font-size:14px;font-weight:600;cursor:pointer;transition:all .15s}
.auth-tab.active{background:var(--surface);color:var(--text);box-shadow:0 1px 6px #00000033}
.auth-fields{display:flex;flex-direction:column;gap:16px;margin-bottom:20px}
.auth-field label{display:block;font-size:12px;font-weight:600;color:var(--muted);text-transform:uppercase;letter-spacing:.8px;margin-bottom:6px}
.auth-field input{width:100%;background:var(--surface2);border:1px solid var(--border);border-radius:8px;padding:10px 14px;color:var(--text);font-family:var(--font);font-size:14px;outline:none;transition:border-color .15s}
.auth-field input:focus{border-color:var(--green)}
.auth-error{background:#ff6b6b11;border:1px solid #ff6b6b44;border-radius:8px;padding:10px 14px;color:var(--red);font-size:13px;margin-bottom:16px}
.auth-submit{width:100%;padding:12px;border-radius:8px;background:var(--green);border:none;color:#000;font-family:var(--font);font-size:14px;font-weight:700;cursor:pointer;transition:all .2s;margin-bottom:16px}
.auth-submit:hover{box-shadow:0 4px 20px #00ffc833;transform:translateY(-1px)}
.auth-submit:disabled{opacity:.6;cursor:not-allowed;transform:none}
.auth-hint{font-size:13px;color:var(--muted);text-align:center}
.auth-link{background:none;border:none;color:var(--green);cursor:pointer;font-size:13px;font-family:var(--font);text-decoration:underline}

/* APP SHELL */
.app{display:flex;height:100vh;overflow:hidden}
.sidebar{width:220px;min-width:220px;background:var(--surface);border-right:1px solid var(--border);display:flex;flex-direction:column;padding:24px 16px;z-index:10}
.logo{display:flex;align-items:center;gap:10px;padding:0 8px;margin-bottom:32px}
.logo-mark{font-size:24px;color:var(--green);filter:drop-shadow(0 0 8px #00ffc855)}
.logo-name{font-size:16px;font-weight:700;letter-spacing:-.3px;display:block}
.logo-version{font-size:10px;color:var(--muted);font-family:var(--mono);display:block}
.nav{display:flex;flex-direction:column;gap:4px;flex:1}
.nav-item{display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:8px;border:none;background:transparent;color:var(--muted);font-family:var(--font);font-size:14px;font-weight:500;cursor:pointer;transition:all .15s;text-align:left;position:relative}
.nav-item:hover{background:var(--surface2);color:var(--text)}
.nav-item.active{background:#00ffc811;color:var(--green)}
.nav-icon{font-size:16px;width:20px;text-align:center}
.nav-badge{margin-left:auto;font-size:9px;font-family:var(--mono);background:var(--green);color:#000;padding:1px 5px;border-radius:4px;font-weight:700}
.sidebar-footer{border-top:1px solid var(--border);padding-top:16px}
.avatar-row{display:flex;align-items:center;gap:10px;margin-bottom:10px}
.avatar{width:32px;height:32px;background:linear-gradient(135deg,var(--green),#0088aa);border-radius:8px;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;color:#000}
.avatar-name{font-size:13px;font-weight:600;display:block}
.avatar-status{font-size:11px;color:var(--green);display:block}
.logout-btn{width:100%;padding:7px;border-radius:7px;border:1px solid var(--border);background:transparent;color:var(--muted);font-family:var(--font);font-size:12px;cursor:pointer;transition:all .15s;margin-bottom:10px}
.logout-btn:hover{border-color:var(--red);color:var(--red)}
.clock{font-family:var(--mono);font-size:20px;font-weight:500;color:var(--text);text-align:center;letter-spacing:2px}
.main{flex:1;display:flex;flex-direction:column;overflow:hidden}
.topbar{height:56px;border-bottom:1px solid var(--border);display:flex;align-items:center;justify-content:space-between;padding:0 24px;background:var(--surface);flex-shrink:0}
.breadcrumb{display:flex;align-items:center;gap:8px;font-size:13px}
.bc-home{color:var(--muted)}.bc-sep{color:var(--border)}.bc-active{color:var(--text);font-weight:600}
.topbar-right{display:flex;align-items:center;gap:12px}
.search-bar{display:flex;align-items:center;gap:8px;background:var(--surface2);border:1px solid var(--border);border-radius:8px;padding:6px 12px;font-size:13px;color:var(--muted)}
.search-bar input{background:none;border:none;outline:none;color:var(--muted);font-family:var(--font);font-size:13px;width:160px}
.icon-btn{background:none;border:none;cursor:pointer;font-size:16px;padding:6px;border-radius:6px;transition:background .15s}
.icon-btn:hover{background:var(--surface2)}
.content{flex:1;overflow-y:auto;padding:32px;scrollbar-width:thin;scrollbar-color:var(--border) transparent}

/* SHARED */
.fade-in{animation:fadeIn .35s ease forwards}
@keyframes fadeIn{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
.section-header{margin-bottom:28px}
.section-header h2{font-size:28px;font-weight:800;letter-spacing:-.5px}
.subtext{font-size:14px;color:var(--muted);margin-top:4px}
.gradient-text{background:linear-gradient(135deg,var(--green),#00aaff);-webkit-background-clip:text;-webkit-text-fill-color:transparent}
.card{background:var(--surface);border:1px solid var(--border);border-radius:12px;padding:20px}
.card-title{font-size:13px;font-weight:600;color:var(--muted);text-transform:uppercase;letter-spacing:1px;margin-bottom:16px}
.two-col{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:16px}
.empty-small{font-size:13px;color:var(--muted);padding:16px 0}
.empty-state{display:flex;flex-direction:column;align-items:center;justify-content:center;height:100%;gap:12px;color:var(--muted);text-align:center;padding:32px}
.empty-icon{font-size:48px;opacity:.3}
.loading-orb{width:48px;height:48px;border-radius:50%;border:2px solid var(--border);border-top-color:var(--green);animation:spin .8s linear infinite}
@keyframes spin{to{transform:rotate(360deg)}}
.spin{display:inline-block;animation:spin .8s linear infinite}
.skeleton{animation:pulse 1.5s ease-in-out infinite}
@keyframes pulse{0%,100%{opacity:.4}50%{opacity:.7}}

/* STATS */
.stats-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-bottom:20px}
.stat-card{background:var(--surface);border:1px solid var(--border);border-radius:12px;padding:18px;display:flex;align-items:center;gap:14px;position:relative;overflow:hidden;transition:border-color .2s;min-height:80px}
.stat-card::before{content:"";position:absolute;top:0;left:0;right:0;height:2px;background:var(--accent)}
.stat-card:hover{border-color:var(--accent)}
.stat-icon{font-size:22px;color:var(--accent);width:36px;text-align:center}
.stat-value{font-size:22px;font-weight:800;letter-spacing:-.5px}
.stat-label{font-size:12px;color:var(--muted);margin-top:2px}

/* COMMITS */
.commit-list{display:flex;flex-direction:column;gap:10px}
.commit-row{display:flex;align-items:flex-start;gap:10px}
.commit-dot{width:8px;height:8px;border-radius:50%;margin-top:5px;flex-shrink:0}
.commit-dot.success{background:var(--green);box-shadow:0 0 6px var(--green)}
.commit-dot.warning{background:var(--yellow)}
.commit-info{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}
.commit-hash{font-family:var(--mono);font-size:11px;color:var(--green);background:#00ffc811;padding:1px 5px;border-radius:4px}
.commit-msg{font-size:13px;color:var(--text)}
.commit-time{font-size:11px;color:var(--muted);white-space:nowrap;flex-shrink:0}

/* QUICK ACTIONS */
.quick-actions{margin-top:4px}
.action-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:12px}
.action-btn{background:var(--surface);border:1px solid var(--border);border-radius:10px;padding:16px;display:flex;flex-direction:column;align-items:center;gap:8px;cursor:pointer;color:var(--text);font-family:var(--font);font-size:13px;font-weight:500;transition:all .2s}
.action-btn:hover{border-color:var(--c);background:color-mix(in srgb,var(--c) 8%,var(--surface));transform:translateY(-2px)}
.action-icon{font-size:22px;color:var(--c);filter:drop-shadow(0 0 8px var(--c))}

/* AI REVIEW */
.review-layout{display:grid;grid-template-columns:1fr 1fr;gap:16px;height:calc(100vh - 240px)}
.code-panel{display:flex;flex-direction:column;overflow:hidden}
.code-toolbar{display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;flex-wrap:wrap;gap:8px}
.lang-pills{display:flex;gap:6px;flex-wrap:wrap}
.lang-pill{padding:4px 10px;border-radius:6px;border:1px solid var(--border);background:transparent;color:var(--muted);font-size:12px;cursor:pointer;font-family:var(--font);transition:all .15s}
.lang-pill.active,.lang-pill:hover{background:#00ffc811;border-color:var(--green);color:var(--green)}
.review-btn{padding:8px 16px;border-radius:8px;background:var(--green);border:none;color:#000;font-family:var(--font);font-size:13px;font-weight:700;cursor:pointer;display:flex;align-items:center;gap:6px;transition:all .2s}
.review-btn:hover{transform:translateY(-1px);box-shadow:0 4px 20px #00ffc833}
.review-btn:disabled{opacity:.6;cursor:not-allowed;transform:none}
.code-editor{flex:1;background:#0d0d0d;border:1px solid var(--border);border-radius:8px;padding:16px;color:var(--green);font-family:var(--mono);font-size:13px;line-height:1.6;resize:none;outline:none;min-height:300px}
.code-editor.small{min-height:120px;height:120px;flex:unset}
.results-panel{overflow-y:auto}
.error-box{background:#ff6b6b11;border:1px solid #ff6b6b44;border-radius:8px;padding:16px;color:var(--red)}
.review-results{display:flex;flex-direction:column;gap:16px}
.score-ring-wrap{display:flex;flex-direction:column;align-items:center;gap:12px;padding:16px}
.score-ring{position:relative;width:120px;height:120px}
.score-inner{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center}
.score-num{font-size:28px;font-weight:800;color:var(--green)}
.score-grade{font-size:14px;font-weight:600;color:var(--muted)}
.score-summary{font-size:13px;color:var(--muted);text-align:center;line-height:1.5}
.review-section{background:var(--surface2);border-radius:8px;padding:14px}
.review-section-title{font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:1px;margin-bottom:10px}
.review-item{font-size:13px;padding:8px 0;border-bottom:1px solid var(--border);line-height:1.5;display:flex;align-items:flex-start;gap:8px}
.review-item:last-child{border-bottom:none;padding-bottom:0}
.severity-badge{font-size:10px;font-weight:700;padding:2px 6px;border-radius:4px;white-space:nowrap;flex-shrink:0}
.line-ref{font-family:var(--mono);font-size:11px;color:var(--muted);flex-shrink:0}

/* SNIPPETS */
.snippets-toolbar{display:flex;gap:12px;margin-bottom:16px}
.search-input{flex:1;background:var(--surface);border:1px solid var(--border);border-radius:8px;padding:10px 14px;color:var(--text);font-family:var(--font);font-size:14px;outline:none;transition:border-color .15s}
.search-input:focus{border-color:var(--green)}
.snippets-layout{display:grid;grid-template-columns:300px 1fr;gap:16px;min-height:500px}
.snippets-list{display:flex;flex-direction:column;gap:8px;overflow-y:auto;max-height:600px}
.snippet-card{background:var(--surface);border:1px solid var(--border);border-radius:10px;padding:14px;cursor:pointer;transition:all .15s}
.snippet-card:hover,.snippet-card.selected{border-color:var(--green);background:#00ffc808}
.snippet-header{display:flex;justify-content:space-between;align-items:center;margin-bottom:8px}
.snippet-title{font-size:14px;font-weight:600}
.snippet-title.large{font-size:18px}
.lang-badge{font-size:10px;font-family:var(--mono);padding:2px 7px;background:var(--surface2);border-radius:4px;color:var(--muted)}
.snippet-tags{display:flex;gap:4px;flex-wrap:wrap;margin-bottom:8px}
.tag{font-size:11px;padding:2px 7px;background:#00ffc811;color:var(--green);border-radius:4px}
.snippet-meta{display:flex;justify-content:space-between;font-size:12px;color:var(--muted);align-items:center}
.star-btn{background:none;border:none;cursor:pointer;font-size:14px;padding:0}
.snippet-detail{overflow:hidden}
.detail-header{display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:16px}
.copy-btn{padding:7px 14px;border-radius:7px;border:1px solid var(--border);background:transparent;color:var(--text);font-family:var(--font);font-size:13px;cursor:pointer;transition:all .2s}
.copy-btn:hover{border-color:var(--green);color:var(--green)}
.copy-btn.copied{background:#00ffc811;border-color:var(--green);color:var(--green)}
.code-display{background:#0d0d0d;border:1px solid var(--border);border-radius:8px;padding:16px;font-family:var(--mono);font-size:13px;color:var(--green);line-height:1.6;overflow-x:auto;white-space:pre-wrap}
.new-snippet-form{margin-bottom:16px}
.form-row{display:flex;gap:10px;margin-bottom:12px;flex-wrap:wrap}
.form-input{flex:1;min-width:150px;background:var(--surface2);border:1px solid var(--border);border-radius:7px;padding:8px 12px;color:var(--text);font-family:var(--font);font-size:13px;outline:none}
.form-input:focus{border-color:var(--green)}
.form-input.full{width:100%}
.form-select{background:var(--surface2);border:1px solid var(--border);border-radius:7px;padding:8px 12px;color:var(--text);font-family:var(--font);font-size:13px;outline:none;cursor:pointer}
.form-actions{display:flex;gap:10px;margin-top:12px}
.ghost-btn{padding:8px 16px;border-radius:8px;border:1px solid var(--border);background:transparent;color:var(--muted);font-family:var(--font);font-size:13px;cursor:pointer;transition:all .15s}
.ghost-btn:hover{border-color:var(--text);color:var(--text)}

/* FOCUS */
.focus-layout{display:grid;grid-template-columns:1fr 320px;gap:20px}
.focus-card{display:flex;flex-direction:column;align-items:center;padding:32px}
.mode-tabs{display:flex;gap:6px;margin-bottom:32px}
.mode-tab{padding:7px 14px;border-radius:7px;border:1px solid var(--border);background:transparent;color:var(--muted);font-family:var(--font);font-size:13px;cursor:pointer;transition:all .15s}
.mode-tab.active{background:#00ffc811;border-color:var(--green);color:var(--green)}
.timer-wrap{position:relative;width:200px;height:200px;margin-bottom:24px}
.timer-ring{width:100%;height:100%}
.timer-display{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center}
.timer-time{font-family:var(--mono);font-size:42px;font-weight:700;letter-spacing:2px}
.timer-mode{font-size:12px;color:var(--muted);text-transform:uppercase;letter-spacing:1px;margin-top:4px}
.current-task{font-size:13px;color:var(--muted);margin-bottom:20px;text-align:center}
.timer-controls{display:flex;gap:12px;margin-bottom:24px}
.timer-btn{padding:10px 24px;border-radius:8px;font-family:var(--font);font-size:14px;font-weight:600;cursor:pointer;transition:all .2s}
.timer-btn.primary{background:var(--green);border:none;color:#000}
.timer-btn.primary:hover{box-shadow:0 4px 20px #00ffc833;transform:translateY(-1px)}
.timer-btn.secondary{background:transparent;border:1px solid var(--border);color:var(--muted)}
.timer-btn.secondary:hover{border-color:var(--text);color:var(--text)}
.sessions-row{display:flex;align-items:center;gap:8px}
.session-dot{width:10px;height:10px;border-radius:50%;background:var(--border);transition:background .3s}
.session-dot.done{background:var(--green);box-shadow:0 0 6px var(--green)}
.sessions-label{font-size:12px;color:var(--muted);margin-left:6px}
.focus-sidebar{display:flex;flex-direction:column;gap:14px}
.mood-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.mood-btn{padding:10px;border-radius:8px;border:1px solid var(--border);background:transparent;cursor:pointer;transition:all .2s;display:flex;flex-direction:column;align-items:center;gap:4px;text-align:center}
.mood-btn:hover,.mood-btn.active{border-color:var(--mc);background:color-mix(in srgb,var(--mc) 8%,transparent)}
.mood-emoji{font-size:20px}
.mood-label{font-size:12px;font-family:var(--font);font-weight:600;color:var(--text)}
.mood-bpm{font-size:10px;color:var(--muted);font-family:var(--mono)}
.mood-playing{margin-top:10px;font-size:12px;color:var(--green);background:#00ffc811;padding:8px 12px;border-radius:6px}

/* ACTIVITY */
.contribution-card{margin-bottom:16px;overflow-x:auto}
.contrib-grid{display:flex;gap:3px;padding-bottom:8px}
.contrib-week{display:flex;flex-direction:column;gap:3px}
.contrib-cell{width:12px;height:12px;border-radius:2px;transition:transform .1s}
.contrib-cell:hover{transform:scale(1.4)}
.contrib-legend{display:flex;align-items:center;gap:4px;margin-top:8px;font-size:11px;color:var(--muted)}
.lang-bars{display:flex;flex-direction:column;gap:12px}
.lang-row{display:flex;align-items:center;gap:10px}
.lang-name{font-size:13px;width:90px;flex-shrink:0}
.lang-bar-bg{flex:1;height:6px;background:var(--surface2);border-radius:3px;overflow:hidden}
.lang-bar-fill{height:100%;border-radius:3px;transition:width 1s ease}
.lang-pct{font-size:12px;font-family:var(--mono);color:var(--muted);width:32px;text-align:right}
.repo-list{display:flex;flex-direction:column;gap:12px}
.repo-row{display:flex;justify-content:space-between;align-items:center;padding:10px 0;border-bottom:1px solid var(--border)}
.repo-row:last-child{border-bottom:none}
.repo-name{font-size:14px;font-weight:600;display:block;font-family:var(--mono);color:var(--green)}
.repo-desc{font-size:12px;color:var(--muted);display:block;margin-top:2px}
.repo-meta{display:flex;flex-direction:column;align-items:flex-end;gap:3px}
.repo-lang{font-size:11px}
.repo-stars{font-size:12px;color:var(--yellow)}

::-webkit-scrollbar{width:6px;height:6px}
::-webkit-scrollbar-track{background:transparent}
::-webkit-scrollbar-thumb{background:var(--border);border-radius:3px}
`;