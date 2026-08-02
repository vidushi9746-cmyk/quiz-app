const mongoose = require('mongoose');

const questionSchema = new mongoose.Schema({
    question: { type: String, required: true},
    options: { type: [String], required: true },
    correctIndex: { type: Number, required: true },
    timeLimit: { type: Number, default: 20 },
});

const quizSchema = new mongoose.Schema({
    title: { type: String, required: true },
    code:{ type: String, required: true, unique: true },
    host:{ type: mongoose.Schema.Types.ObjectId,ref: 'User', required: true},
    questions:[questionSchema],
    isActive: { type: Boolean, default: false},
    currentQuestion: { type: Number, default: 0 },

}, { timestamps: true});

module.exports= mongoose.model('Quiz', quizSchema);

