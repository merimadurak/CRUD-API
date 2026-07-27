A CRUD API for managing a to-do list, built with Node.js and Express. Tasks are stored in a SQLite database (`tasks.db`), so data survives a server restart.

## Why SQLite

SQLite needs no separate server or installation — the whole database is a single file. That makes it perfect for a small project like this: zero setup, and the data persists automatically between restarts.

## How to run
npm install
node index.js
The server starts on `http://localhost:3000`.

Interactive API docs (Swagger UI) are available at `http://localhost:3000/docs`.
On first run, the app automatically creates `tasks.db` and seeds it with 3 example tasks. Note: `tasks.db` is git-ignored — cloning this repo and running the command above creates a fresh database.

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
C:\Users\DT User>curl -i http://localhost:3000/tasks
HTTP/1.1 200 OK
X-Powered-By: Express
Content-Type: application/json; charset=utf-8
Content-Length: 90
ETag: W/"5a-4Ot4BOKMxKw6SRW5ya0I/KMav0Q"
Date: Tue, 21 Jul 2026 13:17:54 GMT
Connection: keep-alive
Keep-Alive: timeout=5

[{"id":1,"title":"Buy milk","done":1},{"id":3,"title":"Finish assignment","done":1}]

## Swagger UI

![Swagger UI overview](Swagger.png)
![GET request example](Get.png)
![POST request example](post.png)
![GET by ID request example](get-id.png)
![PUT request example](put.png)
![DELETE request example](delete.png)

## Notes

Assignment 1 stored tasks in memory — they disappeared on every restart. This assignment moved storage to SQLite: the API endpoints stayed identical, only the storage layer changed. That's the proof that the database is an implementation detail — the client never notices.

## Database

Explored the database directly in DB Browser for SQLite. Example query:

```sql
SELECT COUNT(*) FROM tasks;
```

Returned `3` — the total number of tasks in the table at that point.

![SQL query result](sql.png)
![SQL delete query](sql-delete.png)
![SQL after delete query result](after-delete.png)