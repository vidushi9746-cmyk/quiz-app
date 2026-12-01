const mongoose = require('mongoose');

const playerResultSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    avatar: { type: String, default: 'bolt' },
    score: { type: Number, default: 0 },
    correctCount: { type: Number, default: 0 },
    bestStreak: { type: Number, default: 0 },
    accuracy: { type: Number, default: 0 },
  },
  { _id: false }
);

const questionStatSchema = new mongoose.Schema(
  {
    question: { type: String, required: true },
    correctIndex: { type: Number, required: true },
    correctRate: { type: Number, default: 0 },
    totalAnswers: { type: Number, default: 0 },
    optionCounts: { type: [Number], default: [] },
  },
  { _id: false }
);

const gameSessionSchema = new mongoose.Schema(
  {
    quiz: { type: mongoose.Schema.Types.ObjectId, ref: 'Quiz', required: true },
    quizTitle: { type: String, required: true },
    quizCode: { type: String, required: true },
    host: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    playerCount: { type: Number, default: 0 },
    questionCount: { type: Number, default: 0 },
    avgAccuracy: { type: Number, default: 0 },
    topPlayers: { type: [playerResultSchema], default: [] },
    questionStats: { type: [questionStatSchema], default: [] },
    playedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

module.exports = mongoose.model('GameSession', gameSessionSchema);
