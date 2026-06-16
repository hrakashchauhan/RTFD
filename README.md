# RTFD — Real Time Focus Detection

> Backend for a live classroom engagement tool: real-time focus tracking, sessions, and timed questions over WebSockets.

RTFD is the server for a live-classroom platform where a teacher creates a session, students join with a code, and the teacher pushes timed questions (MCQ or manual) to everyone in the room. Students' focus status and answers stream back to the room in real time over Socket.IO, while sessions and participants are persisted in MongoDB.

This repository contains the **Node.js / Express backend** only. It expects a separate frontend client running on `http://localhost:5173` (the default Vite dev port), which is configured as the allowed CORS origin.

## Features

- **Session management** — REST endpoints to create a teacher session (returns a short join code) and to join an existing session as a student.
- **Real-time rooms** — Socket.IO rooms keyed by room/session ID; clients `join-room` to receive that room's events.
- **Live focus updates** — students emit `focus-update`, which is broadcast to the whole room as `receive-focus-update` so the teacher can see who is focused.
- **Timed questions** — teachers `send-question` with question text, mode (`MCQ` or `MANUAL`), options, correct answer, and a duration; the current question is held in memory per room and broadcast to students.
- **Answer scoring** — students `submit-answer`; the server checks the time window, compares against the correct answer (case-insensitive, trimmed), returns a per-student result, and broadcasts an aggregated `student-answered` event including response time.
- **Persistence** — `Session` documents (code, teacher, participants, start time, active flag) stored in MongoDB via Mongoose.

## Tech stack

- **Node.js** with **Express 5**
- **Socket.IO 4** for real-time, room-based communication
- **MongoDB** via **Mongoose**
- **dotenv** for configuration, **cors** for cross-origin access
- **nodemon** for development

## Getting started

### Prerequisites

- Node.js (LTS recommended)
- A MongoDB instance (local or hosted, e.g. MongoDB Atlas)

### Install

```bash
cd server
npm install
```

### Configure

Create a `.env` file inside `server/`:

```env
MONGO_URI=mongodb://localhost:27017/rtfd
PORT=5000
```

- `MONGO_URI` — connection string for your MongoDB database (required).
- `PORT` — port the server listens on (optional, defaults to `5000`).

> The server allows CORS requests from `http://localhost:5173`. Update the origin in `server/index.js` if your frontend runs elsewhere.

### Run

```bash
# from the server/ directory
npm run dev    # development with auto-reload (nodemon)
npm start      # production-style run (node index.js)
```

On startup you should see a database connection log and `🚀 Server running on <PORT>`.

## API

| Method | Endpoint              | Body                      | Description                                  |
| ------ | --------------------- | ------------------------- | -------------------------------------------- |
| POST   | `/api/create-session` | `{ teacherId }`           | Creates a session and returns a join `code`. |
| POST   | `/api/join-session`   | `{ code, studentId }`     | Adds a student to an existing session.       |

## Socket.IO events

**Client → Server**

- `join-room` `(roomId)` — join a room.
- `focus-update` `({ roomId, studentId, status })` — report a student's focus status.
- `send-question` `({ roomId, questionText, mode, options, correctAnswer, duration })` — push a question to the room.
- `submit-answer` `({ roomId, studentId, answer })` — submit an answer to the active question.

**Server → Client**

- `receive-focus-update` `({ studentId, status })`
- `receive-question` `({ questionText, mode, options, duration, sentAt })`
- `answer-result` `({ success, correct, yourAnswer, correctAnswer })`
- `student-answered` `({ studentId, answer, correct, responseTime })`

## Project structure

```
RTFD/
├── .gitignore
└── server/
    ├── index.js            # Express app, Socket.IO handlers, REST endpoints
    ├── models/
    │   └── Session.js      # Mongoose Session schema
    ├── test.js             # Quick import sanity check
    ├── package.json
    └── package-lock.json
```

## Notes & limitations

- The active question for each room is stored **in memory** (`Map`), so it is lost on server restart and not shared across multiple server instances.
- This repo is backend-only; the frontend client (expected on port `5173`) lives separately.
- `test.js` is a minimal import smoke test, not an automated test suite.

## Author

**Akash Kumar** ([@hrakashchauhan](https://github.com/hrakashchauhan))
