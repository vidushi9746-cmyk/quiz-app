const express = require('express');
const router = express.Router();
const{protect} = require('../middleware/authMiddleware');
const{ createQuiz, getQuizByCode, getMyQuizzes, deleteQuiz } = require('../controllers/quizController');

router.post('/',protect, createQuiz);
router.get('/my', protect, getMyQuizzes);
router.get('/:code', getQuizByCode);
router.delete('/:id', protect, deleteQuiz);

module.exports = router;