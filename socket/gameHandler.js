const Quiz = require('../models/Quiz');
const GameSession = require('../models/GameSession');
const { verifyToken } = require('../middleware/authMiddleware');

const rooms = {};

const ALLOWED_AVATARS = new Set([
  'bolt', 'rocket', 'crown', 'flame', 'star', 'diamond', 'ghost', 'shield',
]);

const ALLOWED_REACTIONS = new Set(['fire', 'bolt', 'clap', 'star']);

function clearRoomTimers(room) {
  if (!room) return;
  if (room.timer) {
    clearTimeout(room.timer);
    room.timer = null;
  }
  if (room.readyTimer) {
    clearTimeout(room.readyTimer);
    room.readyTimer = null;
  }
}

function getRoster(room) {
  return Object.entries(room.players).map(([id, p]) => ({
    id,
    name: p.name,
    avatar: p.avatar,
  }));
}

function buildLeaderboard(room) {
  const sorted = Object.entries(room.players)
    .map(([id, p]) => ({
      id,
      name: p.name,
      avatar: p.avatar,
      score: p.score,
      streak: p.streak,
      bestStreak: p.bestStreak,
      correctCount: p.correctCount,
      answeredCount: p.answeredCount,
      lastDelta: p.lastDelta || 0,
      prevRank: p.prevRank,
      accuracy: p.answeredCount > 0 ? Math.round((p.correctCount / p.answeredCount) * 100) : 0,
    }))
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (b.correctCount !== a.correctCount) return b.correctCount - a.correctCount;
      return a.name.localeCompare(b.name);
    });

  return sorted.map((entry, idx) => {
    const rank = idx + 1;
    const rankDelta = entry.prevRank ? entry.prevRank - rank : 0;
    return {
      ...entry,
      rank,
      rankDelta,
    };
  });
}

function emitLobbyUpdate(io, quizCode, room) {
  const players = getRoster(room);
  io.to(quizCode).emit('lobby:update', {
    players,
    locked: room.locked,
    title: room.quiz.title,
    category: room.quiz.category || 'General',
    questionCount: room.quiz.questions.length,
  });
  // Legacy compatibility events
  io.to(room.host).emit('host:playerJoined', {
    players: players.map((p) => p.name),
  });
}

function broadcastAnswerProgress(io, quizCode, room) {
  io.to(quizCode).emit('game:answerProgress', {
    answeredCount: Object.keys(room.answers).length,
    totalPlayers: Object.keys(room.players).length,
  });
}

function launchQuestion(io, quizCode, room) {
  const q = room.quiz.questions[room.currentQ];
  if (!q) return endGame(io, quizCode, room);

  room.phase = 'question';
  room.answers = {};
  room.questionStartedAt = Date.now();

  const totalPlayers = Object.keys(room.players).length;

  io.to(quizCode).emit('game:question', {
    index: room.currentQ,
    total: room.quiz.questions.length,
    question: q.question,
    type: q.type || (q.options.length === 2 ? 'boolean' : 'mcq'),
    options: q.options,
    timeLimit: q.timeLimit || 20,
    pointsMultiplier: q.pointsMultiplier || 1,
    totalPlayers,
  });

  clearTimeout(room.timer);
  room.timer = setTimeout(() => {
    revealAnswer(io, quizCode, room);
  }, (q.timeLimit || 20) * 1000);
}

function revealAnswer(io, quizCode, room) {
  if (!room || room.phase !== 'question') return;
  clearTimeout(room.timer);
  room.timer = null;
  room.phase = 'reveal';

  const q = room.quiz.questions[room.currentQ];
  const optionCounts = new Array(q.options.length).fill(0);
  let correctTotal = 0;

  // Snapshot previous ranks and reset streaks for unanswered players
  Object.entries(room.players).forEach(([pid, player]) => {
    const ans = room.answers[pid];
    if (!ans) {
      player.streak = 0;
      player.lastDelta = 0;
      player.history.push({
        questionIndex: room.currentQ,
        question: q.question,
        options: q.options,
        correctIndex: q.correctIndex,
        selectedIndex: -1,
        isCorrect: false,
        pointsEarned: 0,
        elapsedMs: (q.timeLimit || 20) * 1000,
      });
    } else {
      if (ans.answerIndex >= 0 && ans.answerIndex < optionCounts.length) {
        optionCounts[ans.answerIndex] += 1;
      }
      if (ans.isCorrect) correctTotal += 1;
    }
  });

  const totalPlayers = Object.keys(room.players).length;
  const totalAnswered = Object.keys(room.answers).length;
  const correctRate = totalPlayers > 0 ? Math.round((correctTotal / totalPlayers) * 100) : 0;

  room.questionStats.push({
    question: q.question,
    correctIndex: q.correctIndex,
    correctRate,
    totalAnswers: totalAnswered,
    optionCounts,
  });

  const fullLeaderboard = buildLeaderboard(room);
  // Save current ranks as prevRank for next round's rankDelta
  fullLeaderboard.forEach((entry) => {
    if (room.players[entry.id]) {
      room.players[entry.id].prevRank = entry.rank;
    }
  });

  const topLeaderboard = fullLeaderboard.slice(0, 12);
  const isLastQuestion = room.currentQ >= room.quiz.questions.length - 1;

  const basePayload = {
    questionIndex: room.currentQ,
    question: q.question,
    options: q.options,
    correctIndex: q.correctIndex,
    correctOptionText: q.options[q.correctIndex] || '',
    explanation: q.explanation || '',
    pointsMultiplier: q.pointsMultiplier || 1,
    optionCounts,
    totalAnswered,
    totalPlayers,
    correctRate,
    leaderboard: topLeaderboard,
    isLastQuestion,
  };

  // Emit host reveal
  io.to(room.host).emit('game:reveal', {
    ...basePayload,
    forHost: true,
  });

  // Emit personalized reveal to each player
  Object.entries(room.players).forEach(([pid, player]) => {
    const ans = room.answers[pid];
    const lbEntry = fullLeaderboard.find((e) => e.id === pid);
    io.to(pid).emit('game:reveal', {
      ...basePayload,
      forHost: false,
      playerResult: {
        answered: Boolean(ans),
        selectedIndex: ans ? ans.answerIndex : -1,
        wasCorrect: ans ? ans.isCorrect : false,
        pointsEarned: ans ? ans.score : 0,
        streakBonus: ans ? ans.streakBonus : 0,
        streak: player.streak,
        totalScore: player.score,
        rank: lbEntry ? lbEntry.rank : null,
        rankDelta: lbEntry ? lbEntry.rankDelta : 0,
        totalPlayers,
      },
    });
  });
}

async function endGame(io, quizCode, room) {
  if (!room || room.phase === 'ended') return;
  clearRoomTimers(room);
  room.phase = 'ended';

  const fullLeaderboard = buildLeaderboard(room);
  const playerCount = fullLeaderboard.length;
  const totalQuestionsPlayed = room.questionStats.length;

  const avgAccuracy =
    totalQuestionsPlayed > 0
      ? Math.round(
          room.questionStats.reduce((sum, s) => sum + s.correctRate, 0) / totalQuestionsPlayed
        )
      : 0;

  let hardestQuestion = null;
  if (room.questionStats.length > 0) {
    hardestQuestion = [...room.questionStats].sort((a, b) => a.correctRate - b.correctRate)[0];
  }

  // Persist game session & increment playCount asynchronously (non-blocking for clients)
  try {
    await Quiz.findByIdAndUpdate(room.quiz._id, { $inc: { playCount: 1 } });
    if (playerCount > 0 && totalQuestionsPlayed > 0) {
      await GameSession.create({
        quiz: room.quiz._id,
        quizTitle: room.quiz.title,
        quizCode,
        host: room.quiz.host,
        playerCount,
        questionCount: totalQuestionsPlayed,
        avgAccuracy,
        topPlayers: fullLeaderboard.slice(0, 10).map((p) => ({
          name: p.name,
          avatar: p.avatar,
          score: p.score,
          correctCount: p.correctCount,
          bestStreak: p.bestStreak,
          accuracy: p.accuracy,
        })),
        questionStats: room.questionStats,
      });
    }
  } catch (err) {
    console.error('Failed to persist GameSession:', err.message);
  }

  const baseEndPayload = {
    quizCode,
    quizTitle: room.quiz.title,
    leaderboard: fullLeaderboard,
    summary: {
      playerCount,
      questionCount: totalQuestionsPlayed,
      avgAccuracy,
      hardestQuestion,
      questionStats: room.questionStats,
    },
  };

  io.to(room.host).emit('game:end', {
    ...baseEndPayload,
    forHost: true,
  });

  Object.entries(room.players).forEach(([pid, player]) => {
    const lbEntry = fullLeaderboard.find((e) => e.id === pid);
    const answeredTimes = player.history
      .filter((h) => h.selectedIndex >= 0)
      .map((h) => h.elapsedMs);
    const avgResponseSec = answeredTimes.length
      ? Number((answeredTimes.reduce((a, b) => a + b, 0) / answeredTimes.length / 1000).toFixed(1))
      : null;

    io.to(pid).emit('game:end', {
      ...baseEndPayload,
      forHost: false,
      personalSummary: {
        name: player.name,
        avatar: player.avatar,
        rank: lbEntry ? lbEntry.rank : null,
        totalPlayers: playerCount,
        score: player.score,
        correctCount: player.correctCount,
        totalQuestions: totalQuestionsPlayed,
        accuracy:
          totalQuestionsPlayed > 0
            ? Math.round((player.correctCount / totalQuestionsPlayed) * 100)
            : 0,
        bestStreak: player.bestStreak,
        avgResponseSec,
        history: player.history,
      },
    });
  });

  delete rooms[quizCode];
  console.log(`Game over: ${quizCode} (${playerCount} players)`);
}

module.exports = (io) => {
  io.on('connection', (socket) => {
    // ── HOST: Create or re-open room ─────────────────────────────
    socket.on('host:create', async ({ quizCode, token }) => {
      try {
        const code = String(quizCode || '').trim().toUpperCase();
        if (!code) return socket.emit('error', 'Invalid quiz code');

        const quiz = await Quiz.findOne({ code });
        if (!quiz) return socket.emit('error', 'Quiz not found');

        // Verify host owns this quiz when token is provided (required for upgraded clients)
        if (token) {
          try {
            const decoded = verifyToken(token);
            if (quiz.host.toString() !== decoded.id.toString()) {
              return socket.emit('error', 'You are not authorized to host this quiz');
            }
          } catch {
            return socket.emit('error', 'Session expired — please log in again');
          }
        }

        // Clean up any stale room on the same code
        if (rooms[code]) {
          const existing = rooms[code];
          clearRoomTimers(existing);
          if (existing.host !== socket.id) {
            io.to(code).emit('game:hostLeft', {
              message: 'Host restarted the room.',
            });
          }
          delete rooms[code];
        }

        rooms[code] = {
          host: socket.id,
          players: {},
          quiz,
          currentQ: -1,
          phase: 'lobby',
          locked: false,
          timer: null,
          readyTimer: null,
          questionStartedAt: 0,
          answers: {},
          questionStats: [],
        };

        socket.join(code);
        socket.emit('host:created', {
          quizCode: code,
          title: quiz.title,
          category: quiz.category || 'General',
          description: quiz.description || '',
          questionCount: quiz.questions.length,
        });
        console.log(`Room created: ${code} ("${quiz.title}")`);
      } catch (err) {
        console.error('host:create error:', err.message);
        socket.emit('error', 'Could not start room');
      }
    });

    // ── HOST: Close room cleanly ─────────────────────────────────
    socket.on('host:close', ({ quizCode }) => {
      const code = String(quizCode || '').trim().toUpperCase();
      const room = rooms[code];
      if (!room || room.host !== socket.id) return;
      clearRoomTimers(room);
      socket.to(code).emit('game:hostLeft', {
        message: 'The host closed this game room.',
      });
      delete rooms[code];
    });

    // ── HOST: Lock / unlock lobby ────────────────────────────────
    socket.on('host:toggleLock', ({ quizCode }) => {
      const code = String(quizCode || '').trim().toUpperCase();
      const room = rooms[code];
      if (!room || room.host !== socket.id || room.phase !== 'lobby') return;
      room.locked = !room.locked;
      emitLobbyUpdate(io, code, room);
    });

    // ── HOST: Kick a player from lobby ───────────────────────────
    socket.on('host:kick', ({ quizCode, playerId }) => {
      const code = String(quizCode || '').trim().toUpperCase();
      const room = rooms[code];
      if (!room || room.host !== socket.id) return;
      if (!room.players[playerId]) return;

      delete room.players[playerId];
      io.to(playerId).emit('player:kicked', {
        message: 'You were removed from the lobby by the host.',
      });
      const targetSocket = io.sockets.sockets.get(playerId);
      if (targetSocket) targetSocket.leave(code);
      emitLobbyUpdate(io, code, room);
    });

    // ── PLAYER: Join room ────────────────────────────────────────
    socket.on('player:join', ({ quizCode, playerName, avatar }) => {
      const code = String(quizCode || '').trim().toUpperCase();
      const name = String(playerName || '').trim().slice(0, 20);
      const safeAvatar = ALLOWED_AVATARS.has(avatar) ? avatar : 'bolt';

      if (!name) return socket.emit('error', 'Please enter a nickname');
      const room = rooms[code];
      if (!room) return socket.emit('error', 'Room not found — ask your host to open the lobby first');
      if (room.phase !== 'lobby') return socket.emit('error', 'This game has already started');
      if (room.locked) return socket.emit('error', 'This room is locked by the host');

      const nameTaken = Object.values(room.players).some(
        (p) => p.name.toLowerCase() === name.toLowerCase()
      );
      if (nameTaken) {
        return socket.emit('error', 'That nickname is already taken in this room');
      }

      if (Object.keys(room.players).length >= 100) {
        return socket.emit('error', 'Room is full');
      }

      room.players[socket.id] = {
        name,
        avatar: safeAvatar,
        score: 0,
        streak: 0,
        bestStreak: 0,
        correctCount: 0,
        answeredCount: 0,
        lastDelta: 0,
        prevRank: null,
        history: [],
      };

      socket.join(code);
      socket.emit('player:joined', {
        playerId: socket.id,
        playerName: name,
        avatar: safeAvatar,
        quizCode: code,
        title: room.quiz.title,
        category: room.quiz.category || 'General',
        questionCount: room.quiz.questions.length,
        players: getRoster(room),
      });

      emitLobbyUpdate(io, code, room);
    });

    // ── PLAYER: Live lobby/reveal reaction ───────────────────────
    socket.on('player:react', ({ quizCode, reaction }) => {
      const code = String(quizCode || '').trim().toUpperCase();
      const room = rooms[code];
      if (!room || !room.players[socket.id]) return;
      if (!ALLOWED_REACTIONS.has(reaction)) return;

      const now = Date.now();
      const player = room.players[socket.id];
      if (player.lastReactAt && now - player.lastReactAt < 800) return;
      player.lastReactAt = now;

      io.to(code).emit('game:reaction', {
        reaction,
        playerName: player.name,
        avatar: player.avatar,
      });
    });

    // ── HOST: Next question (with brief Get Ready beat) ──────────
    socket.on('host:next', ({ quizCode }) => {
      const code = String(quizCode || '').trim().toUpperCase();
      const room = rooms[code];
      if (!room || socket.id !== room.host) return;
      if (room.phase === 'countdown' || room.phase === 'question') return;

      room.currentQ += 1;
      const questions = room.quiz.questions;

      if (room.currentQ >= questions.length) {
        return endGame(io, code, room);
      }

      const q = questions[room.currentQ];
      room.phase = 'countdown';
      clearRoomTimers(room);

      io.to(code).emit('game:getReady', {
        index: room.currentQ,
        total: questions.length,
        pointsMultiplier: q.pointsMultiplier || 1,
        type: q.type || (q.options.length === 2 ? 'boolean' : 'mcq'),
        durationMs: 2200,
      });

      room.readyTimer = setTimeout(() => {
        if (!rooms[code]) return;
        launchQuestion(io, code, room);
      }, 2200);
    });

    // ── HOST: Reveal current question early ──────────────────────
    socket.on('host:revealEarly', ({ quizCode }) => {
      const code = String(quizCode || '').trim().toUpperCase();
      const room = rooms[code];
      if (!room || socket.id !== room.host || room.phase !== 'question') return;
      revealAnswer(io, code, room);
    });

    // ── HOST: End game early ─────────────────────────────────────
    socket.on('host:endGame', ({ quizCode }) => {
      const code = String(quizCode || '').trim().toUpperCase();
      const room = rooms[code];
      if (!room || socket.id !== room.host) return;
      endGame(io, code, room);
    });

    // ── PLAYER: Submit answer (server-authoritative timing) ──────
    socket.on('player:answer', ({ quizCode, answerIndex }) => {
      const code = String(quizCode || '').trim().toUpperCase();
      const room = rooms[code];
      if (!room || room.phase !== 'question') return;

      const player = room.players[socket.id];
      if (!player) return;
      if (room.answers[socket.id] !== undefined) return;

      const q = room.quiz.questions[room.currentQ];
      const idx = Number(answerIndex);
      if (!Number.isInteger(idx) || idx < 0 || idx >= q.options.length) return;

      const timeLimitSec = q.timeLimit || 20;
      const elapsedMs = Math.max(0, Date.now() - room.questionStartedAt);
      const elapsedSec = elapsedMs / 1000;
      const remainingRatio = Math.max(0, Math.min(1, 1 - elapsedSec / timeLimitSec));

      const isCorrect = idx === q.correctIndex;
      const multiplier = q.pointsMultiplier || 1;
      let basePoints = 0;
      let streakBonus = 0;

      player.answeredCount += 1;
      if (isCorrect) {
        player.streak += 1;
        if (player.streak > player.bestStreak) player.bestStreak = player.streak;
        player.correctCount += 1;
        basePoints = Math.round((500 + 500 * remainingRatio) * multiplier);
        streakBonus = player.streak >= 2 ? Math.min((player.streak - 1) * 100, 500) : 0;
      } else {
        player.streak = 0;
      }

      const totalPoints = basePoints + streakBonus;
      player.score += totalPoints;
      player.lastDelta = totalPoints;

      room.answers[socket.id] = {
        answerIndex: idx,
        isCorrect,
        score: totalPoints,
        streakBonus,
        elapsedMs,
      };

      player.history.push({
        questionIndex: room.currentQ,
        question: q.question,
        options: q.options,
        correctIndex: q.correctIndex,
        selectedIndex: idx,
        isCorrect,
        pointsEarned: totalPoints,
        elapsedMs,
      });

      const answeredCount = Object.keys(room.answers).length;
      const totalPlayers = Object.keys(room.players).length;

      socket.emit('player:answerAck', {
        locked: true,
        selectedIndex: idx,
        answeredCount,
        totalPlayers,
      });

      broadcastAnswerProgress(io, code, room);

      // Auto-reveal if every connected player has answered
      if (totalPlayers > 0 && answeredCount >= totalPlayers) {
        clearTimeout(room.timer);
        room.timer = setTimeout(() => {
          revealAnswer(io, code, room);
        }, 450);
      }
    });

    // ── Disconnect cleanup ───────────────────────────────────────
    socket.on('disconnect', () => {
      for (const code of Object.keys(rooms)) {
        const room = rooms[code];
        if (!room) continue;

        if (room.host === socket.id) {
          clearRoomTimers(room);
          socket.to(code).emit('game:hostLeft', {
            message: 'The host disconnected and the game ended.',
          });
          delete rooms[code];
          continue;
        }

        if (room.players[socket.id]) {
          delete room.players[socket.id];
          if (room.phase === 'lobby') {
            emitLobbyUpdate(io, code, room);
          } else if (room.phase === 'question') {
            broadcastAnswerProgress(io, code, room);
            const totalPlayers = Object.keys(room.players).length;
            const answeredCount = Object.keys(room.answers).filter(
              (pid) => Boolean(room.players[pid])
            ).length;
            if (totalPlayers > 0 && answeredCount >= totalPlayers) {
              clearTimeout(room.timer);
              room.timer = setTimeout(() => revealAnswer(io, code, room), 450);
            }
          }
          io.to(room.host).emit('host:playerLeft', {
            players: Object.values(room.players).map((p) => p.name),
          });
        }
      }
    });
  });
};
