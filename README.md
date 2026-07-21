# Task API

A simple CRUD API for managing a to-do list, built with Node.js and Express. Tasks are stored in memory (no database) — data resets when the server restarts.

## How to run
npm install
node index.js
The server starts on `http://localhost:3000`.

Interactive API docs (Swagger UI) are available at `http://localhost:3000/docs`.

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

[{"id":1,"title":"Buy milk","done":true},{"id":3,"title":"Finish assignment","done":true}]

## Swagger UI

![Swagger UI overview](Swagger.png)
![GET request example](Get.png)
![POST request example](post.png)
![GET by ID request example](get-id.png)
![PUT request example](put.png)
![DELETE request example](delete.png)

## Notes

Data is stored only in memory — restarting the server resets tasks back to the 3 default examples. Persistent storage (a database) is covered in Week 3.