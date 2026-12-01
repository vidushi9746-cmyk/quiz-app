# QuizBlitz

A real-time multiplayer quiz arena built with Node.js, Express, MongoDB, Socket.IO, and a responsive dark-arena frontend.

**Live Demo:** https://quiz-app-j29z.onrender.com

## Highlights & Features

### Multiplayer Gameplay
- **Live Rooms & Instant QR Join:** Hosts get a clean 6-character code, one-click invite link (`/?code=XXXXXX`), and scannable inline SVG QR code.
- **Server-Authoritative Scoring & Streaks:** Speed-based points computed server-side (cheat-resistant), consecutive streak flame bonuses (up to +500 pts), and **2x Double Points** rounds.
- **Rich Question Types:** Supports 4-choice Multiple Choice and True/False questions, custom per-question timers (10s–60s), and optional explanations revealed after each round.
- **Live Broadcast Stage & Lobby Controls:** Player avatar emblems, live lobby reactions, room locking, player kick controls, live response counter (`X / Y answered`), early reveal, and animated answer distribution charts.
- **Championship Podium & Analytics:** Animated top-3 podium with confetti, live rank-delta tracking (`▲ +2`), personal performance report cards with question-by-question review, CSV results export, and persisted past game history.

### Host Studio & Solo Mode
- **Full Quiz Management:** Create, edit, duplicate, search, delete, and import/export quizzes as JSON.
- **Built-in Starter Templates:** Launch a pre-built Tech, Science, or World Trivia quiz in one click.
- **Instant Solo Demo & Practice Mode:** Play any quiz solo right in the browser with timers, streaks, explanations, and sound effects — no second device required.
- **Tactile Audio & Controls:** Toggleable Web Audio API sound effects synthesizer and keyboard shortcuts (`1`–`4` / `A`–`D` to answer, `Space`/`Enter` to advance).

## Tech Stack
- **Backend:** Node.js, Express 5, Socket.IO 4, MongoDB / Mongoose, JWT, bcryptjs
- **Frontend:** Modular Vanilla HTML5, CSS3, ES6+, Web Audio API, HTML5 Canvas Confetti, inline SVG QR generator

## Local Development

```bash
npm install
# Create a .env file with:
# MONGO_URI=your_mongodb_connection_string
# JWT_SECRET=your_jwt_secret
# PORT=3000
npm run dev
```
