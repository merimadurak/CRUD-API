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

POST /triage — classifies a support message into category, urgency, and suggested team.

### Valid request
curl -X POST http://localhost:3000/triage \
  -H "Content-Type: application/json" \
  -d '{"text":"My payment failed twice this morning"}'

### Invalid request (missing field)
curl -X POST http://localhost:3000/triage \
  -H "Content-Type: application/json" \
  -d '{}'
→ 400 {"error":"Invalid field: text"}

Set LLM_STUB=1 to test without calling the model.

## Project history

- **Assignment 1** — tasks stored in memory; data was lost on every restart.
- **Assignment 2** — moved storage to a SQLite file (`tasks.db`); data survived app restarts, explored with DB Browser and raw SQL (e.g. `SELECT COUNT(*) FROM tasks;` returned `3`).
- **Assignment 3** — moved storage to PostgreSQL running in Docker, orchestrated with `docker compose`. The API endpoints never changed across all three storage swaps — proof that storage is just an implementation detail.
- **Assignment 4 (this one)** — added authentication with Supabase Auth: signup, login, logout, and a reusable middleware guarding two protected routes. Passwords are never handled directly by this server — Supabase stores accounts and signs the JWTs; this server only verifies them.


![SQL query result](images/sql.png)
![SQL delete query](images/sql-delete.png)
![SQL after delete query result](images/after-delete.png)
