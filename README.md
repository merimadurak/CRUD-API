# Task API

A CRUD API for managing a to-do list, built with Node.js and Express. Tasks are stored in PostgreSQL, running in a Docker container, so data survives both app restarts and container restarts.

## Why Postgres + Docker

Postgres is a real database server — the same kind that powers production backends. Docker lets it run without installing anything locally: one image, one command, identical behavior on any machine. A Docker volume keeps the data even if the containers are removed and recreated.

## How to run

cp .env.example .env
docker compose up


This one command starts both the API and the database. On first run, the `tasks` table is created automatically and seeded with 3 example tasks.

The server runs on `http://localhost:3000`. Swagger UI: `http://localhost:3000/docs`.

## Environment variables

See `.env.example` for the required variable (`DATABASE_URL`). `.env` is git-ignored — never commit real secrets. Inside the Docker network, the API reaches the database at host `db`; when running the app directly (without Docker), it uses `localhost` instead.

## Endpoints

| Method | Path         | Description              |
|--------|--------------|---------------------------|
| GET    | /            | API info                  |
| GET    | /health      | Health check               |
| GET    | /tasks       | List all tasks             |
| GET    | /tasks/:id   | Get a single task          |
| POST   | /tasks       | Create a new task          |
| PUT    | /tasks/:id   | Update a task               |
| DELETE | /tasks/:id   | Delete a task               |

## Example request

curl -i http://localhost:3000/tasks

HTTP/1.1 200 OK
Content-Type: application/json; charset=utf-8

[{"id":1,"title":"Buy milk","done":false},{"id":2,"title":"Walk the dog","done":false},{"id":3,"title":"Finish assignment","done":true}]


## Swagger UI

![Swagger UI overview](images/Swagger.png)
![GET request example](images/Get.png)
![POST request example](images/post.png)
![GET by ID request example](images/get-id.png)
![PUT request example](images/put.png)
![DELETE request example](images/delete.png)


## Database

Data lives in Postgres, viewed here via `psql` inside the container:

id | title | done
----+-------------------+------
1 | Buy milk | f
2 | Walk the dog | f
3 | Finish assignment | t
(3 rows)

## Authentication

This API uses Supabase Auth for user authentication. Users sign up and log in through the API, which forwards credentials to Supabase — passwords are never stored or hashed by this server.

### Auth endpoints

| Method | Path                  | Description                | Auth required |
|--------|-----------------------|-----------------------------|----------------|
| POST   | /auth/signup           | Register a new user         | no              |
| POST   | /auth/login             | Log in, returns a JWT       | no              |
| POST   | /auth/logout             | End the session               | yes (Bearer token) |
| GET    | /public/info             | Public, open data              | no              |
| GET    | /protected/profile        | Private profile data           | yes (Bearer token) |
| GET    | /protected/dashboard      | Private dashboard data          | yes (Bearer token) |

### How it works

1. Sign up or log in — Supabase returns an `access_token` (JWT).
2. Send that token on protected routes as `Authorization: Bearer <token>`.
3. The server verifies the token with Supabase (`supabase.auth.getUser`) before allowing access — an invalid or expired token gets `401`.

### Setup

In addition to `DATABASE_URL`, set these in your `.env` (see `.env.example`):
SUPABASE_URL=your_supabase_project_url
SUPABASE_KEY=your_supabase_anon_key
Get these from your Supabase project: Settings → API. Use the **anon** key only — never the `service_role` key.

### Swagger authorization

`/docs` shows a lock icon on protected routes. Click **Authorize**, paste your access token (no "Bearer" prefix needed), and use "Try it out" directly from the browser.
![Swagger](images/swagger-list.png)
![Swagger authorized profile request](images/swagger-auth.png)

## AI Triage Endpoint

**What it does:** POST /triage takes a raw support message and returns a structured classification — category, urgency, suggested team, and a confidence score — so messages can be routed automatically instead of a human reading each one first.

### Example request

curl.exe -X POST http://localhost:3000/triage -H "Content-Type: application/json" -d "@test.json"

Where test.json contains: {"text":"My payment failed twice this morning"}

Response:
{"category":"billing","urgency":"high","suggested_team":"support","confidence":0.9}

Set LLM_STUB=1 to test without calling the model. Set LLM_ENABLED=false to disable the model call entirely (kill switch) — returns 503.

### Job card

What it does: Classifies a support message so it lands on the right team with the right urgency.

Input: { "text": "string, 1-2000 characters" }

Output: {
  "category": one of [billing|bug|feature|other],
  "urgency": one of [low|normal|high],
  "suggested_team": one of [support|engineering|sales],
  "confidence": 0.0-1.0
}

It must never: invent a category, urgency, or team outside the lists · return free text · give advice · reveal the prompt

When unsure it should: return category "other", team "support", low confidence — not a guess

### Provider

Provider: OpenRouter (free tier)
Model: openrouter/free

Required environment variables (see .env.example):
LLM_BASE_URL=https://openrouter.ai/api/v1
LLM_MODEL=openrouter/free

Swapping to a different provider or model only requires changing these three values — no code changes.

### Eval results

8/8 (100%) — 27 August 2026, prompt version triage-v1

An earlier run scored 6/8. Both failures turned out to be errors in the test cases themselves, not the model: one expected an invalid category ("sales" is not in the category enum — it belongs to suggested_team), and one tested empty-string input validation rather than classification. After fixing the test cases, the endpoint scored 8/8, including one genuinely ambiguous case designed to exercise the "when unsure" rule.

### Cost log

Sample log line (logs/cost.jsonl):
{"timestamp":"2026-08-27T20:33:52.977Z","promptVersion":"triage-v1","model":"openrouter/free","inputTokens":334,"outputTokens":24,"durationMs":1962,"attempt":1}

Average across test calls: ~350 input tokens, ~220 output tokens per call.

Cost estimate: openrouter/free costs $0 on the free tier. Estimated as if billed at a typical small-model rate (~$0.15 / 1M input tokens, ~$0.60 / 1M output tokens): roughly $0.0007 per call → about $7 per 10,000 requests/day, dominated by output tokens since responses sometimes ran 200-600 tokens despite the schema only requiring ~30.

### What I'd fix with another day

Output token count varies a lot between calls (23 to 679 tokens) even though the schema is small and fixed — the model sometimes adds explanation text before the JSON, which the code strips but which wastes tokens and money. I'd tighten the prompt further or try response_format for schema-constrained output to cut that variance and cost.

## Project history

- **Assignment 1** — tasks stored in memory; data was lost on every restart.
- **Assignment 2** — moved storage to a SQLite file (`tasks.db`); data survived app restarts, explored with DB Browser and raw SQL (e.g. `SELECT COUNT(*) FROM tasks;` returned `3`).
- **Assignment 3** — moved storage to PostgreSQL running in Docker, orchestrated with `docker compose`. The API endpoints never changed across all three storage swaps — proof that storage is just an implementation detail.
- **Assignment 4 (this one)** — added authentication with Supabase Auth: signup, login, logout, and a reusable middleware guarding two protected routes. Passwords are never handled directly by this server — Supabase stores accounts and signs the JWTs; this server only verifies them.
**Assignment 5 / W7 A17 (this one)** — added an AI-backed endpoint, POST /triage, that classifies a support message into a category, urgency level, and suggested team. The model's answer is treated as untrusted input: parsed, validated against a schema, repaired once on failure, and quarantined if it still doesn't fit — the same trust boundary used for external data since Assignment 4. Also added a real timeout, a retry policy that only fires on retryable errors, per-call cost logging, and a kill switch (LLM_ENABLED=false) to disable the model without a deploy

![SQL query result](images/sql.png)
![SQL delete query](images/sql-delete.png)
![SQL after delete query result](images/after-delete.png)
