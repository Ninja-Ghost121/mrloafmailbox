import {
  ACTIVITY_META,
  PREF_AFTER_DARK_KEY,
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
  toast.classList.add('opacity-100', 'translate-y-0');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.classList.add('opacity-0', '-translate-y-2');
    toast.classList.remove('opacity-100', 'translate-y-0');
  }, 2400);
}

export function spawnFloatingEmoji(emoji, anchorEl, coords = null) {
  const layer = document.getElementById('floating-layer');
  if (!layer) return;
  const span = document.createElement('span');
  span.textContent = emoji;
  span.className = 'absolute text-2xl animate-float-up select-none';
  let x = window.innerWidth / 2;
  let y = window.innerHeight / 2;
  if (coords) {
    x = coords.x;
    y = coords.y;
  } else if (anchorEl) {
    const r = anchorEl.getBoundingClientRect();
    x = r.left + r.width / 2;
    y = r.top;
  }
  span.style.left = `${x - 12 + (Math.random() * 20 - 10)}px`;
  span.style.top = `${y - 10}px`;
  layer.appendChild(span);
  setTimeout(() => span.remove(), 1320);
}

export function spawnSparks(x, y, count = 6) {
  const colors = ['#F5C469', '#F47298', '#FFE4B5', '#E11D48'];
  for (let i = 0; i < count; i++) {
    const sp = document.createElement('span');
    sp.className = 'glitter-spark';
    const angle = (Math.PI * 2 * i) / count + Math.random() * 0.6;
    const dist = 18 + Math.random() * 28;
    sp.style.left = `${x}px`;
    sp.style.top = `${y}px`;
    sp.style.background = colors[i % colors.length];
    sp.style.setProperty('--tx', `${Math.cos(angle) * dist}px`);
    sp.style.setProperty('--ty', `${Math.sin(angle) * dist}px`);
    document.body.appendChild(sp);
    setTimeout(() => sp.remove(), 680);
  }
}

export function spawnRomanticBurst(anchorEl, emojis = ['♥', '💋'], count = 8) {
  for (let i = 0; i < count; i++) {
    setTimeout(() => spawnFloatingEmoji(emojis[i % emojis.length], anchorEl), i * 45);
  }
}

export function triggerScreenFlash() {
  const layer = document.getElementById('flash-overlay');
  if (!layer) return;
  layer.classList.remove('hidden', 'crimson-flash-anim');
  void layer.offsetWidth;
  layer.classList.add('crimson-flash-anim');
  setTimeout(() => layer.classList.add('hidden'), 880);
}

export function setCurrentActivity(activity) {
  currentActivity = activity;
  const selfEl = document.getElementById('self-activity-label');
  if (selfEl) {
    const meta = ACTIVITY_META[activity] || ACTIVITY_META.online;
    selfEl.textContent = `You: ${meta.label}`;
  }
  return sendPresence(activity);
}

export function initBokeh() {
  const layer = document.getElementById('bokeh-layer');
  if (!layer) return;
  const glyphs = ['♥', '✦', '♥', '•', '✦'];
  layer.innerHTML = '';
  for (let i = 0; i < 12; i++) {
    const el = document.createElement('span');
    el.className = 'bokeh-particle select-none';
    el.textContent = glyphs[i % glyphs.length];
    el.style.left = `${(i * 8.5 + Math.random() * 5) % 98}%`;
    el.style.fontSize = `${11 + (i % 4) * 5}px`;
    el.style.color = i % 2 === 0 ? 'rgba(190, 45, 82, 0.35)' : 'rgba(218, 165, 82, 0.42)';
    el.style.setProperty('--dur', `${11 + (i % 5) * 3}s`);
    el.style.setProperty('--delay', `-${i * 1.4}s`);
    el.style.setProperty('--drift', `${(i % 2 === 0 ? 1 : -1) * (18 + (i % 3) * 10)}px`);
    el.style.setProperty('--op', '0.32');
    layer.appendChild(el);
  }
}

function initTouchRipples() {
  document.addEventListener('pointerdown', (e) => {
    if (e.target.closest('input, textarea, select, canvas')) return;
    const rip = document.createElement('span');
    rip.className = 'tap-ripple';
    rip.style.left = `${e.clientX}px`;
    rip.style.top = `${e.clientY}px`;
    document.body.appendChild(rip);
    setTimeout(() => rip.remove(), 650);
    spawnSparks(e.clientX, e.clientY, 4);
  });
}

function getAfterDarkPref() {
  try { return localStorage.getItem(PREF_AFTER_DARK_KEY) === '1'; } catch (_) { return false; }
}

function applyAfterDarkMode(enabled) {
  document.body.classList.toggle('after-dark', Boolean(enabled));
  const icon = document.getElementById('after-dark-icon');
  if (icon) icon.textContent = enabled ? 'light_mode' : 'dark_mode';
}

function formatLastSeen(ts) {
  if (!ts) return 'Offline';
  const sec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (sec < 60) return 'Last seen just now';
  const min = Math.floor(sec / 60);
  if (min < 60) return `Last seen ${min}m ago`;
  const hr = Math.floor(min / 60);
  return hr < 24 ? `Last seen ${hr}h ago` : `Last seen ${Math.floor(hr / 24)}d ago`;
}

export function updatePartnerPresenceUI(info, role, onChatTyping = null) {
  const partnerName = role === 'viviiii' ? 'Bittu' : 'Vivi';
  const dot = document.getElementById('partner-activity-dot');
  const ping = document.getElementById('partner-activity-ping');
  const icon = document.getElementById('partner-activity-icon');
  const txt = document.getElementById('partner-activity-text');

  const ts = Number(info?.updatedAt || info?.ts || 0);
  const statusKey = info?.status || info?.activity || 'offline';
  const isFresh = Boolean(info && ts && statusKey !== 'offline' && (Date.now() - ts < 45000));
  const meta = isFresh ? (ACTIVITY_META[statusKey] || ACTIVITY_META.online) : ACTIVITY_META.offline;

  if (dot && ping && icon && txt) {
    dot.className = `relative inline-flex rounded-full h-2 w-2 ${meta.dot}`;
    ping.className = meta.active && meta.ping
      ? `animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${meta.ping}`
      : 'hidden';
    icon.textContent = meta.icon;
    txt.textContent = isFresh
      ? `${partnerName} • ${meta.label}`
      : `${partnerName} • ${formatLastSeen(ts)}`;
  }

  const chatSub = document.getElementById('chat-partner-sub');
  if (chatSub) {
    chatSub.textContent = isFresh ? meta.label : formatLastSeen(ts);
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

function triggerHeartbeatFeedback() {
  soundFX.playHeartbeat();
  if (navigator.vibrate) navigator.vibrate([100, 65, 100]);
}

function showPulseTakeover(pulse) {
  const overlay = document.getElementById('pulse-overlay');
  if (!overlay) return;
  const preset = PULSE_PRESETS[pulse.type] || PULSE_PRESETS.heartbeat;
  document.getElementById('pulse-overlay-from').textContent = pulse.from === 'bittu' ? 'From Bittu' : 'From Vivi';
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
  if (hint) hint.textContent = 'Hold the heart';
  overlay.classList.remove('hidden');
  document.body.classList.add('overflow-hidden');
  triggerHeartbeatFeedback();
  spawnFloatingEmoji(preset.emoji);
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

/* Mr. Loaf */
let mrLoafReactFn = () => {};
let hasUnreadLetters = false;

export function setCatMailState(hasUnread) {
  hasUnreadLetters = Boolean(hasUnread);
  const env = document.getElementById('cat-mail-envelope');
  if (env) env.classList.toggle('hidden', !hasUnreadLetters);
}

export function mrLoafReact(event) {
  mrLoafReactFn(event);
}

export function setCatVisible(visible) {
  const layer = document.getElementById('cat-layer');
  if (layer) layer.classList.toggle('hidden', !visible);
}

function initCatMascot() {
  const actor = document.getElementById('cat-actor');
  const bubble = document.getElementById('cat-bubble');
  const zzz = document.getElementById('cat-zzz');
  const flip = document.getElementById('cat-flip');
  const anim = document.getElementById('cat-anim');
  const eyesOpen = document.getElementById('cat-eyes-open');
  const eyesHappy = document.getElementById('cat-eyes-happy');
  const eyesSleep = document.getElementById('cat-eyes-sleep');
  const legsBack = document.getElementById('cat-legs-back');
  const legsFront = document.getElementById('cat-legs-front');
  if (!actor || !bubble || !flip || !anim) return;

  const THOUGHTS = ['meow', 'mrrp?', 'pet Mr. Loaf', 'purrrrr...', 'hi Vivi ♥', '*slow blink ♥*'];
  const PETS = ['prrrrrrrrr ♥', 'mrrrow~', '*leans in*', 'purr'];

  function maxX() { return Math.max(20, window.innerWidth - 115); }
  const cat = { x: 28, targetX: 120, facing: 1, mode: 'idle', nextAt: performance.now() + 1800, bTimer: null };

  function setEyes(m) {
    eyesOpen.classList.toggle('hidden', m !== 'open');
    eyesHappy.classList.toggle('hidden', m !== 'happy');
    eyesSleep.classList.toggle('hidden', m !== 'sleep');
  }
  function say(txt, ms = 2100) {
    bubble.textContent = txt;
    bubble.classList.remove('hidden');
    clearTimeout(cat.bTimer);
    cat.bTimer = setTimeout(() => bubble.classList.add('hidden'), ms);
  }
  function reset() {
    anim.classList.remove('animate-cat-walk', 'animate-cat-zoom', 'animate-cat-hop', 'animate-cat-biscuits', 'cat-walking', 'cat-zooming', 'cat-kneading');
    anim.style.transform = '';
    zzz.classList.add('hidden');
    legsBack.classList.remove('hidden');
    legsFront.classList.remove('hidden');
    setEyes('open');
  }
  function pick() {
    reset();
    const now = performance.now(), mx = maxX(), r = Math.random();
    if (r < 0.35) {
      cat.mode = 'walk';
      cat.targetX = 12 + Math.random() * Math.max(20, mx - 12);
      cat.facing = cat.targetX >= cat.x ? 1 : -1;
      anim.classList.add('animate-cat-walk', 'cat-walking');
      if (Math.random() < 0.4) say(THOUGHTS[Math.floor(Math.random() * THOUGHTS.length)]);
    } else if (r < 0.5) {
      cat.mode = 'zoom';
      cat.targetX = cat.x < mx / 2 ? mx - 10 : 14;
      cat.facing = cat.targetX >= cat.x ? 1 : -1;
      anim.classList.add('animate-cat-zoom', 'cat-zooming');
      say('zoomies!', 1500);
    } else if (r < 0.7) {
      cat.mode = 'loaf';
      legsBack.classList.add('hidden');
      legsFront.classList.add('hidden');
      anim.style.transform = 'scaleY(0.86) scaleX(1.06) translateY(8px)';
      setEyes('happy');
      cat.nextAt = now + 4500 + Math.random() * 2500;
    } else if (r < 0.85) {
      cat.mode = 'biscuits';
      anim.classList.add('animate-cat-biscuits', 'cat-kneading');
      setEyes('happy');
      say('*making biscuits* 🐾');
      cat.nextAt = now + 3500;
    } else {
      cat.mode = 'nap';
      setEyes('sleep');
      anim.style.transform = 'scaleY(0.76) translateY(10px)';
      zzz.classList.remove('hidden');
      cat.nextAt = now + 5000;
    }
  }

  mrLoafReactFn = (ev) => {
    reset();
    setEyes('happy');
    anim.classList.add('animate-cat-hop');
    soundFX.playPurr(1.3);
    if (ev === 'letter-sent') say('delivered! ✉', 2400);
    else if (ev === 'seal-broken') say('new letter! ♥', 2400);
    else if (ev === 'coupon-claimed') say('claimed 💋', 2400);
    cat.mode = 'idle';
    cat.nextAt = performance.now() + 2400;
  };

  actor.addEventListener('click', (e) => {
    e.stopPropagation();
    reset();
    setEyes('happy');
    anim.classList.add('animate-cat-hop');
    soundFX.playPurr(1.5);
    spawnFloatingEmoji('♥', actor);
    say(hasUnreadLetters ? 'new letter 💌' : PETS[Math.floor(Math.random() * PETS.length)]);
    cat.mode = 'idle';
    cat.nextAt = performance.now() + 2400;
  });

  function tick(now) {
    const mx = maxX();
    if (cat.x > mx) cat.x = mx;
    if (cat.mode === 'walk' || cat.mode === 'zoom') {
      const spd = cat.mode === 'zoom' ? 4.1 : 1.2;
      const dx = cat.targetX - cat.x;
      if (Math.abs(dx) <= spd + 1) {
        cat.x = cat.targetX;
        reset();
        cat.mode = 'idle';
        cat.nextAt = now + 1800 + Math.random() * 1800;
      } else {
        cat.x += Math.sign(dx) * spd;
        cat.facing = dx >= 0 ? 1 : -1;
      }
    } else if (now >= cat.nextAt) {
      pick();
    }
    actor.style.transform = `translate3d(${cat.x}px, 0, 0)`;
    flip.style.transform = `scaleX(${cat.facing})`;
    requestAnimationFrame(tick);
  }

  pick();
  requestAnimationFrame(tick);
}

export function setShellActiveTab(tabId) {
  document.querySelectorAll('.shell-nav-btn').forEach(btn => {
    const active = btn.dataset.tab === tabId;
    btn.classList.toggle('bg-burgundy', active);
    btn.classList.toggle('text-cream', active);
    btn.classList.toggle('shadow-sm', active);
    btn.classList.toggle('text-mutedink', !active);
  });

  const isChat = tabId === 'chat';
  const appShell = document.getElementById('app-shell');
  const mainContainer = document.getElementById('main-container');
  if (appShell) {
    appShell.classList.toggle('h-[100dvh]', isChat);
    appShell.classList.toggle('max-h-[100dvh]', isChat);
    appShell.classList.toggle('overflow-hidden', isChat);
  }
  if (mainContainer) {
    mainContainer.classList.toggle('overflow-hidden', isChat);
  }
  setCatVisible(!isChat);

  const isBittu = currentRole === 'bittu';
  if (isChat) setCurrentActivity('chatting');
  else if (tabId === 'write') setCurrentActivity('writing');
  else if (tabId === 'sent') setCurrentActivity('checking_sent');
  else setCurrentActivity(isBittu ? 'checking_sent' : 'reading_inbox');
}

export function mountSharedShell({ role, initialTab, onTabChange }) {
  currentRole = role;
  const isBittu = role === 'bittu';
  const partnerName = isBittu ? 'Vivi' : 'Bittu';

  const navItems = isBittu
    ? [
        { id: 'chat', label: 'Chat', icon: 'forum', hasBadge: true },
        { id: 'sent', label: 'Sent', icon: 'mail' },
        { id: 'write', label: 'Write', icon: 'edit_note' },
      ]
    : [
        { id: 'letters', label: 'Mailbox', icon: 'mail' },
        { id: 'chat', label: 'Chat', icon: 'forum', hasBadge: true },
      ];

  const navHtml = navItems.map(item => {
    const active = item.id === initialTab;
    return `
      <button type="button" data-tab="${item.id}" class="shell-nav-btn flex-1 sm:flex-none min-w-0 whitespace-nowrap px-3.5 py-1 rounded-full text-[11px] sm:text-xs font-semibold transition-all flex items-center justify-center gap-1.5 ${active ? 'bg-burgundy text-cream shadow-sm' : 'text-mutedink'}">
        <span class="material-symbols-rounded text-[14px]">${item.icon}</span>
        <span>${item.label}</span>
        ${item.hasBadge ? '<span id="nav-chat-badge" class="hidden min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white text-[9px] font-bold inline-flex items-center justify-center">0</span>' : ''}
      </button>
    `;
  }).join('');

  document.body.insertAdjacentHTML('afterbegin', `
    <div id="bokeh-layer" aria-hidden="true" class="pointer-events-none fixed inset-0 overflow-hidden z-0"></div>
    <div id="flash-overlay" class="hidden pointer-events-none fixed inset-0 z-[92]" style="background: radial-gradient(circle, rgba(225,29,72,0.5) 0%, rgba(139,30,50,0.22) 65%, transparent 100%);"></div>
  `);

  const headerMount = document.getElementById('shell-header');
  if (headerMount) {
    headerMount.className = 'sticky top-0 z-30 shrink-0 w-full';
    headerMount.innerHTML = `
      <header id="app-header" class="ad-surface w-full backdrop-blur-md bg-parchment/95 border-b border-gold/25">
        <div class="w-full max-w-6xl mx-auto px-3 sm:px-6 pt-2 pb-1.5 flex items-center justify-between gap-2">
          <div class="flex items-center gap-2 min-w-0">
            <div class="w-8 h-8 rounded-full bg-gradient-to-br from-burgundy to-rosewood flex items-center justify-center text-cream shrink-0 shadow-sm ring-2 ring-blush/80">
              <span class="material-symbols-rounded icon-filled text-[16px]">favorite</span>
            </div>
            <div class="min-w-0">
              <span id="header-role-name" class="ad-heading font-display text-base sm:text-lg font-semibold text-rosewood block leading-tight truncate">${isBittu ? 'Bittu' : 'Vivi'}</span>
              <span id="header-streak-badge" class="hidden ad-muted text-[10px] font-semibold text-burgundy/85 block leading-tight truncate"></span>
            </div>
          </div>

          <div class="flex items-center gap-1.5 shrink-0">
            <button id="pulse-open-btn" type="button" title="Send Heartbeat" class="h-8 px-2.5 sm:px-3 rounded-full text-[11px] font-semibold text-cream bg-gradient-to-r from-burgundy via-rose-600 to-burgundy shadow-sm hover:brightness-110 active:scale-95 transition-all flex items-center gap-1">
              <span class="material-symbols-rounded icon-filled text-[14px] animate-heartbeat">favorite</span>
              <span class="hidden sm:inline">Heartbeat</span>
            </button>
            <button id="after-dark-btn" type="button" title="After Dark Mode" class="ad-pill w-8 h-8 rounded-full text-rosewood bg-cream hover:bg-blush/50 border border-gold/25 active:scale-95 transition-all flex items-center justify-center">
              <span id="after-dark-icon" class="material-symbols-rounded text-[16px]">dark_mode</span>
            </button>
            <button id="sound-toggle-btn" type="button" title="Toggle Sounds" class="ad-pill w-8 h-8 rounded-full text-mutedink hover:text-rosewood bg-cream hover:bg-blush/50 border border-gold/25 active:scale-95 transition-all flex items-center justify-center">
              <span id="sound-toggle-icon" class="material-symbols-rounded text-[16px]">${isSoundEnabled() ? 'volume_up' : 'volume_off'}</span>
            </button>
            <button id="lock-btn" type="button" title="Lock" class="ad-pill h-8 px-2.5 rounded-full text-[11px] font-medium text-mutedink hover:text-rosewood bg-cream hover:bg-blush/50 border border-gold/25 active:scale-95 transition-all flex items-center gap-1">
              <span class="material-symbols-rounded text-[14px]">lock</span>
              <span class="hidden sm:inline">Lock</span>
            </button>
          </div>
        </div>

        <div class="w-full max-w-6xl mx-auto px-3 sm:px-6 pb-2">
          <nav class="ad-pill w-full sm:w-auto sm:inline-flex items-center bg-cream border border-gold/25 rounded-full p-0.5 shadow-sm flex">
            ${navHtml}
          </nav>
        </div>

        <div class="border-t border-gold/15 bg-black/[0.02]">
          <div class="w-full max-w-6xl mx-auto px-3 sm:px-6 py-1 flex items-center justify-between gap-2 text-[10px]">
            <div class="inline-flex items-center gap-1.5 min-w-0 truncate font-medium">
              <span class="relative flex h-2 w-2 shrink-0">
                <span id="partner-activity-ping" class="hidden animate-ping absolute inline-flex h-full w-full rounded-full opacity-75"></span>
                <span id="partner-activity-dot" class="relative inline-flex rounded-full h-2 w-2 bg-stone-300"></span>
              </span>
              <span id="partner-activity-icon" class="material-symbols-rounded text-[12px] opacity-75 shrink-0">schedule</span>
              <span id="partner-activity-text" class="truncate ad-heading text-rosewood">${partnerName} • Offline</span>
            </div>
            <span id="self-activity-label" class="ad-muted text-[10px] text-mutedink shrink-0">You: Online</span>
          </div>
        </div>
      </header>
    `;
  }

  const appShellEl = document.getElementById('app-shell');
  appShellEl?.addEventListener('wheel', (e) => {
    const tabChat = document.getElementById('tab-chat');
    const chatMessages = document.getElementById('chat-messages');
    if (!tabChat || !chatMessages || tabChat.classList.contains('hidden')) return;
    if (e.target.closest('#chat-messages, #reader-modal, #pulse-modal')) return;
    chatMessages.scrollTop += e.deltaY;
  }, { passive: true });

  document.body.insertAdjacentHTML('beforeend', `
    <div id="pulse-modal" class="hidden fixed inset-0 z-[75] bg-[#1C070F]/75 backdrop-blur-md flex items-center justify-center p-4">
      <div id="pulse-modal-backdrop" class="fixed inset-0"></div>
      <div class="relative z-10 w-full max-w-sm rounded-3xl bg-gradient-to-b from-[#2B0C18] to-[#17060D] text-[#FCECEF] border border-rose-400/30 shadow-2xl p-5 animate-unfold">
        <button id="close-pulse-modal-btn" type="button" class="absolute top-3.5 right-3.5 w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center" aria-label="Close">
          <span class="material-symbols-rounded text-[17px]">close</span>
        </button>

        <div class="text-center mb-4">
          <div class="w-11 h-11 mx-auto rounded-full bg-gradient-to-br from-rose-500 to-burgundy shadow-lg shadow-rose-600/40 flex items-center justify-center mb-2">
            <span class="material-symbols-rounded icon-filled text-[22px] animate-heartbeat">favorite</span>
          </div>
          <h3 id="pulse-modal-heading" class="font-display text-xl font-semibold text-white">Send to ${partnerName}</h3>
        </div>

        <div class="grid grid-cols-2 gap-2 mb-3.5">
          <button type="button" data-pulse-type="heartbeat" class="pulse-preset-btn p-2.5 rounded-xl bg-rose-500/25 border border-rose-400 ring-2 ring-rose-400/50 text-left flex items-center gap-2 transition-all active:scale-95">
            <span class="text-lg">💓</span><span class="text-[11px] font-semibold text-white">Heartbeat</span>
          </button>
          <button type="button" data-pulse-type="kiss" class="pulse-preset-btn p-2.5 rounded-xl bg-white/[0.06] hover:bg-rose-500/20 border border-rose-300/20 text-left flex items-center gap-2 transition-all active:scale-95">
            <span class="text-lg">💋</span><span class="text-[11px] font-semibold text-white">Kiss</span>
          </button>
          <button type="button" data-pulse-type="pull" class="pulse-preset-btn p-2.5 rounded-xl bg-white/[0.06] hover:bg-rose-500/20 border border-rose-300/20 text-left flex items-center gap-2 transition-all active:scale-95">
            <span class="text-lg">🫂</span><span class="text-[11px] font-semibold text-white">Hug</span>
          </button>
          <button type="button" data-pulse-type="craving" class="pulse-preset-btn p-2.5 rounded-xl bg-white/[0.06] hover:bg-rose-500/20 border border-rose-300/20 text-left flex items-center gap-2 transition-all active:scale-95">
            <span class="text-lg">🥹</span><span class="text-[11px] font-semibold text-white">Miss you</span>
          </button>
          <button type="button" data-pulse-type="obsessed" class="pulse-preset-btn p-2.5 rounded-xl bg-white/[0.06] hover:bg-rose-500/20 border border-rose-300/20 text-left flex items-center gap-2 transition-all active:scale-95">
            <span class="text-lg">👀</span><span class="text-[11px] font-semibold text-white">Hey</span>
          </button>
          <button type="button" data-pulse-type="latenight" class="pulse-preset-btn p-2.5 rounded-xl bg-white/[0.06] hover:bg-rose-500/20 border border-rose-300/20 text-left flex items-center gap-2 transition-all active:scale-95">
            <span class="text-lg">🌙</span><span class="text-[11px] font-semibold text-white">Up late?</span>
          </button>
        </div>

        <div class="space-y-2">
          <input id="pulse-whisper-input" type="text" maxlength="120" placeholder="Note (optional)..." class="w-full h-9 px-3.5 rounded-xl bg-white/[0.08] border border-rose-300/25 text-xs text-white placeholder:text-rose-200/45 focus:outline-none focus:border-rose-400" />
          <button id="pulse-send-btn" type="button" class="w-full py-2.5 rounded-full bg-gradient-to-r from-rose-600 via-burgundy to-rose-600 text-white text-xs sm:text-sm font-semibold shadow-lg shadow-rose-700/40 hover:brightness-110 active:scale-[0.98] transition-all flex items-center justify-center gap-1.5 disabled:opacity-50">
            <span class="material-symbols-rounded icon-filled text-[16px]">favorite</span>
            <span id="pulse-send-label">Send Heartbeat 💓</span>
          </button>
        </div>
      </div>
    </div>

    <div id="pulse-overlay" class="hidden fixed inset-0 z-[85] pulse-screen-glow backdrop-blur-md flex flex-col items-center justify-center p-5 text-center text-white select-none">
      <button id="pulse-dismiss-btn" type="button" class="absolute top-4 right-4 w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center" aria-label="Dismiss">
        <span class="material-symbols-rounded text-[20px]">close</span>
      </button>

      <p id="pulse-overlay-from" class="text-[11px] uppercase tracking-[0.22em] text-rose-200/90 font-semibold mb-7">${partnerName}</p>

      <div class="relative flex items-center justify-center mb-7">
        <span class="pulse-ring absolute w-28 h-28 rounded-full border-2 border-rose-400/70 pointer-events-none"></span>
        <span class="pulse-ring absolute w-28 h-28 rounded-full border border-rose-300/50 pointer-events-none" style="animation-delay: 0.45s;"></span>
        <button id="pulse-feel-btn" type="button" class="relative w-28 h-28 rounded-full bg-gradient-to-br from-rose-500 via-burgundy to-rose-900 shadow-[0_0_60px_rgba(244,63,94,0.85)] flex items-center justify-center active:scale-95 transition-transform animate-heartbeat touch-none">
          <span id="pulse-overlay-emoji" class="text-4xl drop-shadow-lg">💓</span>
        </button>
      </div>

      <h2 id="pulse-overlay-title" class="font-display text-2xl sm:text-4xl font-semibold text-white mb-2 max-w-sm">Heartbeat</h2>
      <p id="pulse-overlay-whisper" class="hidden font-letter italic text-lg sm:text-2xl text-rose-100/95 max-w-sm leading-relaxed mb-4"></p>
      <p id="pulse-hold-hint" class="text-[11px] text-rose-200/80 mb-6">Hold the heart</p>

      <div class="flex items-center justify-center gap-2.5">
        <button id="pulse-tap-beat-btn" type="button" class="px-4 py-2 rounded-full bg-white/15 hover:bg-white/25 border border-rose-300/35 text-xs font-medium active:scale-95 transition-all flex items-center gap-1">
          <span class="material-symbols-rounded icon-filled text-[15px] text-rose-300">favorite</span>
          <span>Tap</span>
        </button>
        <button id="pulse-reply-btn" type="button" class="px-4 py-2 rounded-full bg-gradient-to-r from-rose-500 to-burgundy text-white text-xs font-semibold shadow-lg active:scale-95 transition-all flex items-center gap-1">
          <span>Send back 💋</span>
        </button>
      </div>
    </div>

    <div id="toast" class="pointer-events-none fixed top-14 left-1/2 -translate-x-1/2 z-[95] opacity-0 -translate-y-2 transition-all duration-300">
      <div id="toast-message" class="px-4 py-2 rounded-full bg-rosewood text-cream text-xs font-medium shadow-xl border border-gold/30 whitespace-nowrap"></div>
    </div>
    <div id="floating-layer" class="pointer-events-none fixed inset-0 z-[94] overflow-hidden"></div>

    <div id="cat-layer" class="pointer-events-none fixed inset-x-0 bottom-1.5 z-40 h-24 overflow-visible select-none ${initialTab === 'chat' ? 'hidden' : ''}">
      <div id="cat-actor" class="pointer-events-auto cursor-pointer absolute bottom-0 left-0 flex flex-col items-center" title="Pet Mr. Loaf">
        <div id="cat-bubble" class="hidden mb-0.5 px-2 py-0.5 rounded-full bg-cream/95 border border-gold/40 shadow-sm text-[10px] font-medium text-rosewood whitespace-nowrap max-w-[180px] truncate"></div>
        <div class="relative">
          <span id="cat-zzz" class="hidden absolute -top-3.5 right-1 text-[11px] font-display italic font-semibold text-rosewood animate-zzz-float pointer-events-none">zZz</span>
          <div id="cat-flip" class="transition-transform duration-150">
            <div id="cat-anim" class="w-20 h-16 transition-transform duration-300">
              <svg viewBox="0 0 110 88" class="w-full h-full drop-shadow-md overflow-visible">
                <ellipse cx="54" cy="80" rx="28" ry="5" fill="#5C2230" opacity="0.14" />
                <g style="transform-origin: 24px 55px;" class="animate-tail-wag">
                  <path d="M24 55 C 10 52, 6 36, 15 26 C 19 22, 24 25, 22 30 C 19 36, 22 44, 28 48" fill="none" stroke="#D99B58" stroke-width="7.5" stroke-linecap="round" />
                </g>
                <g id="cat-legs-back">
                  <g id="cat-leg-bl" style="transform-origin: 34px 63px;"><rect x="30" y="61" width="7.5" height="17" rx="3.75" fill="#C48342" /><ellipse cx="34.5" cy="77.5" rx="4.5" ry="2.8" fill="#FFF7EB" /></g>
                  <g id="cat-leg-br" style="transform-origin: 64px 63px;"><rect x="60" y="61" width="7.5" height="17" rx="3.75" fill="#C48342" /><ellipse cx="64.5" cy="77.5" rx="4.5" ry="2.8" fill="#FFF7EB" /></g>
                </g>
                <g id="cat-body-group">
                  <ellipse cx="50" cy="56" rx="25" ry="16" fill="#E3A864" />
                  <path d="M38 43 Q41 49 38 54 M47 41 Q50 48 47 54 M56 42 Q58 48 56 53" fill="none" stroke="#B67638" stroke-width="2.4" stroke-linecap="round" opacity="0.7" />
                  <ellipse cx="52" cy="63" rx="15" ry="7" fill="#FFF5E6" opacity="0.9" />
                </g>
                <g id="cat-legs-front">
                  <g id="cat-leg-fl" style="transform-origin: 41px 64px;"><rect x="37" y="62" width="8" height="17" rx="4" fill="#E3A864" /><ellipse cx="42" cy="78" rx="4.6" ry="2.8" fill="#FFF7EB" /></g>
                  <g id="cat-leg-fr" style="transform-origin: 69px 64px;"><rect x="65" y="62" width="8" height="17" rx="4" fill="#E3A864" /><ellipse cx="70" cy="78" rx="4.6" ry="2.8" fill="#FFF7EB" /></g>
                </g>
                <path d="M63 49 Q72 54 80 48" fill="none" stroke="#8B1E32" stroke-width="4" stroke-linecap="round" />
                <circle cx="74" cy="54" r="3.4" fill="#E0B660" stroke="#9B7228" stroke-width="0.9" />
                <g id="cat-head">
                  <polygon points="61,32 64,14 76,24" fill="#E3A864" stroke="#C48342" stroke-width="1" stroke-linejoin="round" />
                  <polygon points="64,29 66,18 73,24" fill="#F4C2C9" />
                  <polygon points="78,24 89,14 91,32" fill="#E3A864" stroke="#C48342" stroke-width="1" stroke-linejoin="round" />
                  <polygon points="80,24 87,18 88,29" fill="#F4C2C9" />
                  <ellipse cx="77" cy="36" rx="17" ry="14.5" fill="#E3A864" />
                  <path d="M73 24 L75 28 M77 23 L77 28 M81 24 L79 28" stroke="#B67638" stroke-width="1.8" stroke-linecap="round" />
                  <ellipse cx="67" cy="40" rx="3.2" ry="2" fill="#F2A4B0" opacity="0.6" />
                  <ellipse cx="89" cy="40" rx="3.2" ry="2" fill="#F2A4B0" opacity="0.6" />
                  <g id="cat-eyes-open"><circle cx="71" cy="35" r="2.7" fill="#2D1E1C" /><circle cx="71.9" cy="34.1" r="0.9" fill="#FFF" /><circle cx="84" cy="35" r="2.7" fill="#2D1E1C" /><circle cx="84.9" cy="34.1" r="0.9" fill="#FFF" /></g>
                  <g id="cat-eyes-happy" class="hidden"><path d="M68 36 Q71 32 74 36" fill="none" stroke="#2D1E1C" stroke-width="2" stroke-linecap="round" /><path d="M81 36 Q84 32 87 36" fill="none" stroke="#2D1E1C" stroke-width="2" stroke-linecap="round" /></g>
                  <g id="cat-eyes-sleep" class="hidden"><path d="M68 36 Q71 38.5 74 36" fill="none" stroke="#2D1E1C" stroke-width="1.8" stroke-linecap="round" /><path d="M81 36 Q84 38.5 87 36" fill="none" stroke="#2D1E1C" stroke-width="1.8" stroke-linecap="round" /></g>
                  <polygon points="76,39 80,39 78,41.5" fill="#D47484" />
                  <path d="M74.5 42.5 Q76.5 44.5 78 42 Q79.5 44.5 81.5 42.5" fill="none" stroke="#5C2230" stroke-width="1.4" stroke-linecap="round" />
                  <g id="cat-mail-envelope" class="hidden" transform="translate(79, 41) rotate(8)">
                    <rect x="0" y="0" width="16" height="11" rx="2" fill="#FFFDF9" stroke="#C9A25B" stroke-width="1.1" />
                    <path d="M1 1 L8 6.5 L15 1" fill="none" stroke="#C9A25B" stroke-width="1" />
                    <circle cx="8" cy="6.2" r="2.2" fill="#8B1E32" />
                  </g>
                </g>
              </svg>
            </div>
          </div>
        </div>
        <span class="-mt-1 px-2 py-0.5 rounded-full bg-cream/90 border border-gold/35 text-[9px] font-semibold text-rosewood shadow-sm">Mr. Loaf</span>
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

  initBokeh();
  initTouchRipples();
  applyAfterDarkMode(getAfterDarkPref());

  document.getElementById('after-dark-btn')?.addEventListener('click', () => {
    const next = !getAfterDarkPref();
    try { localStorage.setItem(PREF_AFTER_DARK_KEY, next ? '1' : '0'); } catch (_) {}
    applyAfterDarkMode(next);
    soundFX.playSoftClick();
    showToast(next ? 'After Dark 🌙' : 'Daylight ☀️');
  });

  document.getElementById('sound-toggle-btn')?.addEventListener('click', () => {
    const on = toggleSound();
    document.getElementById('sound-toggle-icon').textContent = on ? 'volume_up' : 'volume_off';
    showToast(on ? 'Sounds on' : 'Sounds muted');
  });

  document.getElementById('lock-btn')?.addEventListener('click', logout);

  let selectedPulseType = 'heartbeat';
  const pulseModal = document.getElementById('pulse-modal');
  const pulseOverlay = document.getElementById('pulse-overlay');
  const pulseSendBtn = document.getElementById('pulse-send-btn');
  const pulseSendLabel = document.getElementById('pulse-send-label');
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
      const preset = PULSE_PRESETS[selectedPulseType] || PULSE_PRESETS.heartbeat;
      if (pulseSendLabel) pulseSendLabel.textContent = preset.btn;
      presetBtns.forEach(b => {
        const active = b === btn;
        b.classList.toggle('bg-rose-500/25', active);
        b.classList.toggle('border-rose-400', active);
        b.classList.toggle('ring-2', active);
        b.classList.toggle('ring-rose-400/50', active);
        b.classList.toggle('bg-white/[0.06]', !active);
        b.classList.toggle('border-rose-300/20', !active);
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
      spawnFloatingEmoji(preset.emoji, document.getElementById('pulse-open-btn'));
      showToast(`Sent ${preset.emoji}`);
    } catch (_) {
      showToast('Could not send');
    } finally {
      pulseSendBtn.disabled = false;
    }
  });

  let pulseHoldTimer = null;
  let pulseHoldBeats = 0;

  function stopPulseHold() {
    clearInterval(pulseHoldTimer);
    pulseHoldTimer = null;
    if (pulseFeelBtn) pulseFeelBtn.style.transform = '';
  }

  document.getElementById('pulse-dismiss-btn')?.addEventListener('click', () => {
    stopPulseHold();
    pulseOverlay.classList.add('hidden');
    document.body.classList.remove('overflow-hidden');
  });
  document.getElementById('pulse-tap-beat-btn')?.addEventListener('click', () => {
    triggerHeartbeatFeedback();
    spawnFloatingEmoji(document.getElementById('pulse-overlay-emoji').textContent || '💓', pulseFeelBtn);
  });
  document.getElementById('pulse-reply-btn')?.addEventListener('click', () => {
    stopPulseHold();
    pulseOverlay.classList.add('hidden');
    document.body.classList.remove('overflow-hidden');
    pulseModal.classList.remove('hidden');
  });

  function startHold(e) {
    if (e.cancelable) e.preventDefault();
    stopPulseHold();
    pulseHoldBeats = 0;
    if (pulseHoldHint) pulseHoldHint.textContent = 'Keep holding...';
    triggerHeartbeatFeedback();
    pulseHoldTimer = setInterval(() => {
      pulseHoldBeats += 1;
      if (pulseFeelBtn) pulseFeelBtn.style.transform = `scale(${Math.min(1.24, 1 + pulseHoldBeats * 0.045)})`;
      triggerHeartbeatFeedback();
      spawnFloatingEmoji(pulseHoldBeats % 2 === 0 ? '💋' : '♥', pulseFeelBtn);
      if (pulseHoldBeats >= 4) {
        stopPulseHold();
        triggerScreenFlash();
        soundFX.playKissSmooch();
        if (navigator.vibrate) navigator.vibrate([120, 45, 180]);
        if (pulseHoldHint) pulseHoldHint.textContent = 'Got it 💋';
        spawnRomanticBurst(pulseFeelBtn, ['💋', '♥'], 8);
      }
    }, 450);
  }

  function endHold() {
    stopPulseHold();
    if (pulseHoldHint && pulseHoldBeats < 4) pulseHoldHint.textContent = 'Hold the heart';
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
