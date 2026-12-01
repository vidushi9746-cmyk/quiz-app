const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const mongoose = require('mongoose');
const cors = require('cors');
const path = require('path');

if (process.env.NODE_ENV !== 'production') require('dotenv').config();

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*' },
});

app.use(cors());
app.use(express.json({ limit: '1mb' }));
app.use(express.static(path.join(__dirname, 'public')));

app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    dbConnected: mongoose.connection.readyState === 1,
    timestamp: new Date().toISOString(),
  });
});

const authRoutes = require('./routes/authRoutes');
app.use('/api/auth', authRoutes);

const quizRoutes = require('./routes/quizRoutes');
app.use('/api/quiz', quizRoutes);

if (process.env.MONGO_URI) {
  mongoose
    .connect(process.env.MONGO_URI)
    .then(() => console.log('MongoDB Connected'))
    .catch((err) => console.error('MongoDB error:', err.message));
} else {
  console.warn('Warning: MONGO_URI is not set. Database endpoints will not work until configured.');
}

// ─── Socket.io game logic ─────────────────────────────────────────
const gameHandler = require('./socket/gameHandler');
gameHandler(io);

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`QuizBlitz server running on port ${PORT}`));
