const mongoose = require('mongoose');

const questionSchema = new mongoose.Schema({
  question: { type: String, required: true, trim: true },
  type: { type: String, enum: ['mcq', 'boolean'], default: 'mcq' },
  options: { type: [String], required: true },
  correctIndex: { type: Number, required: true, min: 0 },
  timeLimit: { type: Number, default: 20, min: 5, max: 120 },
  pointsMultiplier: { type: Number, enum: [1, 2], default: 1 },
  explanation: { type: String, default: '', trim: true },
});

const quizSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, default: '', trim: true, maxlength: 300 },
    category: { type: String, default: 'General', trim: true, maxlength: 40 },
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    host: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    questions: { type: [questionSchema], required: true },
    isActive: { type: Boolean, default: false },
    currentQuestion: { type: Number, default: 0 },
    playCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Quiz', quizSchema);
