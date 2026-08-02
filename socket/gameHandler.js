const Quiz = require('../models/Quiz');

const rooms = {};

module.exports = (io) => {
  io.on('connection', (socket) => {
    console.log('Connected: ', socket.id);

    // ── HOST: Create room ────────────────────────────────────────
    socket.on('host:create', async ({ quizCode, hostName }) => {
      const quiz = await Quiz.findOne({ code: quizCode });
      if (!quiz) return socket.emit('error', 'Quiz not found');

      if (rooms[quizCode]) {
        socket.join(quizCode);
        return socket.emit('host:created', { quizCode, title: quiz.title });
      }

      rooms[quizCode] = {
        host: socket.id,
        players: {},
        quiz,
        currentQ: -1,
        timer: null,
        answers: {},
      };

      socket.join(quizCode);
      socket.emit('host:created', { quizCode, title: quiz.title });
      console.log(`🎮 Room created: ${quizCode}`);
    });

    // ── PLAYER: Join room ────────────────────────────────────────
    socket.on('player:join', ({ quizCode, playerName }) => {
      console.log(`🔍 player:join received — name: ${playerName}, code: ${quizCode}`);

      const room = rooms[quizCode];
      if (!room) {
        console.log('❌ Room not found');
        return socket.emit('error', 'Room not found');
      }
      if (room.currentQ >= 0) {
        console.log('❌ Game already started');
        return socket.emit('error', 'Game already started');
      }

      room.players[socket.id] = { name: playerName, score: 0 };
      socket.join(quizCode);

      console.log('✅ Player joined!', Object.values(room.players).length, 'players now');

      socket.emit('player:joined', { playerName, quizCode });
      io.to(room.host).emit('host:playerJoined', {
        players: Object.values(room.players).map((p) => p.name),
      });
    });

    // ── HOST: Next question ──────────────────────────────────────
    socket.on('host:next', ({ quizCode }) => {
      console.log(`⏭️ host:next received for ${quizCode}`);
      const room = rooms[quizCode];
      if (!room) return console.log('❌ No room found for', quizCode);
      if (socket.id !== room.host) return console.log('❌ Not the host');

      room.currentQ += 1;
      const questions = room.quiz.questions;

      if (room.currentQ >= questions.length) {
        return endGame(io, quizCode, room);
      }

      const q = questions[room.currentQ];
      room.answers = {};

      console.log(`📢 Sending question ${room.currentQ + 1}: ${q.question}`);

      io.to(quizCode).emit('game:question', {
        index: room.currentQ,
        total: questions.length,
        question: q.question,
        options: q.options,
        timeLimit: q.timeLimit,
      });

      clearTimeout(room.timer);
      room.timer = setTimeout(() => {
        revealAnswer(io, quizCode, room);
      }, q.timeLimit * 1000);
    });

    // ── PLAYER: Submit answer ────────────────────────────────────
    socket.on('player:answer', ({ quizCode, answerIndex, timeLeft }) => {
      const room = rooms[quizCode];
      if (!room) return;
      if (room.answers[socket.id] !== undefined) return;

      const q = room.quiz.questions[room.currentQ];
      const isCorrect = answerIndex === q.correctIndex;
      const score = isCorrect ? Math.round(500 + 500 * (timeLeft / q.timeLimit)) : 0;

      room.answers[socket.id] = { answerIndex, score };
      if (isCorrect) room.players[socket.id].score += score;

      socket.emit('player:answerAck', { isCorrect, score });

      // If all players answered, reveal early
      if (Object.keys(room.answers).length === Object.keys(room.players).length) {
        clearTimeout(room.timer);
        revealAnswer(io, quizCode, room);
      }
    });

    // ── Disconnect ───────────────────────────────────────────────
    socket.on('disconnect', () => {
      console.log('Disconnected:', socket.id);
      for (const code in rooms) {
        const room = rooms[code];
        if (room.players[socket.id]) {
          delete room.players[socket.id];
          io.to(room.host).emit('host:playerLeft', {
            players: Object.values(room.players).map((p) => p.name),
          });
        }
      }
    });

  });
};

// ── Helpers ──────────────────────────────────────────────────────
function revealAnswer(io, quizCode, room) {
  const q = room.quiz.questions[room.currentQ];
  io.to(quizCode).emit('game:reveal', {
    correctIndex: q.correctIndex,
    leaderboard: getLeaderboard(room),
  });
}

function endGame(io, quizCode, room) {
  io.to(quizCode).emit('game:end', {
    leaderboard: getLeaderboard(room),
  });
  clearTimeout(room.timer);
  delete rooms[quizCode];
  console.log(`🏁 Game over: ${quizCode}`);
}

function getLeaderboard(room) {
  return Object.entries(room.players)
    .map(([id, p]) => ({ name: p.name, score: p.score }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 10);
}

