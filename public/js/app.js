/* ════════════════════════════════════════════════════════════════
   QuizBlitz — Real-Time Multiplayer & Solo Quiz Application
   ════════════════════════════════════════════════════════════════ */

// ── AVATARS & GEOMETRIC SHAPES (Inline crisp SVGs) ───────────────
const AVATARS = [
  {
    id: 'bolt',
    label: 'Bolt',
    svg: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M13 2L4.5 13.5H11.5L10.5 22L19.5 10.5H12.5L13 2Z"/></svg>',
  },
  {
    id: 'rocket',
    label: 'Rocket',
    svg: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z"/><path d="M12 15l-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z"/></svg>',
  },
  {
    id: 'crown',
    label: 'Crown',
    svg: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M3 18h18v2H3v-2zm0-2L5 7l4.5 4L12 5l2.5 6L19 7l2 9H3z"/></svg>',
  },
  {
    id: 'flame',
    label: 'Flame',
    svg: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2c.5 4-3 6-3 10a5 5 0 0 0 10 0c0-3.5-2.5-6.2-4-8-.3 1.8-1.4 3-2.5 3.5.7-2 .5-4-.5-5.5z"/></svg>',
  },
  {
    id: 'star',
    label: 'Star',
    svg: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>',
  },
  {
    id: 'diamond',
    label: 'Gem',
    svg: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><polygon points="12 2 22 12 12 22 2 12"/></svg>',
  },
  {
    id: 'ghost',
    label: 'Spark',
    svg: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a8 8 0 0 0-8 8v11l3-2.5L10 21l2-2 2 2 3-2.5L20 21V10a8 8 0 0 0-8-8zm-2.5 9a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm5 0a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3z"/></svg>',
  },
  {
    id: 'shield',
    label: 'Shield',
    svg: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l8 4v6c0 5.25-3.4 9.74-8 11-4.6-1.26-8-5.75-8-11V6l8-4z"/></svg>',
  },
];

const OPTION_SHAPES = [
  '<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><polygon points="12 3 22 20 2 20"/></svg>',
  '<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="12" r="9"/></svg>',
  '<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><polygon points="12 2 22 12 12 22 2 12"/></svg>',
  '<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><rect x="4" y="4" width="16" height="16" rx="3"/></svg>',
];

const OPTION_LETTERS = ['A', 'B', 'C', 'D'];
const REACTION_LABELS = {
  fire: 'Hype!',
  bolt: 'Ready!',
  clap: 'Clap!',
  star: 'GG!',
};

// ── APP STATE ────────────────────────────────────────────────────
let socket = null;
let token = localStorage.getItem('qb_token') || null;
let currentUser = null;
let myQuizzes = [];
let mySessions = [];
let templatesCache = [];

let selectedAvatar = localStorage.getItem('qb_avatar') || 'bolt';
let mode = 'idle'; // 'idle' | 'host' | 'player' | 'solo'
let currentQuizCode = '';
let currentQuizTitle = '';
let myPlayerId = '';
let myName = '';
let myScore = 0;
let myStreak = 0;
let roomLocked = false;

let timerInterval = null;
let timerLeft = 0;
let timerTotal = 0;
let questionAnswered = false;
let lastGameEndData = null;

// Quiz Builder State
let editingQuizId = null;
let builderQuestions = [];

// Solo Mode State
let soloState = null;

// Modal Resolver
let modalResolve = null;

// ── UTILITIES ────────────────────────────────────────────────────
function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderAvatarBadge(avatarId, sizeClass = '') {
  const av = AVATARS.find((a) => a.id === avatarId) || AVATARS[0];
  return `<span class="avatar-badge av-${av.id} ${sizeClass}" aria-hidden="true">${av.svg}</span>`;
}

function showScreen(id) {
  document.querySelectorAll('.screen').forEach((s) => s.classList.remove('active'));
  const el = document.getElementById(id);
  if (el) el.classList.add('active');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function getActiveScreenId() {
  const active = document.querySelector('.screen.active');
  return active ? active.id : 'screen-home';
}

function toast(msg, type = 'info') {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.className = `show ${type}`;
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove('show'), 3200);
}

function openConfirmModal(title, body, confirmLabel = 'Confirm') {
  return new Promise((resolve) => {
    modalResolve = resolve;
    document.getElementById('modal-title').textContent = title;
    document.getElementById('modal-body').textContent = body;
    document.getElementById('modal-confirm-btn').textContent = confirmLabel;
    document.getElementById('confirm-modal').classList.add('open');
  });
}

function closeModal(result) {
  document.getElementById('confirm-modal').classList.remove('open');
  if (modalResolve) {
    const fn = modalResolve;
    modalResolve = null;
    fn(result);
  }
}

function updateSoundIcon() {
  const muted = SoundFX.isMuted();
  const btn = document.getElementById('sound-toggle-btn');
  document.getElementById('sound-icon-on').style.display = muted ? 'none' : 'block';
  document.getElementById('sound-icon-off').style.display = muted ? 'block' : 'none';
  btn.classList.toggle('muted', muted);
}

function toggleSound() {
  SoundFX.toggleMute();
  updateSoundIcon();
  toast(SoundFX.isMuted() ? 'Sound effects muted' : 'Sound effects enabled', 'info');
}

function updateNavAuthUI() {
  const studioBtn = document.getElementById('nav-studio-btn');
  if (currentUser) {
    studioBtn.style.display = 'inline-flex';
    studioBtn.textContent = `${currentUser.name.split(' ')[0]} · Studio`;
  } else {
    studioBtn.style.display = 'none';
  }
}

async function handleBrandClick() {
  const active = getActiveScreenId();
  if (['screen-question', 'screen-reveal', 'screen-ready', 'screen-host-lobby', 'screen-player-lobby'].includes(active)) {
    const ok = await openConfirmModal(
      'Leave active session?',
      'Returning home will disconnect you from the current quiz session.',
      'Leave Session'
    );
    if (!ok) return;
    cleanupActiveSession();
  }
  Confetti.stop();
  showScreen('screen-home');
}

function cleanupActiveSession() {
  clearInterval(timerInterval);
  timerInterval = null;
  if (mode === 'host' && socket && currentQuizCode) {
    socket.emit('host:close', { quizCode: currentQuizCode });
  }
  if (mode === 'player' && socket) {
    socket.disconnect();
    socket = null;
  }
  mode = 'idle';
  soloState = null;
  currentQuizCode = '';
  roomLocked = false;
}

// ── INITIALIZATION ───────────────────────────────────────────────
async function bootstrapApp() {
  renderAvatarPicker();
  updateSoundIcon();
  prefillFromURL();

  // Load templates in background
  fetchTemplates();

  // Restore saved auth session if token exists
  if (token) {
    try {
      const res = await fetch('/api/auth/me', {
        headers: { Authorization: 'Bearer ' + token },
      });
      if (res.ok) {
        const data = await res.json();
        currentUser = data.user;
        updateNavAuthUI();
      } else {
        token = null;
        localStorage.removeItem('qb_token');
      }
    } catch {
      // keep silent on offline startup
    }
  }
}

function prefillFromURL() {
  const params = new URLSearchParams(window.location.search);
  const code = params.get('code');
  if (code) {
    const clean = code.trim().toUpperCase().slice(0, 6);
    const input = document.getElementById('join-code');
    if (input) input.value = clean;
    toast(`Room code ${clean} filled — pick a nickname to join!`, 'info');
  }
  const savedName = localStorage.getItem('qb_player_name');
  if (savedName) {
    const nameInput = document.getElementById('join-name');
    if (nameInput) nameInput.value = savedName;
  }
}

function renderAvatarPicker() {
  const wrap = document.getElementById('avatar-picker');
  wrap.innerHTML = AVATARS.map(
    (av) => `
      <button type="button" class="avatar-opt ${av.id === selectedAvatar ? 'selected' : ''}"
        onclick="selectAvatar('${av.id}')" title="${av.label}" aria-label="${av.label}">
        ${renderAvatarBadge(av.id)}
      </button>
    `
  ).join('');
}

function selectAvatar(id) {
  selectedAvatar = id;
  localStorage.setItem('qb_avatar', id);
  SoundFX.click();
  renderAvatarPicker();
}

async function fetchTemplates() {
  try {
    const res = await fetch('/api/quiz/templates');
    if (res.ok) {
      templatesCache = await res.json();
      renderTemplateBar();
    }
  } catch {
    // ignore
  }
}

// ── SOCKET CONNECTION ────────────────────────────────────────────
function setConnectionStatus(online) {
  const pill = document.getElementById('conn-pill');
  const label = document.getElementById('conn-label');
  pill.classList.toggle('offline', !online);
  label.textContent = online ? 'Live' : 'Reconnecting';
}

function initSocket() {
  if (socket) return socket;
  socket = io();

  socket.on('connect', () => setConnectionStatus(true));
  socket.on('disconnect', () => setConnectionStatus(false));

  socket.on('host:created', onHostCreated);
  socket.on('lobby:update', onLobbyUpdate);
  socket.on('player:joined', onPlayerJoinedAck);
  socket.on('player:kicked', onPlayerKicked);
  socket.on('player:answerAck', onAnswerAck);
  socket.on('game:reaction', onFloatingReaction);
  socket.on('game:getReady', onGetReady);
  socket.on('game:question', onQuestion);
  socket.on('game:answerProgress', onAnswerProgress);
  socket.on('game:reveal', onReveal);
  socket.on('game:end', onGameEnd);
  socket.on('game:hostLeft', onHostLeft);

  socket.on('error', (msg) => {
    toast(msg || 'Something went wrong', 'error');
  });

  return socket;
}

function emitWhenConnected(event, payload) {
  const s = initSocket();
  if (s.connected) {
    s.emit(event, payload);
  } else {
    s.once('connect', () => s.emit(event, payload));
  }
}

// ── HOME: JOIN LIVE GAME ─────────────────────────────────────────
function joinGame() {
  const name = document.getElementById('join-name').value.trim();
  const code = document.getElementById('join-code').value.trim().toUpperCase();

  if (!name) return toast('Enter your nickname first', 'error');
  if (code.length !== 6) return toast('Enter a valid 6-character game code', 'error');

  localStorage.setItem('qb_player_name', name);
  myName = name;
  myScore = 0;
  myStreak = 0;
  mode = 'player';
  currentQuizCode = code;

  SoundFX.click();
  emitWhenConnected('player:join', {
    quizCode: code,
    playerName: name,
    avatar: selectedAvatar,
  });
}

function onPlayerJoinedAck(data) {
  SoundFX.join();
  myPlayerId = data.playerId;
  currentQuizTitle = data.title || 'Live Quiz';

  document.getElementById('player-lobby-avatar').innerHTML = renderAvatarBadge(data.avatar, 'lg');
  document.getElementById('player-lobby-name').textContent = data.playerName;
  document.getElementById('player-lobby-title').textContent = currentQuizTitle;
  document.getElementById('player-lobby-code').textContent = data.quizCode;
  document.getElementById('player-lobby-qcount').textContent = `${data.questionCount} questions`;

  renderPlayerLobbyRoster(data.players || []);
  showScreen('screen-player-lobby');
}

function renderPlayerLobbyRoster(players) {
  document.getElementById('player-lobby-count').textContent = `${players.length} joined`;
  const wrap = document.getElementById('player-lobby-roster');
  wrap.innerHTML = players
    .map(
      (p) => `
      <div class="player-chip">
        ${renderAvatarBadge(p.avatar)}
        <span>${escapeHtml(p.name)}</span>
      </div>
    `
    )
    .join('');
}

function sendReaction(reaction) {
  if (!socket || !currentQuizCode) return;
  SoundFX.click();
  socket.emit('player:react', { quizCode: currentQuizCode, reaction });
}

function onFloatingReaction({ reaction, playerName, avatar }) {
  const layer = document.getElementById('reaction-layer');
  const el = document.createElement('div');
  el.className = 'floating-reaction';
  el.style.left = `${12 + Math.random() * 72}%`;
  el.innerHTML = `${renderAvatarBadge(avatar)} <span>${escapeHtml(playerName)}: ${escapeHtml(REACTION_LABELS[reaction] || 'Hype!')}</span>`;
  layer.appendChild(el);
  setTimeout(() => el.remove(), 2500);
}

function leavePlayerRoom() {
  cleanupActiveSession();
  showScreen('screen-home');
}

function onPlayerKicked({ message }) {
  cleanupActiveSession();
  showScreen('screen-home');
  toast(message || 'Removed from room', 'error');
}

function onHostLeft({ message }) {
  clearInterval(timerInterval);
  if (mode === 'player') {
    cleanupActiveSession();
    showScreen('screen-home');
    toast(message || 'The host ended the room', 'error');
  }
}

// ── AUTHENTICATION ───────────────────────────────────────────────
function openHostEntry() {
  SoundFX.click();
  if (currentUser && token) {
    loadDashboard();
  } else {
    showScreen('screen-auth');
  }
}

function openHostStudio() {
  if (currentUser && token) {
    loadDashboard();
  } else {
    showScreen('screen-auth');
  }
}

function setAuthMode(tab) {
  const isLogin = tab === 'login';
  document.getElementById('auth-tab-login').classList.toggle('active', isLogin);
  document.getElementById('auth-tab-register').classList.toggle('active', !isLogin);
  document.getElementById('auth-login-form').style.display = isLogin ? 'flex' : 'none';
  document.getElementById('auth-register-form').style.display = isLogin ? 'none' : 'flex';
}

async function authLogin() {
  const email = document.getElementById('auth-email').value.trim();
  const password = document.getElementById('auth-password').value;
  if (!email || !password) return toast('Enter email and password', 'error');

  const btn = document.getElementById('auth-login-btn');
  btn.disabled = true;
  btn.textContent = 'Signing in...';

  try {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json();
    if (!res.ok) return toast(data.message || 'Login failed', 'error');

    token = data.token;
    currentUser = data.user;
    localStorage.setItem('qb_token', token);
    updateNavAuthUI();
    SoundFX.join();
    toast(`Welcome back, ${currentUser.name}!`, 'success');
    loadDashboard();
  } catch {
    toast('Network error — please try again', 'error');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Log in to Host Studio';
  }
}

async function authRegister() {
  const name = document.getElementById('reg-name').value.trim();
  const email = document.getElementById('reg-email').value.trim();
  const password = document.getElementById('reg-password').value;
  if (!name || !email || !password) return toast('Fill in all fields', 'error');

  const btn = document.getElementById('auth-register-btn');
  btn.disabled = true;
  btn.textContent = 'Creating account...';

  try {
    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, password }),
    });
    const data = await res.json();
    if (!res.ok) return toast(data.message || 'Registration failed', 'error');

    token = data.token;
    currentUser = data.user;
    localStorage.setItem('qb_token', token);
    updateNavAuthUI();
    SoundFX.join();
    toast('Host account created!', 'success');
    loadDashboard();
  } catch {
    toast('Network error — please try again', 'error');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Create Host Account';
  }
}

function logout() {
  cleanupActiveSession();
  token = null;
  currentUser = null;
  myQuizzes = [];
  mySessions = [];
  localStorage.removeItem('qb_token');
  updateNavAuthUI();
  showScreen('screen-home');
  toast('Signed out', 'info');
}

// ── HOST STUDIO (DASHBOARD) ──────────────────────────────────────
async function loadDashboard(initialTab = 'quizzes') {
  if (!currentUser || !token) return showScreen('screen-auth');

  document.getElementById('dash-welcome').textContent = `${currentUser.name}'s Host Studio`;
  document.getElementById('dash-email').textContent = currentUser.email;
  showScreen('screen-dashboard');
  switchStudioTab(initialTab);

  if (builderQuestions.length === 0) {
    resetBuilder(false);
  }
  renderTemplateBar();

  await Promise.all([loadMyQuizzes(), loadMySessions()]);
  updateStudioStats();
}

function switchStudioTab(tab) {
  ['quizzes', 'builder', 'history'].forEach((t) => {
    document.getElementById(`studio-tab-${t}`).classList.toggle('active', t === tab);
    document.getElementById(`studio-panel-${t}`).style.display = t === tab ? 'flex' : 'none';
  });
}

function updateStudioStats() {
  document.getElementById('stat-total-quizzes').textContent = myQuizzes.length;
  const totalQ = myQuizzes.reduce((acc, q) => acc + (q.questions ? q.questions.length : 0), 0);
  document.getElementById('stat-total-questions').textContent = totalQ;
  document.getElementById('stat-total-sessions').textContent = mySessions.length;
}

async function loadMyQuizzes() {
  try {
    const res = await fetch('/api/quiz/my', {
      headers: { Authorization: 'Bearer ' + token },
    });
    if (res.status === 401) return logout();
    myQuizzes = await res.json();
    renderMyQuizzes();
    updateStudioStats();
  } catch {
    document.getElementById('my-quizzes-list').innerHTML =
      '<div class="empty-state">Could not load quizzes. Please refresh.</div>';
  }
}

function renderMyQuizzes() {
  const el = document.getElementById('my-quizzes-list');
  const query = (document.getElementById('quiz-search').value || '').trim().toLowerCase();

  const filtered = myQuizzes.filter((q) => {
    if (!query) return true;
    return (
      (q.title || '').toLowerCase().includes(query) ||
      (q.category || '').toLowerCase().includes(query) ||
      (q.code || '').toLowerCase().includes(query)
    );
  });

  if (!filtered.length) {
    el.innerHTML = `<div class="empty-state" style="grid-column:1/-1">${
      myQuizzes.length
        ? 'No quizzes match your search.'
        : 'No quizzes yet — click "+ New Quiz" or load a starter template to get started!'
    }</div>`;
    return;
  }

  el.innerHTML = filtered
    .map((q) => {
      const qLen = (q.questions || []).length;
      const totalSec = (q.questions || []).reduce((s, item) => s + (item.timeLimit || 20), 0);
      const mins = Math.max(1, Math.round(totalSec / 60));
      return `
        <article class="quiz-card">
          <div class="quiz-card-top">
            <span class="category-tag">${escapeHtml(q.category || 'General')}</span>
            <span class="code-chip">${escapeHtml(q.code)}</span>
          </div>
          <div>
            <div class="quiz-card-title">${escapeHtml(q.title)}</div>
            ${q.description ? `<div class="quiz-card-desc">${escapeHtml(q.description)}</div>` : ''}
          </div>
          <div class="quiz-card-meta">
            <span>${qLen} question${qLen !== 1 ? 's' : ''}</span>
            <span>·</span>
            <span>~${mins} min</span>
            <span>·</span>
            <span>${q.playCount || 0} plays</span>
          </div>
          <div class="quiz-card-actions">
            <button class="btn btn-primary btn-auto btn-sm" onclick="hostQuiz('${escapeHtml(q.code)}')">Host Live</button>
            <button class="btn btn-ghost btn-auto btn-sm" onclick="startSoloQuizById('${escapeHtml(q._id)}')">Practice</button>
            <button class="btn btn-ghost btn-auto btn-sm" onclick="editQuiz('${escapeHtml(q._id)}')">Edit</button>
            <button class="btn btn-ghost btn-auto btn-sm" onclick="duplicateQuiz('${escapeHtml(q._id)}')" title="Duplicate quiz">Copy</button>
            <button class="btn btn-ghost btn-auto btn-sm" onclick="exportQuizJSON('${escapeHtml(q._id)}')" title="Export JSON">JSON</button>
            <button class="btn btn-danger btn-auto btn-sm" onclick="deleteQuiz('${escapeHtml(q._id)}', '${escapeHtml(q.title)}')">Delete</button>
          </div>
        </article>
      `;
    })
    .join('');
}

async function loadMySessions() {
  try {
    const res = await fetch('/api/quiz/sessions', {
      headers: { Authorization: 'Bearer ' + token },
    });
    if (!res.ok) return;
    mySessions = await res.json();
    renderSessionsHistory();
    updateStudioStats();
  } catch {
    // ignore
  }
}

function renderSessionsHistory() {
  const el = document.getElementById('sessions-list');
  if (!mySessions.length) {
    el.innerHTML =
      '<div class="empty-state">No completed live games yet. Host a quiz to capture accuracy, top scorers, and question breakdowns!</div>';
    return;
  }

  el.innerHTML = mySessions
    .map((s) => {
      const dateStr = new Date(s.playedAt || s.createdAt).toLocaleString(undefined, {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
      const winner = s.topPlayers && s.topPlayers[0];
      return `
        <div class="session-card">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap">
            <div>
              <div class="section-title">${escapeHtml(s.quizTitle)}</div>
              <div class="section-sub">${escapeHtml(dateStr)} · Code ${escapeHtml(s.quizCode)}</div>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap">
              <span class="hud-pill">${s.playerCount} players</span>
              <span class="hud-pill" style="color:var(--green)">${s.avgAccuracy}% avg accuracy</span>
            </div>
          </div>
          ${
            winner
              ? `<div style="display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:11px;background:var(--surface-2)">
                  ${renderAvatarBadge(winner.avatar)}
                  <div style="flex:1">
                    <div style="font-size:0.74rem;color:var(--amber);font-weight:700;text-transform:uppercase">Winner</div>
                    <div style="font-weight:700">${escapeHtml(winner.name)}</div>
                  </div>
                  <div style="font-family:var(--font-mono);font-weight:800">${winner.score.toLocaleString()} pts</div>
                </div>`
              : ''
          }
        </div>
      `;
    })
    .join('');
}

// ── QUIZ BUILDER (CREATE / EDIT / TEMPLATES / IMPORT-EXPORT) ─────
function renderTemplateBar() {
  const bar = document.getElementById('template-bar');
  if (!bar) return;
  if (!templatesCache.length) {
    bar.innerHTML = '<span style="font-size:0.8rem;color:var(--muted)">Templates loading...</span>';
    return;
  }
  bar.innerHTML = templatesCache
    .map(
      (t) => `
      <button type="button" class="template-chip" onclick="applyTemplate('${escapeHtml(t.id)}')">
        ${escapeHtml(t.title)} (${t.questions.length}Q)
      </button>
    `
    )
    .join('');
}

function applyTemplate(templateId) {
  const tpl = templatesCache.find((t) => t.id === templateId);
  if (!tpl) return;
  SoundFX.click();
  editingQuizId = null;
  document.getElementById('builder-mode-title').textContent = 'Create New Quiz';
  document.getElementById('cancel-edit-btn').style.display = 'none';
  document.getElementById('save-quiz-btn').textContent = 'Save Quiz';

  document.getElementById('new-quiz-title').value = tpl.title;
  document.getElementById('new-quiz-category').value = tpl.category || 'General';
  document.getElementById('new-quiz-desc').value = tpl.description || '';

  builderQuestions = tpl.questions.map((q) => ({
    question: q.question,
    type: q.type || 'mcq',
    options: [...q.options],
    correctIndex: q.correctIndex,
    timeLimit: q.timeLimit || 20,
    pointsMultiplier: q.pointsMultiplier || 1,
    explanation: q.explanation || '',
  }));

  renderBuilderQuestions();
  toast(`Loaded "${tpl.title}" — customize and save!`, 'success');
}

function startNewQuizBuilder() {
  resetBuilder(false);
  switchStudioTab('builder');
}

function resetBuilder(showToastMsg = true) {
  editingQuizId = null;
  document.getElementById('builder-mode-title').textContent = 'Create New Quiz';
  document.getElementById('cancel-edit-btn').style.display = 'none';
  document.getElementById('save-quiz-btn').textContent = 'Save Quiz';
  document.getElementById('new-quiz-title').value = '';
  document.getElementById('new-quiz-category').value = 'General';
  document.getElementById('new-quiz-desc').value = '';

  builderQuestions = [createEmptyQuestion('mcq')];
  renderBuilderQuestions();
  if (showToastMsg) toast('Builder reset', 'info');
}

function createEmptyQuestion(type = 'mcq') {
  return {
    question: '',
    type,
    options: type === 'boolean' ? ['True', 'False'] : ['', '', '', ''],
    correctIndex: 0,
    timeLimit: 20,
    pointsMultiplier: 1,
    explanation: '',
  };
}

function syncBuilderFromDOM() {
  const cards = document.querySelectorAll('#questions-builder .q-editor-card');
  cards.forEach((card, idx) => {
    if (!builderQuestions[idx]) return;
    const q = builderQuestions[idx];
    q.question = card.querySelector('.q-text').value;
    q.explanation = card.querySelector('.q-explanation').value;
    q.timeLimit = Number(card.querySelector('.q-time').value) || 20;
    const optInputs = [...card.querySelectorAll('.q-opt')];
    q.options = optInputs.map((inp) => inp.value);
  });
}

function renderBuilderQuestions() {
  const wrap = document.getElementById('questions-builder');
  wrap.innerHTML = builderQuestions
    .map((q, idx) => {
      const isBool = q.type === 'boolean';
      const optsHtml = q.options
        .map((opt, oi) => {
          const isCorrect = q.correctIndex === oi;
          return `
            <div class="opt-input-wrap ${isCorrect ? 'is-correct' : ''}">
              <button type="button" class="opt-radio-btn" onclick="setQuestionCorrect(${idx}, ${oi})" title="Mark as correct answer">
                ${isCorrect ? '✓' : OPTION_LETTERS[oi]}
              </button>
              <input class="q-opt" value="${escapeHtml(opt)}" placeholder="Option ${OPTION_LETTERS[oi]}" ${isBool ? 'readonly' : ''} maxlength="140" />
            </div>
          `;
        })
        .join('');

      return `
        <div class="q-editor-card" data-q-index="${idx}">
          <div class="q-editor-head">
            <div class="q-num-badge">
              <span>Q${idx + 1}</span>
              ${q.pointsMultiplier === 2 ? '<span class="hud-pill bonus" style="padding:2px 8px;font-size:0.72rem">2x PTS</span>' : ''}
            </div>
            <div class="q-controls">
              <select class="q-mini-select" onchange="setQuestionType(${idx}, this.value)" title="Question type">
                <option value="mcq" ${!isBool ? 'selected' : ''}>4-Choice MCQ</option>
                <option value="boolean" ${isBool ? 'selected' : ''}>True / False</option>
              </select>
              <select class="q-mini-select q-time" onchange="setQuestionTime(${idx}, this.value)" title="Time limit">
                ${[10, 15, 20, 30, 45, 60]
                  .map((sec) => `<option value="${sec}" ${q.timeLimit === sec ? 'selected' : ''}>${sec}s</option>`)
                  .join('')}
              </select>
              <button type="button" class="toggle-pill ${q.pointsMultiplier === 2 ? 'active' : ''}" onclick="toggleQuestionDouble(${idx})" title="Double points bonus round">
                2x Points
              </button>
              <button type="button" class="icon-btn" style="width:30px;height:30px" onclick="moveQuestion(${idx}, -1)" ${idx === 0 ? 'disabled' : ''} title="Move up">↑</button>
              <button type="button" class="icon-btn" style="width:30px;height:30px" onclick="moveQuestion(${idx}, 1)" ${idx === builderQuestions.length - 1 ? 'disabled' : ''} title="Move down">↓</button>
              <button type="button" class="icon-btn" style="width:30px;height:30px" onclick="duplicateBuilderQuestion(${idx})" title="Duplicate question">⧉</button>
              <button type="button" class="icon-btn" style="width:30px;height:30px;color:var(--red)" onclick="removeQuestion(${idx})" ${builderQuestions.length <= 1 ? 'disabled' : ''} title="Remove question">✕</button>
            </div>
          </div>

          <input class="q-text" value="${escapeHtml(q.question)}" placeholder="Type your question here..." maxlength="300" />

          <div>
            <div style="font-size:0.72rem;color:var(--muted);margin-bottom:6px">Click A/B/C/D on the left to select the correct answer</div>
            <div class="q-options-grid">${optsHtml}</div>
          </div>

          <input class="q-explanation" value="${escapeHtml(q.explanation || '')}" placeholder="Optional explanation shown after answer reveal..." maxlength="400" style="font-size:0.86rem;padding:9px 12px" />
        </div>
      `;
    })
    .join('');

  updateBuilderSummary();
}

function updateBuilderSummary() {
  const count = builderQuestions.length;
  const totalSec = builderQuestions.reduce((sum, q) => sum + (Number(q.timeLimit) || 20), 0);
  const mins = Math.floor(totalSec / 60);
  const rem = totalSec % 60;
  const dur = mins > 0 ? `${mins}m ${rem}s` : `${rem}s`;
  document.getElementById('builder-summary').textContent = `${count} question${count !== 1 ? 's' : ''} · ~${dur} total timer`;
}

function addQuestion() {
  syncBuilderFromDOM();
  builderQuestions.push(createEmptyQuestion('mcq'));
  renderBuilderQuestions();
}

function removeQuestion(idx) {
  if (builderQuestions.length <= 1) return;
  syncBuilderFromDOM();
  builderQuestions.splice(idx, 1);
  renderBuilderQuestions();
}

function duplicateBuilderQuestion(idx) {
  syncBuilderFromDOM();
  const q = builderQuestions[idx];
  builderQuestions.splice(idx + 1, 0, {
    ...q,
    options: [...q.options],
  });
  renderBuilderQuestions();
}

function moveQuestion(idx, dir) {
  syncBuilderFromDOM();
  const next = idx + dir;
  if (next < 0 || next >= builderQuestions.length) return;
  const tmp = builderQuestions[idx];
  builderQuestions[idx] = builderQuestions[next];
  builderQuestions[next] = tmp;
  renderBuilderQuestions();
}

function setQuestionCorrect(qIdx, optIdx) {
  syncBuilderFromDOM();
  builderQuestions[qIdx].correctIndex = optIdx;
  SoundFX.click();
  renderBuilderQuestions();
}

function setQuestionType(qIdx, type) {
  syncBuilderFromDOM();
  const q = builderQuestions[qIdx];
  q.type = type;
  if (type === 'boolean') {
    q.options = ['True', 'False'];
    if (q.correctIndex > 1) q.correctIndex = 0;
  } else if (q.options.length < 4) {
    q.options = [q.options[0] || '', q.options[1] || '', '', ''];
  }
  renderBuilderQuestions();
}

function setQuestionTime(qIdx, val) {
  syncBuilderFromDOM();
  builderQuestions[qIdx].timeLimit = Number(val) || 20;
  updateBuilderSummary();
}

function toggleQuestionDouble(qIdx) {
  syncBuilderFromDOM();
  builderQuestions[qIdx].pointsMultiplier = builderQuestions[qIdx].pointsMultiplier === 2 ? 1 : 2;
  SoundFX.click();
  renderBuilderQuestions();
}

async function editQuiz(id) {
  const quiz = myQuizzes.find((q) => q._id === id);
  if (!quiz) return;
  editingQuizId = quiz._id;
  document.getElementById('builder-mode-title').textContent = `Editing: ${quiz.title}`;
  document.getElementById('cancel-edit-btn').style.display = 'inline-flex';
  document.getElementById('save-quiz-btn').textContent = 'Save Changes';

  document.getElementById('new-quiz-title').value = quiz.title || '';
  document.getElementById('new-quiz-category').value = quiz.category || 'General';
  document.getElementById('new-quiz-desc').value = quiz.description || '';

  builderQuestions = (quiz.questions || []).map((q) => ({
    question: q.question || '',
    type: q.type || (q.options && q.options.length === 2 ? 'boolean' : 'mcq'),
    options: [...(q.options || ['', '', '', ''])],
    correctIndex: Number(q.correctIndex) || 0,
    timeLimit: Number(q.timeLimit) || 20,
    pointsMultiplier: Number(q.pointsMultiplier) === 2 ? 2 : 1,
    explanation: q.explanation || '',
  }));

  renderBuilderQuestions();
  switchStudioTab('builder');
}

async function saveQuiz() {
  syncBuilderFromDOM();
  const title = document.getElementById('new-quiz-title').value.trim();
  const category = document.getElementById('new-quiz-category').value;
  const description = document.getElementById('new-quiz-desc').value.trim();

  if (!title) return toast('Enter a quiz title', 'error');

  for (let i = 0; i < builderQuestions.length; i++) {
    const q = builderQuestions[i];
    if (!q.question.trim()) return toast(`Question ${i + 1} needs question text`, 'error');
    if (q.options.some((o) => !o.trim())) return toast(`Fill in all options for Question ${i + 1}`, 'error');
  }

  const btn = document.getElementById('save-quiz-btn');
  btn.disabled = true;
  btn.textContent = editingQuizId ? 'Updating...' : 'Saving...';

  try {
    const url = editingQuizId ? `/api/quiz/${editingQuizId}` : '/api/quiz';
    const method = editingQuizId ? 'PUT' : 'POST';
    const res = await fetch(url, {
      method,
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + token,
      },
      body: JSON.stringify({ title, category, description, questions: builderQuestions }),
    });
    const data = await res.json();
    if (!res.ok) return toast(data.message || 'Could not save quiz', 'error');

    SoundFX.correct(2);
    toast(editingQuizId ? 'Quiz updated!' : `Quiz created! Code: ${data.code}`, 'success');
    resetBuilder(false);
    await loadMyQuizzes();
    switchStudioTab('quizzes');
  } catch {
    toast('Network error while saving', 'error');
  } finally {
    btn.disabled = false;
    btn.textContent = editingQuizId ? 'Save Changes' : 'Save Quiz';
  }
}

async function duplicateQuiz(id) {
  try {
    const res = await fetch(`/api/quiz/${id}/duplicate`, {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + token },
    });
    if (!res.ok) return toast('Failed to duplicate quiz', 'error');
    const copy = await res.json();
    SoundFX.click();
    toast(`Duplicated! New code: ${copy.code}`, 'success');
    await loadMyQuizzes();
  } catch {
    toast('Network error', 'error');
  }
}

async function deleteQuiz(id, title) {
  const ok = await openConfirmModal(
    'Delete Quiz?',
    `Are you sure you want to permanently delete "${title}"?`,
    'Delete Quiz'
  );
  if (!ok) return;

  const res = await fetch(`/api/quiz/${id}`, {
    method: 'DELETE',
    headers: { Authorization: 'Bearer ' + token },
  });
  if (res.ok) {
    toast('Quiz deleted', 'success');
    await loadMyQuizzes();
  } else {
    toast('Could not delete quiz', 'error');
  }
}

function exportQuizJSON(id) {
  const quiz = myQuizzes.find((q) => q._id === id);
  if (!quiz) return;
  const payload = {
    title: quiz.title,
    category: quiz.category || 'General',
    description: quiz.description || '',
    questions: quiz.questions.map((q) => ({
      question: q.question,
      type: q.type || 'mcq',
      options: q.options,
      correctIndex: q.correctIndex,
      timeLimit: q.timeLimit || 20,
      pointsMultiplier: q.pointsMultiplier || 1,
      explanation: q.explanation || '',
    })),
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${quiz.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.quizblitz.json`;
  a.click();
  URL.revokeObjectURL(a.href);
  toast('Quiz JSON downloaded', 'success');
}

function handleImportJSON(event) {
  const file = event.target.files[0];
  event.target.value = '';
  if (!file) return;

  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(reader.result);
      if (!parsed.title || !Array.isArray(parsed.questions) || !parsed.questions.length) {
        return toast('Invalid quiz JSON format', 'error');
      }
      editingQuizId = null;
      document.getElementById('builder-mode-title').textContent = 'Imported Quiz (Review & Save)';
      document.getElementById('cancel-edit-btn').style.display = 'none';
      document.getElementById('save-quiz-btn').textContent = 'Save Imported Quiz';
      document.getElementById('new-quiz-title').value = parsed.title;
      document.getElementById('new-quiz-category').value = parsed.category || 'General';
      document.getElementById('new-quiz-desc').value = parsed.description || '';
      builderQuestions = parsed.questions.map((q) => ({
        question: q.question || '',
        type: q.type === 'boolean' ? 'boolean' : 'mcq',
        options: Array.isArray(q.options) ? q.options : ['', '', '', ''],
        correctIndex: Number(q.correctIndex) || 0,
        timeLimit: Number(q.timeLimit) || 20,
        pointsMultiplier: Number(q.pointsMultiplier) === 2 ? 2 : 1,
        explanation: q.explanation || '',
      }));
      renderBuilderQuestions();
      switchStudioTab('builder');
      toast('Quiz imported into builder — click Save to publish!', 'success');
    } catch {
      toast('Could not parse JSON file', 'error');
    }
  };
  reader.readAsText(file);
}

// ── HOST LIVE GAME LOBBY ─────────────────────────────────────────
function hostQuiz(code) {
  mode = 'host';
  currentQuizCode = code;
  roomLocked = false;
  SoundFX.click();

  emitWhenConnected('host:create', {
    quizCode: code,
    token,
  });
}

function onHostCreated({ quizCode, title, category, questionCount }) {
  currentQuizCode = quizCode;
  currentQuizTitle = title;
  roomLocked = false;

  const originText = window.location.host;
  const joinUrl = `${window.location.origin}/?code=${quizCode}`;

  document.getElementById('lobby-category').textContent = category || 'General';
  document.getElementById('lobby-quiz-title').textContent = title;
  document.getElementById('lobby-origin').textContent = originText;
  document.getElementById('lobby-code').textContent = quizCode;
  document.getElementById('lobby-qr').innerHTML = QRCodeSVG.renderSVG(joinUrl, 162);
  document.getElementById('lobby-q-count').textContent = `${questionCount} question${questionCount !== 1 ? 's' : ''} ready`;
  document.getElementById('lobby-players').innerHTML =
    '<div class="empty-state" style="width:100%">Waiting for players to scan the QR code or enter the room code...</div>';
  document.getElementById('lobby-count').textContent = '0 players';
  document.getElementById('start-btn').disabled = true;
  document.getElementById('lock-room-btn').textContent = 'Lock Room';

  showScreen('screen-host-lobby');
  SoundFX.join();
  toast(`Room ${quizCode} is live!`, 'success');
}

function onLobbyUpdate({ players, locked }) {
  roomLocked = Boolean(locked);
  if (mode === 'host') {
    const grid = document.getElementById('lobby-players');
    document.getElementById('lobby-count').textContent = `${players.length} player${players.length !== 1 ? 's' : ''}`;
    document.getElementById('start-btn').disabled = players.length === 0;
    document.getElementById('lock-room-btn').textContent = roomLocked ? 'Unlock Room' : 'Lock Room';

    if (!players.length) {
      grid.innerHTML =
        '<div class="empty-state" style="width:100%">Waiting for players to scan the QR code or enter the room code...</div>';
    } else {
      grid.innerHTML = players
        .map(
          (p) => `
          <div class="player-chip">
            ${renderAvatarBadge(p.avatar)}
            <span>${escapeHtml(p.name)}</span>
            <button type="button" class="kick-btn" onclick="kickPlayer('${escapeHtml(p.id)}')" title="Remove player">✕</button>
          </div>
        `
        )
        .join('');
    }
    if (players.length > 0) SoundFX.join();
  } else if (mode === 'player') {
    renderPlayerLobbyRoster(players);
  }
}

function toggleRoomLock() {
  if (!socket || !currentQuizCode) return;
  SoundFX.click();
  socket.emit('host:toggleLock', { quizCode: currentQuizCode });
}

function kickPlayer(playerId) {
  if (!socket || !currentQuizCode) return;
  socket.emit('host:kick', { quizCode: currentQuizCode, playerId });
}

function copyQuizCode() {
  navigator.clipboard?.writeText(currentQuizCode).then(() => {
    toast(`Code ${currentQuizCode} copied!`, 'success');
  });
}

function copyJoinLink() {
  const link = `${window.location.origin}/?code=${currentQuizCode}`;
  navigator.clipboard?.writeText(link).then(() => {
    toast('Join link copied to clipboard!', 'success');
  });
}

function closeHostLobby() {
  cleanupActiveSession();
  loadDashboard('quizzes');
  toast('Room closed', 'info');
}

function startQuiz() {
  if (!socket || !currentQuizCode) return;
  SoundFX.ready();
  socket.emit('host:next', { quizCode: currentQuizCode });
}

function advanceNextQuestion() {
  if (mode === 'solo') {
    soloNextQuestion();
    return;
  }
  if (!socket || !currentQuizCode) return;
  SoundFX.click();
  socket.emit('host:next', { quizCode: currentQuizCode });
}

function hostRevealEarly() {
  if (!socket || !currentQuizCode) return;
  socket.emit('host:revealEarly', { quizCode: currentQuizCode });
}

async function confirmHostEndGame() {
  const ok = await openConfirmModal(
    'End quiz early?',
    'This will finish the game right now and display the final podium with current scores.',
    'End Quiz Now'
  );
  if (!ok) return;
  socket.emit('host:endGame', { quizCode: currentQuizCode });
}

// ── GET READY INTERSTITIAL ───────────────────────────────────────
function onGetReady({ index, total, pointsMultiplier, type }) {
  clearInterval(timerInterval);
  SoundFX.ready();

  document.getElementById('ready-kicker').textContent = type === 'boolean' ? 'TRUE OR FALSE' : 'MULTIPLE CHOICE';
  document.getElementById('ready-title').textContent = `Question ${index + 1} of ${total}`;
  document.getElementById('ready-double-pill').style.display = pointsMultiplier === 2 ? 'inline-flex' : 'none';

  // Restart CSS bar animation cleanly
  const bar = document.getElementById('ready-bar-fill');
  bar.style.animation = 'none';
  void bar.offsetWidth;
  bar.style.animation = '';

  showScreen('screen-ready');
}

// ── ACTIVE QUESTION ARENA ────────────────────────────────────────
function onQuestion({ index, total, question, options, timeLimit, pointsMultiplier, totalPlayers }) {
  questionAnswered = false;
  clearInterval(timerInterval);

  document.getElementById('q-counter').textContent = `Q ${index + 1} / ${total}`;
  document.getElementById('q-double-badge').style.display = pointsMultiplier === 2 ? 'inline-flex' : 'none';
  document.getElementById('q-progress').style.width = `${((index + 1) / total) * 100}%`;
  document.getElementById('question-text').textContent = question;

  const scoreEl = document.getElementById('q-score');
  const streakEl = document.getElementById('q-streak-pill');
  if (mode === 'host') {
    scoreEl.textContent = 'Host View';
    streakEl.style.display = 'none';
  } else {
    scoreEl.textContent = `${myScore.toLocaleString()} pts`;
    if (myStreak >= 2) {
      streakEl.style.display = 'inline-flex';
      streakEl.textContent = `🔥 ${myStreak} Streak`;
    } else {
      streakEl.style.display = 'none';
    }
  }

  // Render tactile answer tiles
  const grid = document.getElementById('answers-grid');
  grid.innerHTML = options
    .map(
      (opt, i) => `
      <button type="button" class="ans-btn color-${i % 4} ${mode === 'host' ? 'host-option-preview' : ''}"
        ${mode === 'host' ? 'disabled' : `onclick="submitAnswer(${i})"`}>
        <span class="ans-shape">${OPTION_SHAPES[i % 4]}</span>
        <span class="ans-label">${escapeHtml(opt)}</span>
        ${mode !== 'host' ? `<span class="ans-key">${i + 1}</span>` : ''}
      </button>
    `
    )
    .join('');

  document.getElementById('player-waiting').style.display = 'none';
  document.getElementById('player-answered-progress').textContent = '';

  const hostBar = document.getElementById('host-question-bar');
  if (mode === 'host') {
    hostBar.style.display = 'flex';
    document.getElementById('host-answered-pill').textContent = `0 / ${totalPlayers || 0} answered`;
  } else {
    hostBar.style.display = 'none';
  }

  // Start synchronized circular timer
  timerLeft = timeLimit;
  timerTotal = timeLimit;
  updateTimerUI(timerLeft, timerTotal);
  timerInterval = setInterval(() => {
    timerLeft = Math.max(0, timerLeft - 1);
    updateTimerUI(timerLeft, timerTotal);
    if (timerLeft > 0 && timerLeft <= 5) {
      SoundFX.tick(true);
    }
    if (timerLeft <= 0) {
      clearInterval(timerInterval);
      if (mode === 'solo' && !questionAnswered) {
        soloSubmitAnswer(-1);
      }
    }
  }, 1000);

  showScreen('screen-question');
}

function updateTimerUI(left, total) {
  document.getElementById('timer-num').textContent = left;
  const circ = document.getElementById('timer-circle');
  const ring = document.getElementById('timer-ring');
  const dashLen = 219.9;
  const pct = total > 0 ? left / total : 0;
  circ.style.strokeDashoffset = dashLen * (1 - pct);
  circ.style.stroke = pct > 0.5 ? '#8b7eff' : pct > 0.25 ? '#fbbf24' : '#fb7185';
  ring.classList.toggle('urgent', left > 0 && left <= 5);
}

function submitAnswer(index) {
  if (questionAnswered || mode === 'host') return;
  questionAnswered = true;
  SoundFX.lock();

  document.querySelectorAll('#answers-grid .ans-btn').forEach((btn, i) => {
    btn.disabled = true;
    if (i === index) btn.classList.add('selected-pick');
    else btn.classList.add('dim');
  });

  if (mode === 'solo') {
    soloSubmitAnswer(index);
    return;
  }

  document.getElementById('player-waiting').style.display = 'block';
  socket.emit('player:answer', {
    quizCode: currentQuizCode,
    answerIndex: index,
  });
}

function onAnswerAck({ answeredCount, totalPlayers }) {
  const el = document.getElementById('player-answered-progress');
  if (el && totalPlayers) {
    el.textContent = `(${answeredCount}/${totalPlayers} locked in)`;
  }
}

function onAnswerProgress({ answeredCount, totalPlayers }) {
  const hostPill = document.getElementById('host-answered-pill');
  if (hostPill) hostPill.textContent = `${answeredCount} / ${totalPlayers} answered`;
  const playerProg = document.getElementById('player-answered-progress');
  if (playerProg && questionAnswered) {
    playerProg.textContent = `(${answeredCount}/${totalPlayers} locked in)`;
  }
}

// ── REVEAL SCREEN ────────────────────────────────────────────────
function onReveal(data) {
  clearInterval(timerInterval);

  const banner = document.getElementById('reveal-banner');
  const headline = document.getElementById('reveal-headline');
  const sub = document.getElementById('reveal-sub');
  const ptsEl = document.getElementById('reveal-points');

  if (data.forHost) {
    banner.className = 'result-banner host';
    headline.textContent = `Correct Answer: ${OPTION_LETTERS[data.correctIndex]} — ${data.correctOptionText}`;
    sub.textContent = `${data.correctRate}% of players got this right (${data.totalAnswered}/${data.totalPlayers} answered)`;
    ptsEl.textContent = `${data.correctRate}%`;
    SoundFX.join();
  } else {
    const pr = data.playerResult || {};
    myScore = pr.totalScore ?? myScore;
    myStreak = pr.streak ?? 0;

    if (pr.wasCorrect) {
      banner.className = 'result-banner correct';
      headline.textContent = pr.streak >= 2 ? `Correct! 🔥 ${pr.streak} Streak!` : 'Correct Answer!';
      const bonusNote = pr.streakBonus > 0 ? ` (incl. +${pr.streakBonus} streak bonus)` : '';
      const rankNote = pr.rank ? `Rank #${pr.rank}${pr.rankDelta > 0 ? ` (▲ +${pr.rankDelta})` : ''}` : '';
      sub.textContent = `${rankNote}${bonusNote}`.trim() || `Total: ${myScore.toLocaleString()} pts`;
      ptsEl.textContent = `+${pr.pointsEarned.toLocaleString()} pts`;
      SoundFX.correct(pr.streak || 1);
    } else {
      banner.className = 'result-banner wrong';
      headline.textContent = pr.answered ? 'Not quite!' : "Time's up!";
      sub.textContent = `Correct answer: ${OPTION_LETTERS[data.correctIndex]} — ${data.correctOptionText}`;
      ptsEl.textContent = '+0 pts';
      SoundFX.wrong();
    }
  }

  // Answer distribution bar chart
  const totalVotes = Math.max(1, data.totalAnswered || 0);
  document.getElementById('reveal-accuracy-meta').textContent =
    mode === 'solo'
      ? `Correct: Option ${OPTION_LETTERS[data.correctIndex]}`
      : `${data.totalAnswered || 0} response${data.totalAnswered === 1 ? '' : 's'}`;

  const distWrap = document.getElementById('reveal-distribution');
  distWrap.innerHTML = (data.options || [])
    .map((opt, idx) => {
      const count = (data.optionCounts && data.optionCounts[idx]) || 0;
      const pct = Math.round((count / totalVotes) * 100);
      const isCorrect = idx === data.correctIndex;
      const isMine = data.playerResult && data.playerResult.selectedIndex === idx;
      return `
        <div class="dist-row">
          <div class="dist-head">
            <div class="dist-opt-left">
              <span style="font-family:var(--font-mono);color:var(--muted)">${OPTION_LETTERS[idx]}</span>
              <span>${escapeHtml(opt)}</span>
              ${isCorrect ? '<span class="dist-check">✓ Correct</span>' : ''}
              ${isMine && !isCorrect ? '<span class="dist-check" style="background:var(--red-bg);color:var(--red)">Your pick</span>' : ''}
            </div>
            <span style="font-family:var(--font-mono);font-size:0.82rem;color:var(--text-soft)">${count} (${pct}%)</span>
          </div>
          <div class="dist-track">
            <div class="dist-fill c${idx % 4} ${isCorrect ? 'correct-bar' : ''}" style="width:${Math.max(pct, count > 0 ? 4 : 0)}%"></div>
          </div>
        </div>
      `;
    })
    .join('');

  // Optional explanation
  const expEl = document.getElementById('reveal-explanation');
  if (data.explanation) {
    expEl.style.display = 'block';
    expEl.innerHTML = `<strong>Why this is right</strong>${escapeHtml(data.explanation)}`;
  } else {
    expEl.style.display = 'none';
  }

  // Leaderboard (hide in solo mode)
  const lbCard = document.getElementById('reveal-lb-card');
  if (mode === 'solo') {
    lbCard.style.display = 'none';
  } else {
    lbCard.style.display = 'flex';
    document.getElementById('reveal-leaderboard').innerHTML = renderLeaderboard(data.leaderboard || []);
  }

  // Controls
  const nextBtn = document.getElementById('next-btn');
  const reactBox = document.getElementById('reveal-player-react');
  if (mode === 'host' || mode === 'solo') {
    nextBtn.style.display = 'inline-flex';
    nextBtn.textContent = data.isLastQuestion ? 'Show Final Results →' : 'Next Question →';
    reactBox.style.display = 'none';
  } else {
    nextBtn.style.display = 'none';
    reactBox.style.display = 'flex';
  }

  showScreen('screen-reveal');
}

function renderLeaderboard(lb) {
  if (!lb.length) return '<div class="empty-state">No scores recorded yet</div>';
  return lb
    .map((p, idx) => {
      const rank = p.rank || idx + 1;
      const isMe = mode === 'player' && p.id === myPlayerId;
      const rankClass = rank === 1 ? 'r1' : rank === 2 ? 'r2' : rank === 3 ? 'r3' : '';
      let deltaHtml = '';
      if (p.rankDelta > 0) deltaHtml = `<span class="delta-pill up">▲ ${p.rankDelta}</span>`;
      else if (p.rankDelta < 0) deltaHtml = `<span class="delta-pill down">▼ ${Math.abs(p.rankDelta)}</span>`;

      return `
        <div class="lb-row ${isMe ? 'me' : ''}">
          <div class="lb-rank ${rankClass}">#${rank}</div>
          ${renderAvatarBadge(p.avatar)}
          <div class="lb-name-wrap">
            <span class="lb-name">${escapeHtml(p.name)}${isMe ? ' (You)' : ''}</span>
            ${p.streak >= 2 ? `<span class="streak-mini">🔥 ${p.streak}</span>` : ''}
            ${deltaHtml}
          </div>
          <div class="lb-score-wrap">
            <div class="lb-score">${(p.score || 0).toLocaleString()}</div>
            ${p.lastDelta > 0 ? `<div class="lb-pts-delta">+${p.lastDelta}</div>` : ''}
          </div>
        </div>
      `;
    })
    .join('');
}

// ── GAME OVER & ANALYTICS ────────────────────────────────────────
function onGameEnd(data) {
  clearInterval(timerInterval);
  lastGameEndData = data;
  SoundFX.fanfare();
  Confetti.launch(4400);

  document.getElementById('gameover-kicker').textContent =
    mode === 'solo' ? 'Solo Blitz Complete' : 'Final Standings';
  document.getElementById('gameover-title').textContent = data.quizTitle || 'Quiz Complete!';

  // Championship Podium (multiplayer)
  const podiumWrap = document.getElementById('podium-wrap');
  const lb = data.leaderboard || [];
  if (mode === 'solo' || lb.length === 0) {
    podiumWrap.style.display = 'none';
  } else {
    podiumWrap.style.display = 'flex';
    const top3 = lb.slice(0, 3);
    const visualOrder = [1, 0, 2]; // 2nd, 1st, 3rd
    podiumWrap.innerHTML = visualOrder
      .filter((i) => top3[i])
      .map((i) => {
        const p = top3[i];
        return `
          <div class="podium-place p${i + 1}">
            ${renderAvatarBadge(p.avatar, i === 0 ? 'lg' : '')}
            <div class="podium-name">${escapeHtml(p.name)}</div>
            <div class="podium-score">${p.score.toLocaleString()} pts</div>
            <div class="podium-block">
              <span style="font-size:1.3rem">#${i + 1}</span>
              <span style="font-size:0.72rem;opacity:0.85">${p.accuracy ?? 0}% acc</span>
            </div>
          </div>
        `;
      })
      .join('');
  }

  // Personal Summary (Player or Solo)
  const personalCard = document.getElementById('personal-summary-card');
  if (data.personalSummary) {
    const ps = data.personalSummary;
    personalCard.style.display = 'flex';
    document.getElementById('personal-stats-grid').innerHTML = `
      <div class="report-stat">
        <div class="val" style="color:var(--accent-hi)">${ps.score.toLocaleString()}</div>
        <div class="lbl">Total Points</div>
      </div>
      <div class="report-stat">
        <div class="val" style="color:var(--green)">${ps.accuracy}%</div>
        <div class="lbl">${ps.correctCount}/${ps.totalQuestions} Correct</div>
      </div>
      <div class="report-stat">
        <div class="val" style="color:var(--amber)">${ps.bestStreak}</div>
        <div class="lbl">Best Streak</div>
      </div>
      <div class="report-stat">
        <div class="val">${ps.rank ? `#${ps.rank}` : ps.avgResponseSec !== null ? `${ps.avgResponseSec}s` : '—'}</div>
        <div class="lbl">${ps.rank ? `Of ${ps.totalPlayers}` : 'Avg Speed'}</div>
      </div>
    `;

    document.getElementById('personal-review-list').innerHTML = (ps.history || [])
      .map((h, i) => {
        const pickedText = h.selectedIndex >= 0 ? h.options[h.selectedIndex] : 'No answer (Timed out)';
        const correctText = h.options[h.correctIndex] || '';
        return `
          <div class="review-item ${h.isCorrect ? 'ok' : 'bad'}">
            <div style="display:flex;justify-content:space-between;gap:8px;font-weight:700;font-size:0.9rem">
              <span>Q${i + 1}. ${escapeHtml(h.question)}</span>
              <span style="font-family:var(--font-mono);color:${h.isCorrect ? 'var(--green)' : 'var(--red)'}">+${h.pointsEarned}</span>
            </div>
            <div style="font-size:0.82rem;color:var(--text-soft)">
              Your answer: <strong>${escapeHtml(pickedText)}</strong>
              ${!h.isCorrect ? ` · Correct: <strong style="color:var(--green)">${escapeHtml(correctText)}</strong>` : ''}
            </div>
          </div>
        `;
      })
      .join('');
  } else {
    personalCard.style.display = 'none';
  }

  // Host Summary Card
  const hostCard = document.getElementById('host-summary-card');
  if (data.forHost && data.summary) {
    const s = data.summary;
    hostCard.style.display = 'flex';
    document.getElementById('host-stats-grid').innerHTML = `
      <div class="report-stat">
        <div class="val">${s.playerCount}</div>
        <div class="lbl">Players</div>
      </div>
      <div class="report-stat">
        <div class="val">${s.questionCount}</div>
        <div class="lbl">Questions</div>
      </div>
      <div class="report-stat">
        <div class="val" style="color:var(--green)">${s.avgAccuracy}%</div>
        <div class="lbl">Avg Accuracy</div>
      </div>
      <div class="report-stat">
        <div class="val" style="color:var(--amber)">${s.hardestQuestion ? `${s.hardestQuestion.correctRate}%` : '—'}</div>
        <div class="lbl">Hardest Q Rate</div>
      </div>
    `;
  } else {
    hostCard.style.display = 'none';
  }

  // Full Leaderboard
  const finalLbCard = document.getElementById('final-lb-card');
  if (mode === 'solo') {
    finalLbCard.style.display = 'none';
  } else {
    finalLbCard.style.display = 'flex';
    document.getElementById('final-leaderboard').innerHTML = renderLeaderboard(lb);
  }

  const playAgainBtn = document.getElementById('play-again-btn');
  playAgainBtn.textContent = mode === 'host' ? 'Host Again' : mode === 'solo' ? 'Play Solo Again' : 'Join Another Game';

  showScreen('screen-gameover');
}

function exportGameCSV() {
  if (!lastGameEndData || !lastGameEndData.leaderboard) return;
  const rows = [['Rank', 'Player', 'Score', 'Correct', 'Accuracy %', 'Best Streak']];
  lastGameEndData.leaderboard.forEach((p, idx) => {
    rows.push([
      p.rank || idx + 1,
      `"${String(p.name).replace(/"/g, '""')}"`,
      p.score,
      p.correctCount ?? '',
      p.accuracy ?? '',
      p.bestStreak ?? '',
    ]);
  });
  const csv = rows.map((r) => r.join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `quizblitz-results-${lastGameEndData.quizCode || 'session'}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
  toast('CSV results downloaded', 'success');
}

function handlePlayAgain() {
  Confetti.stop();
  if (mode === 'host' && currentQuizCode) {
    hostQuiz(currentQuizCode);
  } else if (mode === 'solo' && soloState) {
    launchSoloQuiz(soloState.quiz);
  } else {
    cleanupActiveSession();
    showScreen('screen-home');
  }
}

function returnAfterGame() {
  Confetti.stop();
  const wasHost = mode === 'host';
  cleanupActiveSession();
  if (wasHost && currentUser) {
    loadDashboard('quizzes');
  } else {
    showScreen('screen-home');
  }
}

// ── SOLO / PRACTICE MODE (NO SECOND DEVICE REQUIRED) ─────────────
async function startQuickSoloDemo() {
  SoundFX.click();
  if (!templatesCache.length) {
    await fetchTemplates();
  }
  const demo = templatesCache.find((t) => t.id === 'quick-demo') || templatesCache[0];
  if (!demo) return toast('Demo quiz unavailable right now', 'error');
  launchSoloQuiz(demo);
}

function startSoloQuizById(id) {
  const quiz = myQuizzes.find((q) => q._id === id);
  if (!quiz) return;
  SoundFX.click();
  launchSoloQuiz(quiz);
}

function launchSoloQuiz(quiz) {
  mode = 'solo';
  currentQuizTitle = quiz.title;
  myScore = 0;
  myStreak = 0;
  soloState = {
    quiz,
    index: -1,
    bestStreak: 0,
    correctCount: 0,
    startedAt: 0,
    history: [],
  };
  soloNextQuestion();
}

function soloNextQuestion() {
  if (!soloState) return;
  soloState.index += 1;
  const qs = soloState.quiz.questions;

  if (soloState.index >= qs.length) {
    const totalQ = qs.length;
    const answeredTimes = soloState.history
      .filter((h) => h.selectedIndex >= 0)
      .map((h) => h.elapsedMs);
    const avgResponseSec = answeredTimes.length
      ? Number((answeredTimes.reduce((a, b) => a + b, 0) / answeredTimes.length / 1000).toFixed(1))
      : null;

    onGameEnd({
      quizTitle: soloState.quiz.title,
      leaderboard: [],
      forHost: false,
      personalSummary: {
        name: myName || (currentUser ? currentUser.name : 'Solo Player'),
        avatar: selectedAvatar,
        rank: null,
        totalPlayers: 1,
        score: myScore,
        correctCount: soloState.correctCount,
        totalQuestions: totalQ,
        accuracy: totalQ > 0 ? Math.round((soloState.correctCount / totalQ) * 100) : 0,
        bestStreak: soloState.bestStreak,
        avgResponseSec,
        history: soloState.history,
      },
    });
    return;
  }

  const q = qs[soloState.index];
  onGetReady({
    index: soloState.index,
    total: qs.length,
    pointsMultiplier: q.pointsMultiplier || 1,
    type: q.type || (q.options.length === 2 ? 'boolean' : 'mcq'),
  });

  setTimeout(() => {
    if (mode !== 'solo' || !soloState) return;
    soloState.startedAt = Date.now();
    onQuestion({
      index: soloState.index,
      total: qs.length,
      question: q.question,
      options: q.options,
      timeLimit: q.timeLimit || 20,
      pointsMultiplier: q.pointsMultiplier || 1,
      totalPlayers: 1,
    });
  }, 1900);
}

function soloSubmitAnswer(selectedIndex) {
  clearInterval(timerInterval);
  if (!soloState) return;

  const q = soloState.quiz.questions[soloState.index];
  const timeLimit = q.timeLimit || 20;
  const elapsedMs = Math.max(0, Date.now() - soloState.startedAt);
  const remainingRatio = Math.max(0, Math.min(1, 1 - elapsedMs / 1000 / timeLimit));

  const isCorrect = selectedIndex === q.correctIndex;
  const multiplier = q.pointsMultiplier || 1;
  let pointsEarned = 0;
  let streakBonus = 0;

  if (isCorrect) {
    myStreak += 1;
    if (myStreak > soloState.bestStreak) soloState.bestStreak = myStreak;
    soloState.correctCount += 1;
    const base = Math.round((500 + 500 * remainingRatio) * multiplier);
    streakBonus = myStreak >= 2 ? Math.min((myStreak - 1) * 100, 500) : 0;
    pointsEarned = base + streakBonus;
    myScore += pointsEarned;
  } else {
    myStreak = 0;
  }

  soloState.history.push({
    questionIndex: soloState.index,
    question: q.question,
    options: q.options,
    correctIndex: q.correctIndex,
    selectedIndex,
    isCorrect,
    pointsEarned,
    elapsedMs,
  });

  const optionCounts = new Array(q.options.length).fill(0);
  if (selectedIndex >= 0 && selectedIndex < optionCounts.length) {
    optionCounts[selectedIndex] = 1;
  }

  setTimeout(() => {
    onReveal({
      forHost: false,
      questionIndex: soloState.index,
      question: q.question,
      options: q.options,
      correctIndex: q.correctIndex,
      correctOptionText: q.options[q.correctIndex] || '',
      explanation: q.explanation || '',
      optionCounts,
      totalAnswered: selectedIndex >= 0 ? 1 : 0,
      totalPlayers: 1,
      correctRate: isCorrect ? 100 : 0,
      leaderboard: [],
      isLastQuestion: soloState.index >= soloState.quiz.questions.length - 1,
      playerResult: {
        answered: selectedIndex >= 0,
        selectedIndex,
        wasCorrect: isCorrect,
        pointsEarned,
        streakBonus,
        streak: myStreak,
        totalScore: myScore,
        rank: null,
        rankDelta: 0,
        totalPlayers: 1,
      },
    });
  }, 350);
}

// ── KEYBOARD SHORTCUTS ───────────────────────────────────────────
document.addEventListener('keydown', (e) => {
  const tag = (e.target && e.target.tagName) || '';
  const active = getActiveScreenId();

  if (active === 'screen-home' && e.key === 'Enter' && (tag === 'INPUT' || tag === 'BODY')) {
    joinGame();
    return;
  }

  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

  if (active === 'screen-question' && (mode === 'player' || mode === 'solo') && !questionAnswered) {
    const map = { '1': 0, '2': 1, '3': 2, '4': 3, a: 0, b: 1, c: 2, d: 3 };
    const idx = map[e.key.toLowerCase()];
    if (idx !== undefined) {
      const buttons = document.querySelectorAll('#answers-grid .ans-btn');
      if (buttons[idx] && !buttons[idx].disabled) {
        submitAnswer(idx);
      }
    }
  } else if (active === 'screen-reveal' && (mode === 'host' || mode === 'solo')) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      advanceNextQuestion();
    }
  }
});

// Boot the app
bootstrapApp();
