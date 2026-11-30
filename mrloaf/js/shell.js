import {
  ACTIVITY_LABELS,
  PREF_DAYLIGHT_KEY,
  PULSE_PRESETS,
} from './config.js';
import { isSoundEnabled, soundFX, toggleSound } from './audio.js';
import { logout } from './auth.js';
import { sendHeartbeatPulse, sendPresence } from './storage.js';

let toastTimer = null;
let lastSeenPulseId = null;
let lastNotifiedChatId = null;
let currentActivity = 'online';
let currentRole = null;

export function showToast(msg) {
  const toast = document.getElementById('toast');
  const msgEl = document.getElementById('toast-message');
  if (!toast || !msgEl) return;
  msgEl.textContent = msg;
  toast.classList.remove('opacity-0', '-translate-y-2');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.classList.add('opacity-0', '-translate-y-2');
  }, 2400);
}

export function spawnFloatingEmoji(emoji, anchorEl) {
  const layer = document.getElementById('floating-layer');
  if (!layer) return;
  const rect = anchorEl
    ? anchorEl.getBoundingClientRect()
    : { left: window.innerWidth / 2, top: window.innerHeight / 2, width: 0, height: 0 };
  const el = document.createElement('span');
  el.className = 'floating-emoji text-xl select-none';
  el.textContent = emoji;
  el.style.left = `${rect.left + rect.width / 2}px`;
  el.style.top = `${rect.top + rect.height / 2}px`;
  el.style.setProperty('--fx', `${(Math.random() - 0.5) * 80}px`);
  el.style.setProperty('--fy', `${-70 - Math.random() * 65}px`);
  el.style.setProperty('--frot', `${(Math.random() - 0.5) * 28}deg`);
  layer.appendChild(el);
  setTimeout(() => el.remove(), 1200);
}

export function spawnRomanticBurst(anchorEl, emojis = ['♥', '💋'], count = 10) {
  for (let i = 0; i < count; i++) {
    setTimeout(() => spawnFloatingEmoji(emojis[i % emojis.length], anchorEl), i * 38);
  }
}

export function triggerScreenFlash(bgColor = 'rgba(143, 22, 43, 0.25)') {
  const layer = document.getElementById('screen-flash-layer');
  if (!layer) return;
  layer.style.background = `radial-gradient(circle at center, ${bgColor} 0%, transparent 72%)`;
  layer.style.opacity = '1';
  setTimeout(() => { layer.style.opacity = '0'; }, 340);
}

export function setCurrentActivity(activity) {
  currentActivity = activity;
  return sendPresence(activity);
}

function getDaylightPref() {
  try { return localStorage.getItem(PREF_DAYLIGHT_KEY) === 'true'; } catch (_) { return false; }
}

function applyDaylightMode(enabled) {
  document.body.classList.toggle('daylight-mode', enabled);
  const icon = document.getElementById('theme-mode-icon');
  if (icon) icon.textContent = enabled ? 'dark_mode' : 'light_mode';
  refreshAmbientFX(enabled);
}

export function refreshAmbientFX(daylight = getDaylightPref()) {
  const layer = document.getElementById('ambient-fx-layer');
  if (!layer) return;
  layer.innerHTML = '';
  const count = daylight ? 5 : 9;
  for (let i = 0; i < count; i++) {
    const mote = document.createElement('span');
    const size = 3 + Math.random() * 3.5;
    mote.className = 'candle-mote';
    mote.style.width = `${size}px`;
    mote.style.height = `${size}px`;
    mote.style.left = `${Math.random() * 98}%`;
    mote.style.background = daylight
      ? 'rgba(212, 175, 122, 0.28)'
      : (i % 2 === 0 ? 'rgba(234, 180, 191, 0.36)' : 'rgba(212, 175, 122, 0.38)');
    mote.style.boxShadow = daylight ? 'none' : '0 0 8px rgba(212, 175, 122, 0.3)';
    mote.style.setProperty('--mote-dur', `${16 + Math.random() * 12}s`);
    mote.style.setProperty('--mote-dx', `${(Math.random() - 0.5) * 60}px`);
    mote.style.setProperty('--mote-op', daylight ? '0.22' : '0.4');
    mote.style.animationDelay = `${-Math.random() * 18}s`;
    layer.appendChild(mote);
  }
}

function triggerHeartbeatFeedback() {
  soundFX.playHeartbeat();
  if (navigator.vibrate) navigator.vibrate([110, 65, 130]);
}

function showPulseTakeover(pulse) {
  const overlay = document.getElementById('pulse-overlay');
  if (!overlay) return;
  const preset = PULSE_PRESETS[pulse.type] || PULSE_PRESETS.heartbeat;
  document.getElementById('pulse-overlay-from').textContent = pulse.from === 'bittu' ? 'Bittu' : 'Vivi';
  document.getElementById('pulse-overlay-emoji').textContent = preset.emoji;
  document.getElementById('pulse-overlay-title').textContent = preset.title;
  const whisperEl = document.getElementById('pulse-overlay-whisper');
  if (pulse.whisper) {
    whisperEl.textContent = pulse.whisper;
    whisperEl.classList.remove('hidden');
  } else {
    whisperEl.classList.add('hidden');
  }
  const hint = document.getElementById('pulse-hold-hint');
  if (hint) hint.textContent = 'Hold';
  overlay.classList.remove('hidden');
  triggerHeartbeatFeedback();
  spawnRomanticBurst(document.getElementById('pulse-feel-btn'), [preset.emoji, '♥'], 8);
}

export function processIncomingPulse(pulse, role) {
  if (!pulse || !pulse.pulseId || pulse.from === role) return;
  if (Date.now() - Number(pulse.sentAt || 0) > 12 * 3600 * 1000) return;
  const key = `mailbox_last_pulse_${role}`;
  try {
    if (localStorage.getItem(key) === pulse.pulseId || lastSeenPulseId === pulse.pulseId) return;
    localStorage.setItem(key, pulse.pulseId);
  } catch (_) {
    if (lastSeenPulseId === pulse.pulseId) return;
  }
  lastSeenPulseId = pulse.pulseId;
  showPulseTakeover(pulse);
}

export function updatePartnerPresenceUI(info, role, onChatTyping = null) {
  const partnerName = role === 'viviiii' ? 'Bittu' : 'Vivi';
  const dot = document.getElementById('partner-dot');
  const txt = document.getElementById('partner-activity-text');
  const ts = Number(info?.updatedAt || info?.ts || 0);
  const statusKey = info?.status || info?.activity || 'offline';
  const isFresh = Boolean(info && ts && statusKey !== 'offline' && Math.floor((Date.now() - ts) / 1000) < 45);

  if (dot && txt) {
    if (!info || !ts || statusKey === 'offline') {
      dot.className = 'w-2 h-2 rounded-full bg-gray-400/70 shrink-0';
      txt.textContent = `${partnerName} • Offline`;
    } else if (isFresh) {
      dot.className = 'w-2 h-2 rounded-full bg-emerald-400 shrink-0';
      txt.textContent = `${partnerName} • ${ACTIVITY_LABELS[statusKey] || 'Online'}`;
    } else {
      const mins = Math.max(1, Math.floor((Date.now() - ts) / 60000));
      dot.className = 'w-2 h-2 rounded-full bg-gray-400/70 shrink-0';
      txt.textContent = `${partnerName} • ${mins}m ago`;
    }
  }

  const chatDot = document.getElementById('chat-partner-dot');
  const chatStatus = document.getElementById('chat-partner-status');
  if (chatDot && chatStatus) {
    if (isFresh) {
      chatDot.className = 'absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-400 border-2 border-[#16070C]';
      chatStatus.textContent = ACTIVITY_LABELS[statusKey] || 'Online';
    } else {
      chatDot.className = 'absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-gray-400 border-2 border-[#16070C]';
      const mins = ts ? Math.max(1, Math.floor((Date.now() - ts) / 60000)) : null;
      chatStatus.textContent = mins ? `${mins}m ago` : 'Offline';
    }
  }

  if (onChatTyping) onChatTyping(isFresh && statusKey === 'chat_typing');
}

export function updateChatBadge(messages, role, activeTab) {
  const unread = (messages || []).filter(m => m.from !== role && !m.seen).length;
  const badge = document.getElementById('nav-chat-badge');
  if (badge) {
    if (unread > 0 && activeTab !== 'chat') {
      badge.textContent = unread > 9 ? '9+' : String(unread);
      badge.classList.remove('hidden');
    } else {
      badge.classList.add('hidden');
    }
  }
  const latest = messages?.[messages.length - 1];
  if (latest && latest.from !== role && !latest.seen && latest.id !== lastNotifiedChatId && activeTab !== 'chat') {
    lastNotifiedChatId = latest.id;
    soundFX.playKissSmooch();
    showToast(`New message from ${latest.from === 'bittu' ? 'Bittu' : 'Vivi'}`);
  }
}

/* Mr. Loaf */
const catState = { x: 40, dir: 1, mode: 'walk', targetX: 220, bubbleTimer: null, hasMail: false, rafId: null };

export function setCatMailState(hasUnread) {
  catState.hasMail = Boolean(hasUnread);
  const env = document.getElementById('cat-mail-envelope');
  if (env) env.classList.toggle('hidden', !catState.hasMail);
}

export function setCatVisible(visible) {
  const layer = document.getElementById('cat-layer');
  if (layer) layer.classList.toggle('hidden', !visible);
}

function initCatMascot() {
  const catActor = document.getElementById('cat-actor');
  const catFlip = document.getElementById('cat-flip');
  const catBubble = document.getElementById('cat-bubble');
  const catZzz = document.getElementById('cat-zzz');
  const catPurrTag = document.getElementById('cat-purr-tag');
  const catToy = document.getElementById('cat-toy');
  const catSpark = document.getElementById('cat-spark');
  const eyesOpen = document.getElementById('cat-eyes-open');
  const eyesWide = document.getElementById('cat-eyes-wide');
  const eyesHappy = document.getElementById('cat-eyes-happy');
  const eyesSleep = document.getElementById('cat-eyes-sleep');
  if (!catActor) return;

  const setEyes = (m) => {
    eyesOpen.classList.toggle('hidden', m !== 'open');
    eyesWide.classList.toggle('hidden', m !== 'wide');
    eyesHappy.classList.toggle('hidden', m !== 'happy');
    eyesSleep.classList.toggle('hidden', m !== 'sleep');
  };

  const showBubble = (text, ms = 2100) => {
    catBubble.textContent = text;
    catBubble.classList.remove('hidden');
    clearTimeout(catState.bubbleTimer);
    catState.bubbleTimer = setTimeout(() => catBubble.classList.add('hidden'), ms);
  };

  const setBehavior = (mode) => {
    catState.mode = mode;
    catActor.classList.remove('cat-walking', 'cat-zoomies', 'cat-purring', 'cat-grooming', 'cat-kneading', 'cat-loaf');
    catZzz.classList.add('hidden');
    catPurrTag.classList.add('hidden');
    catToy.classList.add('hidden');
    catSpark.classList.add('hidden');

    const maxW = Math.max(120, window.innerWidth - 96);
    if (mode === 'walk') {
      catState.targetX = 24 + Math.random() * (maxW - 48);
      catActor.classList.add('cat-walking');
      setEyes('open');
    } else if (mode === 'loaf') {
      catActor.classList.add('cat-loaf', 'cat-purring');
      catZzz.classList.remove('hidden');
      setEyes('sleep');
    } else if (mode === 'groom') {
      catActor.classList.add('cat-grooming');
      setEyes('happy');
    } else if (mode === 'knead') {
      catActor.classList.add('cat-kneading', 'cat-purring');
      catPurrTag.classList.remove('hidden');
      setEyes('happy');
    } else if (mode === 'spark') {
      catSpark.classList.remove('hidden');
      catSpark.style.left = `${Math.min(maxW, Math.max(20, catState.x + catState.dir * 42))}px`;
      setEyes('wide');
    } else if (mode === 'yarn') {
      catToy.classList.remove('hidden');
      catToy.style.left = `${Math.min(maxW, Math.max(20, catState.x + catState.dir * 38))}px`;
      setEyes('wide');
    }
  };

  const tick = () => {
    if (catState.mode === 'walk') {
      const dx = catState.targetX - catState.x;
      if (Math.abs(dx) > 3) {
        const nextDir = dx >= 0 ? 1 : -1;
        if (nextDir !== catState.dir) {
          catState.dir = nextDir;
          catFlip.style.transform = `scaleX(${catState.dir})`;
        }
        catState.x += catState.dir * 0.65;
        catActor.style.transform = `translate3d(${catState.x.toFixed(1)}px, 0, 0)`;
      } else {
        setBehavior('loaf');
      }
    }
    catState.rafId = requestAnimationFrame(tick);
  };

  catActor.style.transform = `translate3d(${catState.x}px, 0, 0)`;
  setBehavior('walk');
  catState.rafId = requestAnimationFrame(tick);

  const behaviors = ['walk', 'walk', 'loaf', 'loaf', 'groom', 'knead', 'spark', 'yarn'];
  setInterval(() => {
    const next = behaviors[Math.floor(Math.random() * behaviors.length)];
    setBehavior(next);
    if (catState.hasMail && Math.random() < 0.35) {
      showBubble('new letter 💌');
    }
  }, 6800);

  catActor.addEventListener('click', () => {
    soundFX.playPurr();
    setEyes('happy');
    catActor.classList.add('cat-purring');
    catPurrTag.classList.remove('hidden');
    spawnFloatingEmoji('♥', catActor);
    showBubble(catState.hasMail ? 'new letter 💌' : 'purr', 1800);
  });
}

export function setShellActiveTab(tabId) {
  document.querySelectorAll('.shell-nav-btn').forEach(btn => {
    const active = btn.dataset.tab === tabId;
    btn.classList.toggle('bg-burgundy', active);
    btn.classList.toggle('text-cream', active);
    btn.classList.toggle('shadow-sm', active);
    btn.classList.toggle('ui-muted', !active);
    btn.classList.toggle('hover:text-blush', !active);
  });
  setCatVisible(tabId !== 'chat');
  const isBittu = currentRole === 'bittu';
  if (tabId === 'chat') setCurrentActivity('chat');
  else if (tabId === 'write') setCurrentActivity('desk');
  else if (tabId === 'sent') setCurrentActivity('sent');
  else setCurrentActivity(isBittu ? 'sent' : 'inbox');
}

export function mountSharedShell({ role, initialTab, onTabChange }) {
  currentRole = role;
  const isBittu = role === 'bittu';
  const partnerName = isBittu ? 'Vivi' : 'Bittu';

  const navItems = isBittu
    ? [
        { id: 'chat', label: 'Chat', icon: 'chat_bubble', hasBadge: true },
        { id: 'sent', label: 'Sent', icon: 'mail' },
        { id: 'write', label: 'Write', icon: 'edit' },
      ]
    : [
        { id: 'letters', label: 'Letters', icon: 'mail' },
        { id: 'chat', label: 'Chat', icon: 'chat_bubble', hasBadge: true },
      ];

  const navHtml = navItems.map(item => {
    const active = item.id === initialTab;
    return `
      <button type="button" data-tab="${item.id}" class="shell-nav-btn relative flex-1 sm:flex-none justify-center px-4 py-1.5 sm:py-1 rounded-full text-xs font-medium transition-all flex items-center gap-1.5 ${active ? 'bg-burgundy text-cream shadow-sm' : 'ui-muted hover:text-blush'}">
        <span class="material-symbols-rounded text-[14px]">${item.icon}</span>
        <span>${item.label}</span>
        ${item.hasBadge ? '<span id="nav-chat-badge" class="hidden min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold inline-flex items-center justify-center">0</span>' : ''}
      </button>
    `;
  }).join('');

  document.body.insertAdjacentHTML('afterbegin', `
    <div id="ambient-fx-layer" class="pointer-events-none fixed inset-0 z-[4] overflow-hidden"></div>
    <div id="candle-vignette" class="pointer-events-none fixed inset-0 z-[5]"></div>
  `);

  const headerMount = document.getElementById('shell-header');
  if (headerMount) {
    headerMount.innerHTML = `
      <header class="sticky top-0 z-30 ui-glass backdrop-blur-xl border-b transition-colors duration-400">
        <div class="w-full max-w-6xl mx-auto px-3.5 sm:px-8 py-2.5 sm:py-3 flex flex-wrap items-center justify-between gap-y-2.5 gap-x-3">
          <div class="flex items-center gap-2.5 min-w-0">
            <div class="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-gradient-to-br from-burgundy to-rosewood text-cream flex items-center justify-center shadow-md border border-gold/35 shrink-0">
              <span class="material-symbols-rounded icon-filled text-[16px] sm:text-[18px]">favorite</span>
            </div>
            <div class="min-w-0">
              <h1 class="font-display italic text-lg sm:text-xl font-medium ui-heading truncate leading-tight">${isBittu ? 'Bittu' : 'Vivi'}</h1>
            </div>
          </div>

          <nav class="order-3 w-full sm:order-none sm:w-auto flex items-center ui-soft border rounded-full p-1">
            ${navHtml}
          </nav>

          <div class="flex items-center gap-1.5 shrink-0">
            <button id="pulse-open-btn" type="button" title="Heartbeat" class="h-8 px-3 rounded-full text-xs font-medium text-cream bg-gradient-to-r from-burgundy to-rosewood border border-gold/30 shadow-sm hover:brightness-110 active:scale-95 transition-all flex items-center justify-center gap-1.5">
              <span class="material-symbols-rounded icon-filled text-[14px] text-blush">favorite</span>
              <span class="hidden sm:inline">Heartbeat</span>
            </button>
            <button id="theme-mode-btn" type="button" title="Theme" class="w-8 h-8 rounded-full ui-muted hover:text-blush ui-soft border transition-all flex items-center justify-center">
              <span id="theme-mode-icon" class="material-symbols-rounded text-[16px]">light_mode</span>
            </button>
            <button id="sound-toggle-btn" type="button" title="Sounds" class="w-8 h-8 rounded-full ui-muted hover:text-blush ui-soft border transition-all flex items-center justify-center">
              <span id="sound-toggle-icon" class="material-symbols-rounded text-[16px]">${isSoundEnabled() ? 'volume_up' : 'volume_off'}</span>
            </button>
            <button id="lock-btn" type="button" title="Lock" class="h-8 w-8 sm:w-auto sm:px-3 rounded-full text-xs font-medium ui-muted hover:text-blush ui-soft border transition-all flex items-center justify-center gap-1">
              <span class="material-symbols-rounded text-[15px]">lock</span>
              <span class="hidden sm:inline">Lock</span>
            </button>
          </div>
        </div>

        <div class="border-t border-gold/15 px-3.5 sm:px-8 py-1.5">
          <div class="w-full max-w-6xl mx-auto flex items-center justify-between gap-2 text-[11px]">
            <div class="inline-flex items-center gap-2 ui-heading font-medium max-w-full truncate">
              <span id="partner-dot" class="w-2 h-2 rounded-full bg-gray-400/70 shrink-0"></span>
              <span id="partner-activity-text" class="truncate opacity-90">${partnerName} • Offline</span>
            </div>
          </div>
        </div>
      </header>
    `;
  }

  document.body.insertAdjacentHTML('beforeend', `
    <div id="toast" class="pointer-events-none fixed top-5 left-1/2 -translate-x-1/2 z-[95] opacity-0 -translate-y-2 transition-all duration-300">
      <div class="px-5 py-2.5 rounded-full bg-[#19080E] text-cream text-xs font-medium shadow-2xl border border-gold/35 flex items-center gap-2">
        <span class="material-symbols-rounded icon-filled text-[14px] text-blush">favorite</span>
        <span id="toast-message"></span>
      </div>
    </div>
    <div id="floating-layer" class="pointer-events-none fixed inset-0 z-[75] overflow-hidden"></div>
    <div id="screen-flash-layer" class="pointer-events-none fixed inset-0 z-[72] opacity-0 transition-opacity duration-500"></div>

    <div id="pulse-modal" class="hidden fixed inset-0 z-50 flex items-center justify-center p-4">
      <div id="pulse-modal-backdrop" class="fixed inset-0 bg-black/75 backdrop-blur-sm"></div>
      <div class="relative z-10 w-full max-w-sm rounded-3xl bg-[#16070C] text-cream border border-gold/30 shadow-2xl p-6 space-y-5 animate-unfold">
        <div class="flex items-center justify-between">
          <h3 class="font-display italic text-xl font-medium text-cream">Send to ${partnerName}</h3>
          <button id="close-pulse-modal-btn" type="button" class="w-8 h-8 rounded-full bg-white/10 hover:bg-white/15 flex items-center justify-center transition-colors">
            <span class="material-symbols-rounded text-[18px]">close</span>
          </button>
        </div>

        <div class="grid grid-cols-2 gap-2.5">
          <button type="button" data-pulse-type="heartbeat" class="pulse-preset-btn p-3 rounded-2xl border border-rose-400/60 bg-burgundy/30 text-left transition-all flex items-center gap-2.5">
            <span class="text-lg">💓</span><span class="text-xs font-medium">Heartbeat</span>
          </button>
          <button type="button" data-pulse-type="kiss" class="pulse-preset-btn p-3 rounded-2xl border border-white/15 bg-white/5 hover:bg-burgundy/25 text-left transition-all flex items-center gap-2.5">
            <span class="text-lg">💋</span><span class="text-xs font-medium">Kiss</span>
          </button>
          <button type="button" data-pulse-type="pull" class="pulse-preset-btn p-3 rounded-2xl border border-white/15 bg-white/5 hover:bg-burgundy/25 text-left transition-all flex items-center gap-2.5">
            <span class="text-lg">🫂</span><span class="text-xs font-medium">Hug</span>
          </button>
          <button type="button" data-pulse-type="craving" class="pulse-preset-btn p-3 rounded-2xl border border-white/15 bg-white/5 hover:bg-burgundy/25 text-left transition-all flex items-center gap-2.5">
            <span class="text-lg">🥹</span><span class="text-xs font-medium">Miss you</span>
          </button>
          <button type="button" data-pulse-type="think" class="pulse-preset-btn p-3 rounded-2xl border border-white/15 bg-white/5 hover:bg-burgundy/25 text-left transition-all flex items-center gap-2.5">
            <span class="text-lg">🌙</span><span class="text-xs font-medium">Up late?</span>
          </button>
          <button type="button" data-pulse-type="awake" class="pulse-preset-btn p-3 rounded-2xl border border-white/15 bg-white/5 hover:bg-burgundy/25 text-left transition-all flex items-center gap-2.5">
            <span class="text-lg">♥</span><span class="text-xs font-medium">Love you</span>
          </button>
        </div>

        <input id="pulse-whisper-input" type="text" maxlength="110" placeholder="Note (optional)" class="w-full px-4 py-2.5 rounded-2xl bg-white/10 text-white placeholder:text-white/45 border border-gold/25 text-xs focus:outline-none focus:border-gold/60" />

        <button id="pulse-send-btn" type="button" class="w-full py-3 rounded-full bg-gradient-to-r from-burgundy to-rosewood text-cream text-sm font-medium border border-gold/30 shadow-lg hover:brightness-110 active:scale-[0.98] transition-all flex items-center justify-center gap-2 disabled:opacity-50">
          <span class="material-symbols-rounded icon-filled text-[17px] text-blush">favorite</span>
          <span>Send</span>
        </button>
      </div>
    </div>

    <div id="pulse-overlay" class="hidden fixed inset-0 z-[85] pulse-screen-glow backdrop-blur-md flex flex-col items-center justify-center p-6 text-center text-cream select-none">
      <button id="pulse-dismiss-btn" type="button" class="absolute top-6 right-6 w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 text-cream flex items-center justify-center transition-colors">
        <span class="material-symbols-rounded text-[22px]">close</span>
      </button>
      <p id="pulse-overlay-from" class="text-xs uppercase tracking-[0.26em] text-blush/85 font-medium mb-6">${partnerName}</p>
      <div class="relative flex items-center justify-center mb-7">
        <span class="pulse-ring absolute w-36 h-36 rounded-full border border-rose-300/50 pointer-events-none"></span>
        <span class="pulse-ring absolute w-36 h-36 rounded-full border border-gold/35 pointer-events-none" style="animation-delay: 0.6s;"></span>
        <button id="pulse-feel-btn" type="button" class="relative w-32 h-32 rounded-full bg-gradient-to-br from-burgundy via-rosewood to-[#3A0B16] border border-gold/35 shadow-[0_0_60px_rgba(143,22,43,0.65)] flex items-center justify-center active:scale-95 transition-transform touch-none">
          <span id="pulse-overlay-emoji" class="text-5xl animate-heartbeat">💓</span>
        </button>
      </div>
      <h2 id="pulse-overlay-title" class="font-display italic text-3xl sm:text-4xl font-medium text-white mb-2">Heartbeat</h2>
      <p id="pulse-overlay-whisper" class="hidden font-letter italic text-xl sm:text-2xl text-blush max-w-md mb-4"></p>
      <p id="pulse-hold-hint" class="text-[11px] uppercase tracking-[0.18em] text-rose-200/70 mb-7">Hold</p>
      <div class="flex items-center gap-3">
        <button id="pulse-tap-beat-btn" type="button" class="px-5 py-2.5 rounded-full bg-white/15 hover:bg-white/25 border border-white/20 text-xs font-medium transition-all">Tap</button>
        <button id="pulse-reply-btn" type="button" class="px-5 py-2.5 rounded-full bg-gradient-to-r from-burgundy to-rosewood border border-gold/30 text-xs font-medium shadow-lg hover:brightness-110 active:scale-95 transition-all">Send back</button>
      </div>
    </div>

    <div id="cat-layer" class="pointer-events-none fixed inset-x-0 bottom-0 h-28 z-40 overflow-hidden ${initialTab === 'chat' ? 'hidden' : ''}">
      <div id="cat-toy" class="hidden absolute bottom-2 left-0 w-4 h-4 rounded-full bg-gradient-to-br from-burgundy to-rosewood shadow-sm border border-gold/40"></div>
      <div id="cat-spark" class="hidden absolute bottom-16 left-0 text-xs text-gold cat-spark-anim select-none">✦</div>
      <div id="cat-actor" class="pointer-events-auto absolute bottom-1 left-0 flex flex-col items-center cursor-pointer select-none">
        <div id="cat-bubble" class="hidden mb-1 px-2.5 py-0.5 rounded-full bg-[#16070C]/95 border border-gold/35 text-[10px] font-medium text-cream shadow-md whitespace-nowrap"></div>
        <span id="cat-zzz" class="hidden absolute -top-2 right-1 text-[10px] font-semibold text-gold/80 animate-zzz-float">zZz</span>
        <span id="cat-purr-tag" class="hidden absolute -top-3 left-1 text-[9px] italic text-blush/80">purr</span>
        <div id="cat-flip" class="transition-transform duration-150">
          <div id="cat-anim" class="relative w-16 h-12">
            <svg viewBox="0 0 80 60" class="w-full h-full overflow-visible drop-shadow-[0_4px_8px_rgba(0,0,0,0.45)]">
              <path d="M16 36 C 5 30, 5 16, 14 14" fill="none" stroke="#C89B74" stroke-width="5" stroke-linecap="round" class="origin-[16px_36px] animate-tail-wag" />
              <g id="cat-legs-back">
                <rect id="cat-leg-bl" x="22" y="42" width="6" height="12" rx="3" fill="#B5855E" class="origin-[25px_42px]" />
                <rect id="cat-leg-fl" x="45" y="42" width="6" height="12" rx="3" fill="#B5855E" class="origin-[48px_42px]" />
              </g>
              <g class="cat-breathing origin-[36px_36px]">
                <ellipse cx="36" cy="36" rx="21" ry="13" fill="#D9AE88" />
                <ellipse cx="36" cy="40" rx="14" ry="7" fill="#F5E6D8" opacity="0.82" />
                <path d="M27 25 Q29 29 27 32 M33 24 Q35 28 33 32 M39 25 Q41 29 39 32" stroke="#B5855E" stroke-width="2" stroke-linecap="round" fill="none" />
                <path d="M47 28 Q52 34 56 36" stroke="#8F162B" stroke-width="2.6" stroke-linecap="round" fill="none" />
                <circle cx="54" cy="37" r="1.8" fill="#D4AF7A" />
              </g>
              <g id="cat-legs-front">
                <rect id="cat-leg-br" x="27" y="43" width="6" height="12" rx="3" fill="#D9AE88" class="origin-[30px_43px]" />
                <rect id="cat-leg-fr" x="50" y="43" width="6" height="12" rx="3" fill="#D9AE88" class="origin-[53px_43px]" />
              </g>
              <g id="cat-head" class="origin-[56px_28px] transition-transform duration-300">
                <polygon points="46,18 49,6 56,14" fill="#D9AE88" class="origin-[50px_16px] cat-ear-twitch" />
                <polygon points="48,16 50,9 54,14" fill="#E8B2BA" />
                <polygon points="58,14 65,6 68,18" fill="#D9AE88" />
                <polygon points="60,14 64,9 66,16" fill="#E8B2BA" />
                <circle cx="57" cy="24" r="11.5" fill="#D9AE88" />
                <ellipse cx="57" cy="27.5" rx="7" ry="5" fill="#F5E6D8" opacity="0.82" />
                <g id="cat-eyes-open">
                  <circle cx="53.5" cy="23" r="1.7" fill="#3B1A12" />
                  <circle cx="61.5" cy="23" r="1.7" fill="#3B1A12" />
                  <circle cx="54" cy="22.4" r="0.55" fill="#F5D799" />
                  <circle cx="62" cy="22.4" r="0.55" fill="#F5D799" />
                </g>
                <g id="cat-eyes-wide" class="hidden">
                  <circle cx="53.5" cy="23" r="2.4" fill="#3B1A12" />
                  <circle cx="61.5" cy="23" r="2.4" fill="#3B1A12" />
                  <circle cx="54.2" cy="22.1" r="0.8" fill="#F5D799" />
                  <circle cx="62.2" cy="22.1" r="0.8" fill="#F5D799" />
                </g>
                <g id="cat-eyes-happy" class="hidden" stroke="#3B1A12" stroke-width="1.6" fill="none" stroke-linecap="round">
                  <path d="M51.5 23.5 Q53.5 21 55.5 23.5" />
                  <path d="M59.5 23.5 Q61.5 21 63.5 23.5" />
                </g>
                <g id="cat-eyes-sleep" class="hidden" stroke="#3B1A12" stroke-width="1.5" fill="none" stroke-linecap="round">
                  <path d="M51.5 23.5 Q53.5 25 55.5 23.5" />
                  <path d="M59.5 23.5 Q61.5 25 63.5 23.5" />
                </g>
                <polygon points="56.5,25.5 58.5,25.5 57.5,27" fill="#C96A7E" />
                <path d="M55 28.2 Q57.5 29.8 57.5 27 Q57.5 29.8 60 28.2" stroke="#5C2230" stroke-width="1.1" fill="none" stroke-linecap="round" />
                <g id="cat-mail-envelope" class="hidden" transform="translate(61, 25) rotate(8)">
                  <rect x="0" y="0" width="14" height="10" rx="2" fill="#FAF4EE" stroke="#D4AF7A" stroke-width="1" />
                  <path d="M1 1 L7 6 L13 1" fill="none" stroke="#D4AF7A" stroke-width="0.9" />
                  <circle cx="7" cy="5.5" r="1.8" fill="#8F162B" />
                </g>
              </g>
            </svg>
          </div>
        </div>
        <span class="-mt-1.5 px-2 py-0.5 rounded-full bg-[#16070C]/90 border border-gold/30 text-[9px] font-medium tracking-wide text-cream/90 shadow-sm">Mr. Loaf</span>
      </div>
    </div>
  `);

  document.querySelectorAll('.shell-nav-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const tabId = btn.dataset.tab;
      soundFX.playSoftClick();
      if (onTabChange) onTabChange(tabId);
    });
  });

  applyDaylightMode(getDaylightPref());

  document.getElementById('theme-mode-btn')?.addEventListener('click', () => {
    const next = !getDaylightPref();
    try { localStorage.setItem(PREF_DAYLIGHT_KEY, String(next)); } catch (_) {}
    applyDaylightMode(next);
    soundFX.playSoftClick();
    showToast(next ? 'Light' : 'Dark');
  });

  document.getElementById('sound-toggle-btn')?.addEventListener('click', () => {
    const on = toggleSound();
    document.getElementById('sound-toggle-icon').textContent = on ? 'volume_up' : 'volume_off';
    showToast(on ? 'Sound on' : 'Muted');
  });

  document.getElementById('lock-btn')?.addEventListener('click', logout);

  let selectedPulseType = 'heartbeat';
  const pulseModal = document.getElementById('pulse-modal');
  const pulseOverlay = document.getElementById('pulse-overlay');
  const pulseSendBtn = document.getElementById('pulse-send-btn');
  const pulseWhisperInput = document.getElementById('pulse-whisper-input');
  const pulseFeelBtn = document.getElementById('pulse-feel-btn');
  const pulseHoldHint = document.getElementById('pulse-hold-hint');

  document.getElementById('pulse-open-btn')?.addEventListener('click', () => {
    soundFX.playSoftClick();
    pulseModal.classList.remove('hidden');
  });
  document.getElementById('close-pulse-modal-btn')?.addEventListener('click', () => pulseModal.classList.add('hidden'));
  document.getElementById('pulse-modal-backdrop')?.addEventListener('click', () => pulseModal.classList.add('hidden'));

  const presetBtns = document.querySelectorAll('.pulse-preset-btn');
  presetBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      selectedPulseType = btn.dataset.pulseType;
      soundFX.playSoftClick();
      presetBtns.forEach(b => {
        const active = b === btn;
        b.classList.toggle('border-rose-400/60', active);
        b.classList.toggle('bg-burgundy/30', active);
        b.classList.toggle('border-white/15', !active);
        b.classList.toggle('bg-white/5', !active);
      });
    });
  });

  pulseSendBtn?.addEventListener('click', async () => {
    pulseSendBtn.disabled = true;
    triggerHeartbeatFeedback();
    try {
      await sendHeartbeatPulse(selectedPulseType, pulseWhisperInput.value.trim());
      const preset = PULSE_PRESETS[selectedPulseType] || PULSE_PRESETS.heartbeat;
      pulseWhisperInput.value = '';
      pulseModal.classList.add('hidden');
      spawnRomanticBurst(document.getElementById('pulse-open-btn'), [preset.emoji, '♥'], 8);
      showToast(`Sent ${preset.title.toLowerCase()}`);
    } catch (_) {
      showToast('Could not send');
    } finally {
      pulseSendBtn.disabled = false;
    }
  });

  let pulseHoldTimer = null;
  let pulseHoldBeats = 0;

  document.getElementById('pulse-dismiss-btn')?.addEventListener('click', () => {
    clearInterval(pulseHoldTimer);
    pulseOverlay.classList.add('hidden');
  });
  document.getElementById('pulse-tap-beat-btn')?.addEventListener('click', () => {
    triggerHeartbeatFeedback();
    spawnFloatingEmoji(document.getElementById('pulse-overlay-emoji').textContent || '💓', pulseFeelBtn);
  });
  document.getElementById('pulse-reply-btn')?.addEventListener('click', () => {
    pulseOverlay.classList.add('hidden');
    pulseModal.classList.remove('hidden');
  });

  function spawnCloserRippleRing() {
    const parent = pulseFeelBtn?.parentElement;
    if (!parent) return;
    const ring = document.createElement('span');
    ring.className = 'closer-ripple absolute w-32 h-32 rounded-full border border-rose-300/70 pointer-events-none';
    parent.appendChild(ring);
    setTimeout(() => ring.remove(), 980);
  }

  function startHold(e) {
    if (e.cancelable) e.preventDefault();
    clearInterval(pulseHoldTimer);
    pulseHoldBeats = 0;
    if (pulseHoldHint) pulseHoldHint.textContent = 'Keep holding...';
    triggerHeartbeatFeedback();
    spawnCloserRippleRing();
    pulseHoldTimer = setInterval(() => {
      pulseHoldBeats += 1;
      triggerHeartbeatFeedback();
      spawnCloserRippleRing();
      spawnRomanticBurst(pulseFeelBtn, ['💓', '💋'], 6);
      if (pulseHoldBeats >= 3) {
        clearInterval(pulseHoldTimer);
        soundFX.playKissSmooch();
        triggerScreenFlash('rgba(143, 22, 43, 0.42)');
        if (navigator.vibrate) navigator.vibrate([120, 45, 180]);
        if (pulseHoldHint) pulseHoldHint.textContent = 'Got it';
        spawnRomanticBurst(pulseFeelBtn, ['💋', '♥'], 12);
      }
    }, 560);
  }

  function endHold() {
    clearInterval(pulseHoldTimer);
    if (pulseHoldHint && pulseHoldBeats < 3) pulseHoldHint.textContent = 'Hold';
  }

  pulseFeelBtn?.addEventListener('mousedown', startHold);
  pulseFeelBtn?.addEventListener('touchstart', startHold, { passive: false });
  ['mouseup', 'mouseleave', 'touchend', 'touchcancel'].forEach(evt => {
    pulseFeelBtn?.addEventListener(evt, endHold);
  });

  initCatMascot();
  setShellActiveTab(initialTab);
  setInterval(() => sendPresence(currentActivity), 12000);
}
