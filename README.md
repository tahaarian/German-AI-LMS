# German AI LMS

A self-hosted platform for learning German, built for Persian speakers (full RTL UI, Vazirmatn typeface). It combines spaced-repetition flashcards, per-page audio lessons with accompanying handouts, a drawing pad and notes — all in one clean dashboard.

```
┌──────────────┬───────────────────────────────────────────────┐
│  Test        │                                               │
│  Practice    │   course → lesson → page (audio + handout)    │
│  Library     │                                               │
│    Leitner   │   progress, notes and drawings are stored      │
│    Learning  │   per user, server-side                        │
└──────────────┴───────────────────────────────────────────────┘
```

---

## Features

### 1. Authentication
Email + password accounts with JWT access tokens. Passwords are hashed with `hashlib.scrypt` (no native build step, works on every Python install). The token is also accepted as a `?t=` query parameter so `<audio>`, `<img>` and PDF `<iframe>` can load protected files directly.

### 2. Leitner flashcard box
A strict five-box Leitner system:

| Box | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|
| Next review | 1 day | 2 days | 4 days | 8 days | 16 days |

* A correct answer moves the card one box up; a wrong answer drops it back to box 1 and it must be answered correctly again **the same day** (without earning an upgrade that day).
* **Daily review** only shows cards whose `due` date has arrived.
* **Tag / colour review** filters by tag or colour; free review never changes the schedule, so you can browse without damaging your intervals.
* **Import** from CSV, Excel (`xlsx`), plain text (one `word — meaning` per line) or Anki exports. Columns are auto-detected: `word | meaning | note`. A sample lives in `samples/words.csv`, and the UI can generate a sample Excel file for you.
* Full-text search over words, meanings and notes, plus per-card notes.

### 3. Learning section — one page per audio + handout
Each lesson folder is split into **pages**. A page is defined by the leading number of its files, so:

```
lektion-01/
├── 01-begruessung.mp3      ┐
├── 01-begruessung.pdf      ├── page 1  (audio + handout)
├── 02-zahlen.mp3           ┐
├── 02-zahlen.pdf           ├── page 2
└── 02-transkript.pdf       ┘  (every document sharing "02" belongs to page 2)
```

On each page you get:

* an audio player with ±5 s skip, speed control (0.5×–2×) and optional continuous play into the next page,
* a handout viewer (PDF, DOCX, TXT, Markdown or image) with tabs when a page has several documents,
* a drawing pad and a notes area, both auto-saved,
* page navigation via the stepper, the arrow keys, or the page list in the sidebar.

Progress is remembered per user, so closing the browser never loses your place.

---

## Tech stack

| Layer | Choice | Why |
|---|---|---|
| Backend | Python 3.11, FastAPI, SQLModel, SQLite | Best ecosystem for the German NLP/ASR work planned next |
| Auth | JWT (`python-jose`) + `hashlib.scrypt` | No native dependencies |
| Content | plain filesystem under `content/` | Add lessons without touching code or the database |
| Frontend | React 18 + Vite, React Router | Fast dev server, simple static build |
| UI | hand-written CSS, Vazirmatn | RTL-first, no heavy component library |

---

## Quick start

### Backend

```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate      macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env          # then set a real SECRET_KEY
uvicorn app.main:app --reload # http://localhost:8000/docs
```

### Frontend

```bash
cd frontend
npm install
npm run dev                   # http://localhost:5173
```

Open <http://localhost:5173>, register an account and you are in. Vite proxies `/api` to `localhost:8000`, so no CORS setup is needed.

### Running in background

To keep the server running after closing the terminal:

**Windows (PowerShell)**:
```powershell
cd backend
Start-Process powershell -ArgumentList "cd $(Get-Location); python -m uvicorn app.main:app --reload"
# or for production (without --reload):
Start-Process powershell -ArgumentList "cd $(Get-Location); python -m uvicorn app.main:app"
```

**macOS / Linux**:
```bash
cd backend
nohup python -m uvicorn app.main:app --reload > server.log 2>&1 &
# or with tmux (more reliable):
tmux new-session -d -s backend -c "$PWD" "python -m uvicorn app.main:app --reload"
# to view logs: tmux attach-session -t backend
# to stop: tmux kill-session -t backend
```

Then run frontend in another terminal:
```bash
cd frontend
npm run dev
```

### Smoke test

```bash
cd backend && python tests_smoke.py
```

It creates a user, logs in, imports a few cards, reviews one, and reads the course list out of `content/`.

### Production build

```bash
cd frontend && npm run build   # static files in frontend/dist
```

Serve `frontend/dist` with nginx or `python -m http.server` and reverse-proxy `/api` to uvicorn.

---

## Adding your own lessons

Content is read from the filesystem — **no code changes, no database inserts**. The layout is:

```
content/
└── A1.1 - Menschen/          ← course (folder name, or "title" in its lesson.json)
    ├── lesson.json           ← optional course metadata
    └── lektion-01/           ← lesson
        ├── lesson.json       ← optional lesson metadata
        ├── 01-begruessung.mp3
        ├── 01-begruessung.pdf
        ├── 02-zahlen.mp3
        └── 02-zahlen.pdf
```

Rules that make it behave:

1. **Two levels only**: `content/<course>/<lesson>/`. A course folder with no sub-folders is treated as a single lesson.
2. **Name files with a page number first**: `01-`, `02-`, `03-`… Pages are ordered numerically, and anything sharing a number is grouped into that page (an audio file plus one or more handouts).
3. **The text after the number becomes the page title**: `03-dialog.mp3` → “dialog”. Override it with `lesson.json`.
4. **A handout without audio still becomes its own page**, so transcripts or grammar sheets can stand alone.
5. **Supported files**: audio `mp3 wav m4a ogg aac flac`; documents `pdf docx png jpg jpeg webp gif txt md`.
6. **Delete a file and it disappears from the app** — nothing is cached in the database.

### `lesson.json`

Optional, and valid in both course and lesson folders:

```json
{
  "title": "درس ۱ — سلام و احوال‌پرسی",
  "description": "واژه‌های ابتدایی و دیالوگ‌های رسمی/غیررسمی",
  "pages": [
    { "n": 1, "title": "Begrüßung", "subtitle": "سلام و احوال‌پرسی" },
    { "n": 2, "title": "Zahlen 1–10", "subtitle": "اعداد یک تا ده" }
  ]
}
```

* `title` / `description` show up in the course list and the lesson header.
* `pages[].n` must match the leading number in the file names.
* `pages[].title` replaces the title derived from the file name; `subtitle` is an optional second line.

A ready-to-copy example lives in `content/README.md`.

---

## Project layout

```
German-AI-LMS/
├── backend/
│   ├── app/
│   │   ├── main.py            FastAPI app, router mounting, CORS
│   │   ├── config.py          settings (.env: SECRET_KEY, LEARN_DIR…)
│   │   ├── db.py              engine + session
│   │   ├── models.py          User, Card, ReviewLog, LessonProgress
│   │   ├── auth.py            scrypt hashing, JWT, current_user
│   │   └── routers/
│   │       ├── auth_router.py  /api/auth
│   │       ├── leitner.py      /api/leitner
│   │       └── learn.py        /api/learn  (folder scan, files, progress)
│   ├── tests_smoke.py
│   └── requirements.txt
├── frontend/
│   ├── public/fonts/          Vazirmatn woff2 (Regular…Bold)
│   └── src/
│       ├── App.jsx            shell, sidebar, routes
│       ├── api.js             fetch wrapper, fileUrl() with ?t=
│       ├── utils.js           Persian digits
│       ├── styles.css         design tokens + all components
│       ├── components/Pad.jsx
│       └── pages/             Auth, Practice, Leitner, Learn, Lesson
├── content/                   your courses (see content/README.md)
└── samples/                   import samples for the Leitner box
```

---

## API

| Method | Path | Purpose |
|---|---|---|
| POST | `/api/auth/register` | create account |
| POST | `/api/auth/login` | get JWT |
| GET | `/api/auth/me` | current user + streak |
| GET/POST/PUT/DELETE | `/api/leitner/cards` | CRUD, search, filter |
| POST | `/api/leitner/import` | CSV / XLSX / TXT / Anki |
| GET | `/api/leitner/review` | cards due today (or by tag) |
| POST | `/api/leitner/review` | submit an answer, reschedule |
| GET | `/api/learn/courses` | course → lesson tree with progress |
| GET | `/api/learn/lesson?key=` | lesson metadata + pages |
| PUT | `/api/learn/lesson?key=` | save step / notes / drawing / completion |
| GET | `/api/learn/file?path=` | stream audio or document |
| GET | `/api/learn/doc-html?path=` | DOCX/TXT/MD → HTML |

Full interactive docs: <http://localhost:8000/docs>.

---

## Environment variables (`backend/.env`)

| Key | Default | Meaning |
|---|---|---|
| `SECRET_KEY` | `change-me` | JWT signing key — **change this** |
| `LEARN_DIR` | `../content` | where lesson folders are scanned from |
| `DB_URL` | `sqlite:///./app.db` | database connection |
| `TOKEN_MINUTES` | `10080` | token lifetime (7 days) |

Because `LEARN_DIR` defaults to `../content`, the backend must be started **from inside `backend/`**, and `content/` must stay next to `backend/` and `frontend/`.

---

## Roadmap

The stack was chosen with German-language processing in mind; the next steps are:

* **Speech**: faster-whisper for transcripts, forced alignment for click-to-play word audio, Piper for German TTS of any word.
* **Grammar**: spaCy `de_core_news_lg` + HanTa for lemmatisation, so imported words are normalised and tagged automatically.
* **Tests**: `/test` and `/library` are placeholders today; the plan is auto-generated cloze and listening checks built from the same lesson pages.

---

## License

Private project — all rights reserved unless stated otherwise.
