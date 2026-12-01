const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const {
  createQuiz,
  updateQuiz,
  duplicateQuiz,
  getQuizByCode,
  getQuizForHost,
  getMyQuizzes,
  getMySessions,
  getTemplates,
  deleteQuiz,
} = require('../controllers/quizController');

router.get('/templates', getTemplates);
router.post('/', protect, createQuiz);
router.get('/my', protect, getMyQuizzes);
router.get('/sessions', protect, getMySessions);
router.get('/manage/:id', protect, getQuizForHost);
router.put('/:id', protect, updateQuiz);
router.post('/:id/duplicate', protect, duplicateQuiz);
router.delete('/:id', protect, deleteQuiz);
router.get('/:code', getQuizByCode);

module.exports = router;
