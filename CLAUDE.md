# CLAUDE.md — AIMeetingNotesProcessor

Handoff notes for the next Claude Code / Cursor session. Read this top-to-bottom before making changes.

---

## 1. What this project is

A small Flask web app that turns pasted meeting notes into a structured analysis using Claude. The user pastes raw notes into a textarea, clicks **Analyze**, and the UI renders four panels:

- **Summary** — a 2–4 sentence overview
- **Action items** — task + owner
- **Deadlines** — what + when
- **Follow-up email** — subject + body (with a Copy button)

It is intentionally beginner-readable: one Flask file, one Anthropic SDK wrapper, vanilla HTML/CSS/JS, no build step, no database.

---

## 2. Folder / file structure

```
AIMeetingNotesProcessor/
├── app.py               # Flask routes (HTTP layer only)
├── claude_client.py     # Anthropic SDK wrapper + tool schema + analyze_notes()
├── requirements.txt     # flask, anthropic, python-dotenv
├── .env.example         # template — copy to .env and fill in
├── .gitignore           # excludes .env, venv/, __pycache__/
├── CLAUDE.md            # this file
├── templates/
│   └── index.html       # single-page UI shell, served by Flask
└── static/
    ├── style.css        # design tokens via CSS vars, max-width 760px layout
    └── app.js           # fetch + DOM render, no framework
```

---

## 3. Tech stack

- **Backend:** Python 3 + Flask 3.x
- **AI:** Anthropic Python SDK (`anthropic>=0.40`), model `claude-sonnet-4-6`
- **Config:** `python-dotenv` for loading `ANTHROPIC_API_KEY` from `.env`
- **Frontend:** Plain HTML + CSS + vanilla JS using the `fetch` API. No bundler, no framework.
- **Dev server:** Flask's built-in dev server (`app.run(debug=True)`)

---

## 4. What has already been built

Fully working end-to-end:

- `GET /` renders `templates/index.html`.
- `POST /api/analyze` accepts `{"notes": "..."}`, calls Claude, returns structured JSON.
- `claude_client.analyze_notes(notes)` sends the notes to Claude with a **forced tool call** (`tool_choice={"type": "tool", "name": "save_meeting_analysis"}`) so the response is guaranteed to match the declared `input_schema`.
- Frontend disables the button, shows an "Analyzing…" status, renders all four sections, and exposes a **Copy email** button that writes `Subject: ...\n\n<body>` to the clipboard.
- Server errors are returned as `{"error": "..."}` with proper HTTP status codes (400 for empty notes, 500 for upstream failures); the UI surfaces them in a red banner.

---

## 5. Important decisions we made

1. **Tool use with `tool_choice` forced**, not "reply with JSON". The tool's `input_schema` *is* the output contract. Adding a field to the schema is the only change needed to expose a new field to the frontend.
2. **`claude_client.py` is separate from `app.py`.** The Flask route is a thin HTTP adapter; all Claude logic is importable and testable in isolation.
3. **Model is pinned to `claude-sonnet-4-6`** as a module-level constant in `claude_client.py`. Good quality/speed/cost balance for extraction. Swap to `claude-haiku-4-5-20251001` for cheaper/faster, or `claude-opus-4-7` for harder inputs.
4. **`.env` + `python-dotenv`** — API key never lives in source. `.env` is gitignored.
5. **Vanilla JS + `fetch`** — no React/build step. Whole frontend reads top-to-bottom.
6. **`textContent` (not `innerHTML`)** when rendering model output, to avoid interpreting any incidental HTML in Claude's strings as markup.
7. **Single forced tool, single round-trip.** No chained calls; simpler control flow.
8. **`debug=True` is local-only** (flagged with a comment). Production needs a real WSGI server.

---

## 6. Current bugs / unfinished tasks

None known — the app is functional. Things deliberately **not** implemented (out of scope for v1):

- No file upload (textarea paste only, per original spec).
- No persistence — results are ephemeral, displayed once and lost on reload.
- No auth / rate limiting / CSRF — local dev tool.
- No automated tests yet.
- No README (this CLAUDE.md replaces it for now; happy to add one).
- No retry/backoff on Anthropic API errors — first failure surfaces to the UI as a 500.

---

## 7. Commands to run the project

From the project root (`C:\Users\Antoine\AIMeetingNotesProcessor`):

```powershell
# First time only
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env        # then edit .env and paste a real key

# Every run
venv\Scripts\activate
python app.py                  # http://127.0.0.1:5000
```

macOS/Linux equivalents: `source venv/bin/activate`, `cp .env.example .env`.

---

## 8. Environment variables

Defined in `.env` (gitignored). See `.env.example` for the template.

| Variable            | Required | Purpose                                       |
| ------------------- | -------- | --------------------------------------------- |
| `ANTHROPIC_API_KEY` | Yes      | Auth for the Anthropic API. Get one at console.anthropic.com. |

**Do not commit real keys.** `.env` is already in `.gitignore`.

---

## 9. Next steps (suggested, in rough priority order)

1. **Add a sample-notes button** that prefills the textarea so first-time users can try it without typing.
2. **Loading skeleton** instead of just an "Analyzing…" string — a shimmer on the four card placeholders.
3. **Streaming** — switch `claude_client.analyze_notes` to `client.messages.stream(...)` and progressively render the tool input. Better UX on longer notes.
4. **Persistence** — SQLite + a `/history` page listing prior analyses. Schema: `id, created_at, notes, result_json`.
5. **Tests** — pytest for `claude_client` (mock `Anthropic`) and a Flask test client for `/api/analyze`.
6. **Production server** — swap `app.run(debug=True)` for `waitress-serve --port=8000 app:app`, drop `debug=True`.
7. **Frontend polish** — keyboard shortcut (Ctrl/Cmd+Enter to submit), character counter on the textarea.
8. **Optional: file upload** for `.txt` / `.md` notes (server-side size cap, read as UTF-8, feed into the same code path).

---

## 10. Instructions for the next Claude Code session

- **Start by reading `claude_client.py` and `app.py`** — they're each ~30 lines and pin down the contract between Flask and Claude. Everything else builds on those two.
- **The tool schema in `claude_client.MEETING_ANALYSIS_TOOL` is the source of truth for the response shape.** If you add or rename a field there, also update the renderer in `static/app.js` (function `render`).
- **Keep `app.py` thin.** Any new Claude-related logic belongs in `claude_client.py` (or a new module), not the route.
- **Render Claude's strings with `textContent`, never `innerHTML`.** Existing code follows this — preserve it.
- **Use Anthropic tool use, not JSON-mode prompting,** for any new structured-output features. It's the project convention and the reason we don't need response-cleanup code.
- **Model ID lives in one place** (`MODEL` in `claude_client.py`). Don't sprinkle model strings elsewhere.
- **Don't introduce a frontend framework** (React/Vue/etc.) without checking in with the user — "beginner-readable / no build step" is a deliberate constraint.
- **Don't commit `.env`.** If you see a real key in a diff, stop and flag it.
- **Before claiming a UI change works, actually open `http://127.0.0.1:5000` and exercise the flow** (paste → Analyze → verify all four panels + Copy button). Type checks don't catch render bugs.
