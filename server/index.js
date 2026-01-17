const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const http = require('http');
const { Server } = require('socket.io');
require('dotenv').config();

const Session = require('./models/Session');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors({
  origin: 'http://localhost:5173',
  methods: ['GET', 'POST'],
  credentials: true
}));
app.use(express.json());

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: 'http://localhost:5173',
    methods: ['GET', 'POST']
  }
});

/*
  Map format:
  roomId => {
    questionText,
    mode,           // "MCQ" | "MANUAL"
    options,
    correctAnswer,
    duration,       // seconds
    sentAt          // timestamp
  }
*/
// In-memory store for current active question per room
// { roomId => { questionText, mode, options, correctAnswer, duration, sentAt } }
const currentQuestions = new Map();


/* ---------------- DATABASE ---------------- */
mongoose.connect(process.env.MONGO_URI)
  .then(() => console.log("✅ Database Connected"))
  .catch(err => console.error("❌ DB Error:", err));

/* ---------------- SOCKET ---------------- */
io.on('connection', (socket) => {
  console.log(`⚡ Client connected: ${socket.id}`);

  socket.on('join-room', (roomId) => {
    if (!roomId) return;
    socket.join(roomId);
    console.log(`👥 ${socket.id} joined room ${roomId}`);
  });

  socket.on('focus-update', ({ roomId, studentId, status }) => {
    io.to(roomId).emit('receive-focus-update', { studentId, status });
  });

  /* ---------- SEND QUESTION ---------- */
  socket.on('send-question', (data) => {
    const { roomId, questionText, mode, options, correctAnswer, duration } = data;

    if (!roomId || !questionText || !correctAnswer) return;

    const questionObj = {
  questionText: data.questionText || '',
  mode: data.mode || "MCQ",
  options: Array.isArray(data.options) ? data.options : [],
  correctAnswer: data.correctAnswer || null,
  duration: Number(data.duration) || 20, // seconds
  sentAt: Date.now()
};


    currentQuestions.set(roomId, questionObj);

    console.log(`📢 Question sent to ${roomId}`, questionObj);

    io.to(roomId).emit('receive-question', {
  questionText: questionObj.questionText,
  mode: questionObj.mode,
  options: questionObj.options,
  duration: questionObj.duration,
  sentAt: questionObj.sentAt
});

  /* ---------- SUBMIT ANSWER ---------- */
  socket.on('submit-answer', ({ roomId, studentId, answer }) => {
    const q = currentQuestions.get(roomId);
    if (!q) {
      socket.emit("answer-result", { success: false, message: "No active question" });
      return;
    }

    const elapsed = Date.now() - q.sentAt;
    if (elapsed > q.duration * 1000) {
      socket.emit("answer-result", { success: false, message: "⏱ Time over" });
      return;
    }

    const correct =
      String(answer).trim().toLowerCase() ===
      String(q.correctAnswer).trim().toLowerCase();

    socket.emit("answer-result", {
      success: true,
      correct,
      yourAnswer: answer,
      correctAnswer: q.correctAnswer
    });

    io.to(roomId).emit("student-answered", {
      studentId,
      answer,
      correct,
      responseTime: elapsed
    });
  });

  socket.on('disconnect', () => {
    console.log(`Client disconnected: ${socket.id}`);
  });
});

/* ---------------- API ---------------- */
app.post('/api/create-session', async (req, res) => {
  const { teacherId } = req.body;
  const code = Math.random().toString(36).substring(2, 8).toUpperCase();
  await new Session({ code, teacherId }).save();
  res.json({ success: true, code });
});

app.post('/api/join-session', async (req, res) => {
  const { code, studentId } = req.body;
  const session = await Session.findOne({ code });
  if (!session) return res.json({ success: false });
  if (!session.participants.includes(studentId)) {
    session.participants.push(studentId);
    await session.save();
  }
  res.json({ success: true, code });
});

server.listen(PORT, () => {
  console.log(`🚀 Server running on ${PORT}`);
});
