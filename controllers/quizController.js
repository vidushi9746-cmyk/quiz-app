const Quiz = require('../models/Quiz');

function generateCode(){
    return Math.random().toString(36).substring(2,8).toUpperCase();
}

const createQuiz = async (req,res) => {
    try{
        const{ title, questions } = req.body;
        if(!title || !questions || questions.length === 0){
            return res.status(400).json({message: 'Title and questions are required '});
        }

        let code = generateCode();
        while(await Quiz.findOne({code})){
            code = generateCode();
        }

        const quiz = await Quiz.create({
            title,
            code,
            host: req.user._id,
            questions
        });

        res.status(201).json(quiz);
    } catch (error){
        res.status(500).json({message: error.message});
    }
};

const getQuizByCode = async (req,res) => {
    try{
        const quiz = await Quiz.findOne({ code: req.params.code});
        if(!quiz) return res.status(404).json({message: 'Quiz not found'});
        res.json(quiz);
    } catch(error){
        res.status(500).json({message: error.message});
    }
};

const getMyQuizzes = async (req, res) => {
  try {
    const quizzes = await Quiz.find({ host: req.user._id }).sort({ createdAt: -1 });
    res.json(quizzes);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const deleteQuiz = async (req, res) => {
  try {
    const quiz = await Quiz.findById(req.params.id);
    if (!quiz) return res.status(404).json({ message: 'Quiz not found' });
        if(quiz.host.toString() !== req.user._id.toString()){
            return res.status(401).json({message: 'Not authorized'});
        }
        await quiz.deleteOne();
        res.json({message: 'Quiz deleted'});
    } catch(error){
        res.status(500).json({message: error.message});
    }
};

module.exports ={ createQuiz, getQuizByCode, getMyQuizzes, deleteQuiz};