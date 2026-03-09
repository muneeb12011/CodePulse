# ============================================================
# CodePulse — Production FastAPI Backend v4.0
# No threading issues · No bcrypt · Full real storage
# ============================================================

from fastapi import FastAPI, HTTPException, Header
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from typing import Optional, List
from datetime import datetime, timedelta
from jose import JWTError, jwt
import sqlite3, uuid, time, os, json, hashlib, hmac

# ─── Config ────────────────────────────────────────────────
SECRET_KEY = os.getenv("SECRET_KEY", "codepulse-dev-secret-xyz-change-in-prod")
ALGORITHM  = "HS256"
TOKEN_EXPIRE_HOURS = 24
DB_PATH    = os.getenv("DB_PATH", "codepulse.db")
ORIGINS    = os.getenv("ALLOWED_ORIGINS", "http://localhost:5173,http://localhost:3000").split(",")
START_TIME = time.time()

# ─── App ───────────────────────────────────────────────────
app = FastAPI(title="CodePulse API", version="4.0.0", docs_url="/api/docs")

app.add_middleware(
    CORSMiddleware,
    allow_origins=ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ─── DB helper — new connection per request, no DI ─────────
def db():
    conn = sqlite3.connect(DB_PATH, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL")
    conn.execute("PRAGMA foreign_keys=ON")
    return conn

def init_db():
    c = db()
    c.executescript("""
        CREATE TABLE IF NOT EXISTS users (
            id         TEXT PRIMARY KEY,
            username   TEXT UNIQUE NOT NULL,
            email      TEXT UNIQUE NOT NULL,
            hashed_pw  TEXT NOT NULL,
            created_at TEXT NOT NULL,
            last_login TEXT
        );
        CREATE TABLE IF NOT EXISTS snippets (
            id          TEXT PRIMARY KEY,
            user_id     TEXT NOT NULL,
            title       TEXT NOT NULL,
            language    TEXT NOT NULL,
            code        TEXT NOT NULL,
            description TEXT,
            tags        TEXT NOT NULL DEFAULT '[]',
            copies      INTEGER NOT NULL DEFAULT 0,
            starred     INTEGER NOT NULL DEFAULT 0,
            created_at  TEXT NOT NULL,
            updated_at  TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS focus_sessions (
            id               TEXT PRIMARY KEY,
            user_id          TEXT NOT NULL,
            task             TEXT NOT NULL,
            mode             TEXT NOT NULL DEFAULT 'pomodoro',
            mood             TEXT,
            started_at       TEXT NOT NULL,
            ended_at         TEXT,
            duration_seconds INTEGER,
            completed        INTEGER NOT NULL DEFAULT 0
        );
        CREATE INDEX IF NOT EXISTS idx_snip_user  ON snippets(user_id);
        CREATE INDEX IF NOT EXISTS idx_focus_user ON focus_sessions(user_id);
    """)
    c.commit()
    c.close()

init_db()

# ─── Helpers ───────────────────────────────────────────────
def now():    return datetime.utcnow().isoformat()
def new_id(): return uuid.uuid4().hex

def hash_pw(pw: str) -> str:
    salt = os.urandom(32)
    key  = hashlib.pbkdf2_hmac("sha256", pw.encode(), salt, 310000)
    return salt.hex() + ":" + key.hex()

def verify_pw(pw: str, stored: str) -> bool:
    try:
        salt_hex, key_hex = stored.split(":")
        key = hashlib.pbkdf2_hmac("sha256", pw.encode(), bytes.fromhex(salt_hex), 310000)
        return hmac.compare_digest(key.hex(), key_hex)
    except Exception:
        return False

def make_token(uid: str, username: str) -> str:
    exp = datetime.utcnow() + timedelta(hours=TOKEN_EXPIRE_HOURS)
    return jwt.encode({"sub": uid, "username": username, "exp": exp}, SECRET_KEY, algorithm=ALGORITHM)

def auth(authorization: str = Header(...)) -> dict:
    err = HTTPException(401, "Invalid or expired token")
    try:
        token = authorization.replace("Bearer ", "").strip()
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        uid = payload.get("sub")
        if not uid: raise err
    except JWTError:
        raise err
    c = db()
    row = c.execute("SELECT * FROM users WHERE id=?", (uid,)).fetchone()
    c.close()
    if not row: raise err
    return dict(row)

def to_snip(row) -> dict:
    d = dict(row)
    d["tags"]    = json.loads(d.get("tags", "[]"))
    d["starred"] = bool(d["starred"])
    return d

# ─── Models ────────────────────────────────────────────────
class RegisterIn(BaseModel):
    username: str = Field(..., min_length=3, max_length=30)
    email:    str = Field(..., min_length=5)
    password: str = Field(..., min_length=6)

class LoginIn(BaseModel):
    username: str
    password: str

class SnippetIn(BaseModel):
    title:       str       = Field(..., min_length=1, max_length=100)
    language:    str       = Field(..., min_length=1, max_length=30)
    code:        str       = Field(..., min_length=1)
    tags:        List[str] = []
    description: Optional[str] = None

class SnippetPatch(BaseModel):
    title:       Optional[str]       = None
    language:    Optional[str]       = None
    code:        Optional[str]       = None
    tags:        Optional[List[str]] = None
    description: Optional[str]       = None
    starred:     Optional[bool]      = None

class FocusIn(BaseModel):
    task: str = Field(..., min_length=1, max_length=200)
    mode: str = "pomodoro"
    mood: Optional[str] = None

# ═══════════════════════════════════════════════════════════
# ROUTES
# ═══════════════════════════════════════════════════════════

@app.get("/api/health")
def health():
    return {"status":"healthy","version":"4.0.0",
            "timestamp":now(),"uptime":round(time.time()-START_TIME,2)}

# ── Auth ───────────────────────────────────────────────────
@app.post("/api/auth/register", status_code=201)
def register(body: RegisterIn):
    c = db()
    if c.execute("SELECT 1 FROM users WHERE username=?", (body.username,)).fetchone():
        c.close(); raise HTTPException(400, "Username already taken")
    if c.execute("SELECT 1 FROM users WHERE email=?", (body.email,)).fetchone():
        c.close(); raise HTTPException(400, "Email already registered")
    uid = new_id()
    c.execute("INSERT INTO users(id,username,email,hashed_pw,created_at) VALUES(?,?,?,?,?)",
              (uid, body.username, body.email, hash_pw(body.password), now()))
    c.commit(); c.close()
    user = {"id":uid,"username":body.username,"email":body.email}
    return {"access_token":make_token(uid,body.username),"token_type":"bearer","user":user}

@app.post("/api/auth/login")
def login(body: LoginIn):
    c = db()
    row = c.execute("SELECT * FROM users WHERE username=?", (body.username,)).fetchone()
    if not row or not verify_pw(body.password, row["hashed_pw"]):
        c.close(); raise HTTPException(401, "Invalid username or password")
    c.execute("UPDATE users SET last_login=? WHERE id=?", (now(), row["id"]))
    c.commit(); c.close()
    user = {"id":row["id"],"username":row["username"],"email":row["email"]}
    return {"access_token":make_token(row["id"],row["username"]),"token_type":"bearer","user":user}

@app.get("/api/auth/me")
def me(user: dict = Header(None), authorization: str = Header(...)):
    return {k:v for k,v in auth(authorization).items() if k != "hashed_pw"}

# ── Snippets ───────────────────────────────────────────────
@app.get("/api/snippets")
def list_snippets(
    search: Optional[str] = None, language: Optional[str] = None,
    starred: Optional[bool] = None, limit: int = 50, offset: int = 0,
    authorization: str = Header(...),
):
    u = auth(authorization)
    q = "SELECT * FROM snippets WHERE user_id=?"; params = [u["id"]]
    if language:            q += " AND LOWER(language)=?";  params.append(language.lower())
    if starred is not None: q += " AND starred=?";          params.append(int(starred))
    if search:
        s = f"%{search.lower()}%"
        q += " AND (LOWER(title) LIKE ? OR LOWER(tags) LIKE ? OR LOWER(language) LIKE ?)"
        params += [s, s, s]
    q += " ORDER BY created_at DESC LIMIT ? OFFSET ?"; params += [limit, offset]
    c = db()
    rows = [to_snip(r) for r in c.execute(q, params).fetchall()]
    c.close(); return rows

@app.post("/api/snippets", status_code=201)
def create_snippet(body: SnippetIn, authorization: str = Header(...)):
    u = auth(authorization)
    sid, n = new_id(), now()
    c = db()
    c.execute(
        "INSERT INTO snippets(id,user_id,title,language,code,description,tags,copies,starred,created_at,updated_at) VALUES(?,?,?,?,?,?,?,0,0,?,?)",
        (sid, u["id"], body.title, body.language, body.code, body.description, json.dumps(body.tags), n, n),
    )
    c.commit()
    row = to_snip(c.execute("SELECT * FROM snippets WHERE id=?", (sid,)).fetchone())
    c.close(); return row

@app.get("/api/snippets/{sid}")
def get_snippet(sid: str, authorization: str = Header(...)):
    u = auth(authorization)
    c = db()
    row = c.execute("SELECT * FROM snippets WHERE id=? AND user_id=?", (sid, u["id"])).fetchone()
    c.close()
    if not row: raise HTTPException(404, "Snippet not found")
    return to_snip(row)

@app.patch("/api/snippets/{sid}")
def update_snippet(sid: str, body: SnippetPatch, authorization: str = Header(...)):
    u = auth(authorization)
    c = db()
    if not c.execute("SELECT 1 FROM snippets WHERE id=? AND user_id=?", (sid, u["id"])).fetchone():
        c.close(); raise HTTPException(404, "Snippet not found")
    updates = body.model_dump(exclude_none=True)
    if "tags"    in updates: updates["tags"]    = json.dumps(updates["tags"])
    if "starred" in updates: updates["starred"] = int(updates["starred"])
    updates["updated_at"] = now()
    sets = ", ".join(f"{k}=?" for k in updates)
    c.execute(f"UPDATE snippets SET {sets} WHERE id=?", [*updates.values(), sid])
    c.commit()
    row = to_snip(c.execute("SELECT * FROM snippets WHERE id=?", (sid,)).fetchone())
    c.close(); return row

@app.delete("/api/snippets/{sid}", status_code=204)
def delete_snippet(sid: str, authorization: str = Header(...)):
    u = auth(authorization)
    c = db()
    if not c.execute("SELECT 1 FROM snippets WHERE id=? AND user_id=?", (sid, u["id"])).fetchone():
        c.close(); raise HTTPException(404, "Snippet not found")
    c.execute("DELETE FROM snippets WHERE id=?", (sid,))
    c.commit(); c.close()

@app.post("/api/snippets/{sid}/copy")
def record_copy(sid: str, authorization: str = Header(...)):
    u = auth(authorization)
    c = db()
    if not c.execute("SELECT 1 FROM snippets WHERE id=? AND user_id=?", (sid, u["id"])).fetchone():
        c.close(); raise HTTPException(404, "Snippet not found")
    c.execute("UPDATE snippets SET copies=copies+1 WHERE id=?", (sid,))
    c.commit()
    row = to_snip(c.execute("SELECT * FROM snippets WHERE id=?", (sid,)).fetchone())
    c.close(); return row

# ── Focus ──────────────────────────────────────────────────
@app.post("/api/focus/start", status_code=201)
def start_focus(body: FocusIn, authorization: str = Header(...)):
    u = auth(authorization)
    fid = new_id()
    c = db()
    c.execute("INSERT INTO focus_sessions(id,user_id,task,mode,mood,started_at,completed) VALUES(?,?,?,?,?,?,0)",
              (fid, u["id"], body.task, body.mode, body.mood, now()))
    c.commit()
    row = dict(c.execute("SELECT * FROM focus_sessions WHERE id=?", (fid,)).fetchone())
    c.close(); return row

@app.post("/api/focus/{fid}/complete")
def complete_focus(fid: str, authorization: str = Header(...)):
    u = auth(authorization)
    c = db()
    row = c.execute("SELECT * FROM focus_sessions WHERE id=? AND user_id=?", (fid, u["id"])).fetchone()
    if not row: c.close(); raise HTTPException(404, "Session not found")
    ended = now()
    dur = int((datetime.utcnow() - datetime.fromisoformat(row["started_at"])).total_seconds())
    c.execute("UPDATE focus_sessions SET ended_at=?,duration_seconds=?,completed=1 WHERE id=?", (ended, dur, fid))
    c.commit()
    result = dict(c.execute("SELECT * FROM focus_sessions WHERE id=?", (fid,)).fetchone())
    c.close(); return result

@app.get("/api/focus/history")
def focus_history(limit: int = 20, authorization: str = Header(...)):
    u = auth(authorization)
    c = db()
    rows = [dict(r) for r in c.execute(
        "SELECT * FROM focus_sessions WHERE user_id=? ORDER BY started_at DESC LIMIT ?",
        (u["id"], limit)).fetchall()]
    c.close(); return rows

# ── Activity ───────────────────────────────────────────────
@app.get("/api/activity/stats")
def activity_stats(authorization: str = Header(...)):
    u = auth(authorization)
    uid = u["id"]
    c = db()
    snips = c.execute("SELECT COUNT(*) FROM snippets WHERE user_id=?", (uid,)).fetchone()[0]
    focus_rows = c.execute("SELECT duration_seconds FROM focus_sessions WHERE user_id=? AND completed=1", (uid,)).fetchall()
    total_mins = sum((r[0] or 0) for r in focus_rows) // 60
    today = c.execute(
        "SELECT COUNT(*) FROM focus_sessions WHERE user_id=? AND DATE(started_at)=DATE('now')", (uid,)
    ).fetchone()[0]
    top_lang = c.execute(
        "SELECT language, COUNT(*) c FROM snippets WHERE user_id=? GROUP BY language ORDER BY c DESC LIMIT 1", (uid,)
    ).fetchone()
    c.close()
    return {
        "snippets_created":     snips,
        "focus_sessions_total": len(focus_rows),
        "focus_minutes_total":  total_mins,
        "focus_sessions_today": today,
        "top_language":         top_lang["language"] if top_lang else "—",
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)