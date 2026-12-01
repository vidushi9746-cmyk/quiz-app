const Quiz = require('../models/Quiz');
const GameSession = require('../models/GameSession');
const { QUIZ_TEMPLATES } = require('../data/templates');

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateCode() {
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  }
  return code;
}

async function generateUniqueCode() {
  let code = generateCode();
  let guard = 0;
  while (await Quiz.findOne({ code })) {
    code = generateCode();
    guard++;
    if (guard > 25) throw new Error('Unable to generate unique quiz code');
  }
  return code;
}

function sanitizeQuestions(rawQuestions) {
  if (!Array.isArray(rawQuestions) || rawQuestions.length === 0) {
    return { error: 'At least one question is required' };
  }
  if (rawQuestions.length > 50) {
    return { error: 'A quiz can have at most 50 questions' };
  }

  const sanitized = [];
  for (let i = 0; i < rawQuestions.length; i++) {
    const q = rawQuestions[i] || {};
    const questionText = typeof q.question === 'string' ? q.question.trim() : '';
    const type = q.type === 'boolean' ? 'boolean' : 'mcq';

    let options = Array.isArray(q.options)
      ? q.options.map((o) => (typeof o === 'string' ? o.trim() : ''))
      : [];

    if (type === 'boolean') {
      options = options.length >= 2 && options[0] && options[1] ? options.slice(0, 2) : ['True', 'False'];
    } else {
      if (options.length < 2 || options.length > 4) {
        return { error: `Question ${i + 1} must have between 2 and 4 options` };
      }
      if (options.some((o) => !o)) {
        return { error: `Question ${i + 1} has an empty option` };
      }
    }

    if (!questionText) {
      return { error: `Question ${i + 1} text is required` };
    }

    const correctIndex = Number(q.correctIndex);
    if (!Number.isInteger(correctIndex) || correctIndex < 0 || correctIndex >= options.length) {
      return { error: `Question ${i + 1} has an invalid correct answer index` };
    }

    const rawTime = Number(q.timeLimit);
    const timeLimit = Number.isFinite(rawTime) ? Math.min(120, Math.max(5, Math.round(rawTime))) : 20;
    const pointsMultiplier = Number(q.pointsMultiplier) === 2 ? 2 : 1;
    const explanation = typeof q.explanation === 'string' ? q.explanation.trim().slice(0, 400) : '';

    sanitized.push({
      question: questionText.slice(0, 300),
      type,
      options: options.map((o) => o.slice(0, 140)),
      correctIndex,
      timeLimit,
      pointsMultiplier,
      explanation,
    });
  }

  return { questions: sanitized };
}

const createQuiz = async (req, res) => {
  try {
    const title = typeof req.body.title === 'string' ? req.body.title.trim() : '';
    const description = typeof req.body.description === 'string' ? req.body.description.trim().slice(0, 300) : '';
    const category = typeof req.body.category === 'string' && req.body.category.trim()
      ? req.body.category.trim().slice(0, 40)
      : 'General';

    if (!title) {
      return res.status(400).json({ message: 'Quiz title is required' });
    }

    const { questions, error } = sanitizeQuestions(req.body.questions);
    if (error) {
      return res.status(400).json({ message: error });
    }

    const code = await generateUniqueCode();

    const quiz = await Quiz.create({
      title: title.slice(0, 120),
      description,
      category,
      code,
      host: req.user._id,
      questions,
    });

    return res.status(201).json(quiz);
  } catch (error) {
    return res.status(500).json({ message: error.message || 'Failed to create quiz' });
  }
};

const updateQuiz = async (req, res) => {
  try {
    const quiz = await Quiz.findById(req.params.id);
    if (!quiz) return res.status(404).json({ message: 'Quiz not found' });
    if (quiz.host.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized to edit this quiz' });
    }

    const title = typeof req.body.title === 'string' ? req.body.title.trim() : '';
    if (!title) return res.status(400).json({ message: 'Quiz title is required' });

    const { questions, error } = sanitizeQuestions(req.body.questions);
    if (error) return res.status(400).json({ message: error });

    quiz.title = title.slice(0, 120);
    quiz.description = typeof req.body.description === 'string' ? req.body.description.trim().slice(0, 300) : '';
    quiz.category = typeof req.body.category === 'string' && req.body.category.trim()
      ? req.body.category.trim().slice(0, 40)
      : 'General';
    quiz.questions = questions;

    await quiz.save();
    return res.json(quiz);
  } catch (error) {
    return res.status(500).json({ message: error.message || 'Failed to update quiz' });
  }
};

const duplicateQuiz = async (req, res) => {
  try {
    const quiz = await Quiz.findById(req.params.id);
    if (!quiz) return res.status(404).json({ message: 'Quiz not found' });
    if (quiz.host.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized to duplicate this quiz' });
    }

    const code = await generateUniqueCode();
    const copy = await Quiz.create({
      title: `${quiz.title} (Copy)`.slice(0, 120),
      description: quiz.description || '',
      category: quiz.category || 'General',
      code,
      host: req.user._id,
      questions: quiz.questions.map((q) => ({
        question: q.question,
        type: q.type || 'mcq',
        options: [...q.options],
        correctIndex: q.correctIndex,
        timeLimit: q.timeLimit || 20,
        pointsMultiplier: q.pointsMultiplier || 1,
        explanation: q.explanation || '',
      })),
    });

    return res.status(201).json(copy);
  } catch (error) {
    return res.status(500).json({ message: error.message || 'Failed to duplicate quiz' });
  }
};

// Public safe lookup — never leaks correctIndex
const getQuizByCode = async (req, res) => {
  try {
    const code = String(req.params.code || '').trim().toUpperCase();
    const quiz = await Quiz.findOne({ code }).select('title description category code questions.length playCount');
    if (!quiz) return res.status(404).json({ message: 'Quiz not found' });
    return res.json({
      title: quiz.title,
      description: quiz.description || '',
      category: quiz.category || 'General',
      code: quiz.code,
      questionCount: Array.isArray(quiz.questions) ? quiz.questions.length : 0,
      playCount: quiz.playCount || 0,
    });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

// Host-only full fetch for editing or solo practice
const getQuizForHost = async (req, res) => {
  try {
    const quiz = await Quiz.findById(req.params.id);
    if (!quiz) return res.status(404).json({ message: 'Quiz not found' });
    if (quiz.host.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }
    return res.json(quiz);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

const getMyQuizzes = async (req, res) => {
  try {
    const quizzes = await Quiz.find({ host: req.user._id }).sort({ updatedAt: -1, createdAt: -1 });
    return res.json(quizzes);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

const getMySessions = async (req, res) => {
  try {
    const sessions = await GameSession.find({ host: req.user._id })
      .sort({ playedAt: -1 })
      .limit(20);
    return res.json(sessions);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

const getTemplates = (req, res) => {
  return res.json(QUIZ_TEMPLATES);
};

const deleteQuiz = async (req, res) => {
  try {
    const quiz = await Quiz.findById(req.params.id);
    if (!quiz) return res.status(404).json({ message: 'Quiz not found' });
    if (quiz.host.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }
    await quiz.deleteOne();
    return res.json({ message: 'Quiz deleted' });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

module.exports = {
  createQuiz,
  updateQuiz,
  duplicateQuiz,
  getQuizByCode,
  getQuizForHost,
  getMyQuizzes,
  getMySessions,
  getTemplates,
  deleteQuiz,
};
