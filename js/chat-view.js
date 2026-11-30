import {
  CHAT_REACTIONS,
  CHAT_WALLS,
  PREF_CHAT_WALL_KEY,
  compressPhotoFile,
  escapeHtml,
} from './config.js';
import { soundFX } from './audio.js';
import { syncChat } from './storage.js';
import {
  setCurrentActivity,
  showToast,
  spawnFloatingEmoji,
  spawnRomanticBurst,
  triggerScreenFlash,
  updatePartnerPresenceUI,
} from './shell.js';

export function initChatView({ userRole, isVisible }) {
  let savedWallIdx = 0;
  try {
    const idx = Number(localStorage.getItem(PREF_CHAT_WALL_KEY));
    if (idx >= 0 && idx < CHAT_WALLS.length) savedWallIdx = idx;
  } catch (_) {}

  const state = {
    messages: [],
    deletedIds: new Set(),
    replyTo: null,
    blurMode: false,
    draftPhoto: null,
    wallIdx: savedWallIdx,
    isSending: false,
    lastNotifiedId: null,
    revealedIds: new Set(),
    openActionId: null,
    lastRenderSig: '',
  };
  let typingTimer = null;

  const els = {
    tabChat: document.getElementById('chat-frame') || document.getElementById('tab-chat'),
    chatTopbar: document.getElementById('chat-topbar'),
    chatPartnerName: document.getElementById('chat-partner-name'),
    chatWallBtn: document.getElementById('chat-wall-btn'),
    chatWallLabel: document.getElementById('chat-wall-label'),
    chatKissShowerBtn: document.getElementById('chat-kiss-shower-btn'),
    chatMessages: document.getElementById('chat-messages'),
    chatTypingBar: document.getElementById('chat-typing-bar'),
    chatTypingLabel: document.getElementById('chat-typing-label'),
    chatComposerDock: document.getElementById('chat-composer-dock'),
    chatReplyBar: document.getElementById('chat-reply-bar'),
    chatReplyAuthor: document.getElementById('chat-reply-author'),
    chatReplySnippet: document.getElementById('chat-reply-snippet'),
    chatReplyCancel: document.getElementById('chat-reply-cancel'),
    chatPhotoBar: document.getElementById('chat-photo-bar'),
    chatPhotoPreview: document.getElementById('chat-photo-preview'),
    chatPhotoCancel: document.getElementById('chat-photo-cancel'),
    chatPhotoInput: document.getElementById('chat-photo-input'),
    chatBlurToggle: document.getElementById('chat-blur-toggle'),
    chatForm: document.getElementById('chat-form'),
    chatInput: document.getElementById('chat-input'),
    chatSendBtn: document.getElementById('chat-send-btn'),
  };

  els.chatPartnerName.textContent = userRole === 'viviiii' ? 'Bittu' : 'Vivi';

  function applyChatWallpaper() {
    const wall = CHAT_WALLS[state.wallIdx] || CHAT_WALLS[0];
    els.tabChat.classList.remove('chat-wall-blush', 'chat-wall-velvet', 'chat-wall-midnight');
    els.tabChat.classList.add(wall.cls);
    els.chatWallLabel.textContent = wall.label;

    if (wall.dark) {
      els.chatTopbar.className = 'shrink-0 px-3 sm:px-5 py-2 border-b border-rose-300/20 bg-[#1B0912]/88 text-rose-50 backdrop-blur-md flex items-center justify-between gap-2';
      els.chatComposerDock.className = 'shrink-0 border-t border-rose-300/20 bg-[#1B0912]/92 text-rose-50 backdrop-blur-md px-2.5 sm:px-4 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] space-y-1.5';
      els.chatTypingBar.classList.add('text-rose-200');
      els.chatTypingBar.classList.remove('text-rosewood');
    } else {
      els.chatTopbar.className = 'shrink-0 px-3 sm:px-5 py-2 border-b border-gold/20 bg-white/80 text-rosewood backdrop-blur-md flex items-center justify-between gap-2';
      els.chatComposerDock.className = 'shrink-0 border-t border-gold/20 bg-white/92 text-ink backdrop-blur-md px-2.5 sm:px-4 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] space-y-1.5';
      els.chatTypingBar.classList.add('text-rosewood');
      els.chatTypingBar.classList.remove('text-rose-200');
    }
  }

  function formatChatTime(ts) {
    return new Date(Number(ts) || Date.now()).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  }

  function formatChatDayLabel(ts) {
    const d = new Date(Number(ts) || Date.now());
    const today = new Date();
    const yest = new Date();
    yest.setDate(today.getDate() - 1);
    if (d.toDateString() === today.toDateString()) return 'Today';
    if (d.toDateString() === yest.toDateString()) return 'Yesterday';
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }

  function renderMessages(forceScrollBottom = false) {
    const container = els.chatMessages;
    if (!container) return;

    const sig = `${state.wallIdx}|${state.openActionId}|${[...state.revealedIds].join('.')}|` +
      state.messages.map(m => `${m.id}:${m.seen}:${JSON.stringify(m.reactions || {})}`).join(',');
    if (!forceScrollBottom && sig === state.lastRenderSig) return;

    const nearBottom = forceScrollBottom || (container.scrollHeight - container.scrollTop - container.clientHeight < 95);
    state.lastRenderSig = sig;
    container.innerHTML = '';

    const wall = CHAT_WALLS[state.wallIdx] || CHAT_WALLS[0];

    if (!state.messages.length) {
      container.innerHTML = `
        <div class="h-full flex flex-col items-center justify-center text-center px-6 py-12 ${wall.dark ? 'text-rose-100/75' : 'text-rosewood/75'}">
          <div class="text-4xl mb-2 animate-heartbeat">💋</div>
          <p class="font-display text-lg font-semibold mb-1">Chat</p>
          <p class="text-xs opacity-75">No messages yet</p>
        </div>
      `;
      return;
    }

    let lastDay = '';
    let lastTapId = null;
    let lastTapTime = 0;

    state.messages.forEach(msg => {
      const dayLabel = formatChatDayLabel(msg.ts);
      if (dayLabel !== lastDay) {
        lastDay = dayLabel;
        const sep = document.createElement('div');
        sep.className = 'flex justify-center py-1';
        sep.innerHTML = `<span class="px-2.5 py-0.5 rounded-full text-[10px] font-medium uppercase tracking-wider ${wall.dark ? 'bg-white/10 text-rose-100/80' : 'bg-black/[0.06] text-mutedink'}">${escapeHtml(dayLabel)}</span>`;
        container.appendChild(sep);
      }

      const isMe = msg.from === userRole;
      const isRevealed = state.revealedIds.has(msg.id);
      const isBlurred = Boolean(msg.isBlur) && !isRevealed;
      const actionsOpen = state.openActionId === msg.id;

      const row = document.createElement('div');
      row.className = `flex flex-col ${isMe ? 'items-end' : 'items-start'} animate-msg-pop`;

      const bubbleBg = isMe
        ? 'bg-gradient-to-br from-burgundy via-[#9E1F3A] to-rosewood text-white rounded-2xl rounded-br-sm shadow-md'
        : (wall.dark
            ? 'bg-[#2C101E] text-rose-50 border border-rose-300/20 rounded-2xl rounded-bl-sm shadow-sm'
            : 'bg-white text-ink border border-gold/25 rounded-2xl rounded-bl-sm shadow-sm');

      const bubble = document.createElement('div');
      bubble.className = `relative max-w-[82%] sm:max-w-[65%] px-3 py-2 cursor-pointer select-none ${bubbleBg}`;

      let html = '';
      if (msg.replyTo) {
        html += `
          <div class="mb-1.5 px-2 py-1 rounded-lg text-[10px] border-l-2 ${isMe ? 'bg-black/20 border-rose-200 text-rose-100' : 'bg-burgundy/10 border-burgundy opacity-85'}">
            <p class="font-semibold">${escapeHtml(msg.replyTo.author)}</p>
            <p class="truncate">${escapeHtml(msg.replyTo.text || '')}</p>
          </div>
        `;
      }
      if (msg.photo) {
        html += `
          <div class="relative mb-1.5 rounded-xl overflow-hidden">
            <img src="${msg.photo}" alt="Photo" class="max-h-56 w-auto rounded-xl object-cover ${isBlurred ? 'blur-xl scale-105' : ''} transition-all duration-300" />
            ${isBlurred ? '<div class="absolute inset-0 flex items-center justify-center bg-black/35 text-white text-[11px] font-semibold">🔥 Tap to show</div>' : ''}
          </div>
        `;
      }
      if (msg.text) {
        html += `<p class="text-xs sm:text-sm leading-5 whitespace-pre-wrap break-words ${isBlurred ? 'blur-md' : ''} transition-all duration-300">${escapeHtml(msg.text)}</p>`;
        if (isBlurred && !msg.photo) {
          html += `<span class="block text-[9px] uppercase tracking-wider mt-0.5 opacity-85">🔥 Tap to show</span>`;
        }
      }

      const receipt = isMe
        ? `<span class="ml-1 font-bold ${msg.seen ? 'text-rose-200' : 'opacity-55'}">${msg.seen ? '♥♥' : '♥'}</span>`
        : '';
      html += `<div class="mt-1 text-[9px] opacity-70 flex items-center justify-end gap-0.5"><span>${formatChatTime(msg.ts)}</span>${receipt}</div>`;

      bubble.innerHTML = html;

      bubble.addEventListener('click', (e) => {
        e.stopPropagation();
        const now = Date.now();
        if (msg.isBlur && !state.revealedIds.has(msg.id)) {
          state.revealedIds.add(msg.id);
          soundFX.playSparkle();
          state.lastRenderSig = '';
          renderMessages();
          return;
        }
        if (lastTapId === msg.id && now - lastTapTime < 300) {
          lastTapId = null;
          toggleReaction(msg.id, '💋', bubble);
          return;
        }
        lastTapId = msg.id;
        lastTapTime = now;
        state.openActionId = state.openActionId === msg.id ? null : msg.id;
        state.lastRenderSig = '';
        renderMessages();
      });

      row.appendChild(bubble);

      const rxEntries = Object.entries(msg.reactions || {}).filter(([, ct]) => ct > 0);
      if (rxEntries.length) {
        const rWrap = document.createElement('div');
        rWrap.className = `flex items-center gap-1 -mt-1.5 z-10 ${isMe ? 'mr-2' : 'ml-2'}`;
        rxEntries.forEach(([em, ct]) => {
          const pill = document.createElement('span');
          pill.className = 'px-1.5 py-0.5 rounded-full bg-cream text-rosewood border border-gold/30 shadow-sm text-[10px] font-semibold';
          pill.textContent = ct > 1 ? `${em} ${ct}` : em;
          rWrap.appendChild(pill);
        });
        row.appendChild(rWrap);
      }

      if (actionsOpen) {
        const bar = document.createElement('div');
        bar.className = 'mt-1.5 flex items-center gap-1 px-2 py-1 rounded-full bg-cream/95 text-rosewood border border-gold/35 shadow-lg text-xs z-20';
        CHAT_REACTIONS.forEach(em => {
          const rb = document.createElement('button');
          rb.type = 'button';
          rb.textContent = em;
          rb.className = 'w-6 h-6 rounded-full hover:bg-blush flex items-center justify-center active:scale-90';
          rb.addEventListener('click', (ev) => { ev.stopPropagation(); toggleReaction(msg.id, em, rb); });
          bar.appendChild(rb);
        });
        const repBtn = document.createElement('button');
        repBtn.type = 'button';
        repBtn.className = 'px-2 py-0.5 rounded-full bg-parchment hover:bg-blush text-[10px] font-semibold';
        repBtn.textContent = 'Reply';
        repBtn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          state.openActionId = null;
          setReplyTarget(msg);
          state.lastRenderSig = '';
          renderMessages();
        });
        bar.appendChild(repBtn);

        if (msg.isBlur && isRevealed) {
          const hideBtn = document.createElement('button');
          hideBtn.type = 'button';
          hideBtn.className = 'px-2 py-0.5 rounded-full bg-parchment hover:bg-blush text-[10px] font-semibold';
          hideBtn.textContent = 'Blur';
          hideBtn.addEventListener('click', (ev) => {
            ev.stopPropagation();
            state.revealedIds.delete(msg.id);
            state.openActionId = null;
            state.lastRenderSig = '';
            renderMessages();
          });
          bar.appendChild(hideBtn);
        }

        if (isMe) {
          const delBtn = document.createElement('button');
          delBtn.type = 'button';
          delBtn.className = 'px-2 py-0.5 rounded-full bg-burgundy/15 text-burgundy text-[10px] font-semibold';
          delBtn.textContent = 'Unsend';
          delBtn.addEventListener('click', async (ev) => {
            ev.stopPropagation();
            state.openActionId = null;
            state.deletedIds.add(msg.id);
            state.messages = state.messages.filter(m => m.id !== msg.id);
            state.lastRenderSig = '';
            renderMessages();
            try {
              await syncChat({ messages: state.messages, deleteIds: [msg.id] });
              showToast('Unsent');
            } catch (_) {}
          });
          bar.appendChild(delBtn);
        }
        row.appendChild(bar);
      }

      container.appendChild(row);
    });

    if (nearBottom) {
      requestAnimationFrame(() => { container.scrollTop = container.scrollHeight; });
    }
  }

  function setReplyTarget(msg) {
    const author = msg.from === 'bittu' ? 'Bittu' : 'Vivi';
    const snippet = msg.isBlur ? 'Hidden message' : (msg.text || 'Photo');
    state.replyTo = { id: msg.id, author, text: snippet };
    els.chatReplyAuthor.textContent = `Replying to ${author}`;
    els.chatReplySnippet.textContent = snippet;
    els.chatReplyBar.classList.remove('hidden');
    els.chatInput.focus();
  }

  function clearReplyTarget() {
    state.replyTo = null;
    els.chatReplyBar.classList.add('hidden');
  }

  async function toggleReaction(msgId, emoji, anchorEl) {
    const target = state.messages.find(m => m.id === msgId);
    if (!target) return;
    target.reactions = { ...(target.reactions || {}), [emoji]: Number(target.reactions?.[emoji] || 0) + 1 };
    state.openActionId = null;
    soundFX.playKissSmooch();
    spawnFloatingEmoji(emoji, anchorEl);
    state.lastRenderSig = '';
    renderMessages();
    try { await syncChat({ messages: [target] }); } catch (_) {}
  }

  async function sendMessage(overrideText = null, isKissShower = false) {
    if (state.isSending) return;
    const text = (overrideText !== null ? overrideText : els.chatInput.value).trim();
    const photo = overrideText !== null ? null : state.draftPhoto;
    if (!text && !photo) return;

    state.isSending = true;
    els.chatSendBtn.disabled = true;

    const newMsg = {
      id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      from: userRole,
      text,
      photo: photo || null,
      isBlur: Boolean(state.blurMode && !isKissShower),
      replyTo: state.replyTo ? { ...state.replyTo } : null,
      reactions: {},
      seen: false,
      ts: Date.now(),
    };

    if (overrideText === null) els.chatInput.value = '';
    clearReplyTarget();
    if (state.draftPhoto) {
      state.draftPhoto = null;
      els.chatPhotoInput.value = '';
      els.chatPhotoBar.classList.add('hidden');
    }
    if (state.blurMode) {
      state.blurMode = false;
      updateBlurToggleUI();
    }

    state.messages = [...state.messages, newMsg];
    state.lastNotifiedId = newMsg.id;
    soundFX.playKissSmooch();
    state.lastRenderSig = '';
    renderMessages(true);
    setCurrentActivity('chatting');

    try {
      const res = await syncChat({ messages: [newMsg] });
      if (res?.chat?.messages) {
        state.messages = res.chat.messages;
        state.lastRenderSig = '';
        renderMessages();
      }
    } catch (_) {
      showToast('Could not send');
    } finally {
      state.isSending = false;
      els.chatSendBtn.disabled = false;
    }
  }

  function updateBlurToggleUI() {
    els.chatBlurToggle.classList.toggle('bg-burgundy', state.blurMode);
    els.chatBlurToggle.classList.toggle('text-white', state.blurMode);
    els.chatBlurToggle.classList.toggle('ring-2', state.blurMode);
    els.chatBlurToggle.classList.toggle('ring-rose-400', state.blurMode);
    els.chatInput.placeholder = state.blurMode ? 'Hidden message...' : 'Message...';
  }

  els.chatForm.addEventListener('submit', (e) => {
    e.preventDefault();
    sendMessage();
  });

  els.chatMessages.addEventListener('click', () => {
    if (state.openActionId) {
      state.openActionId = null;
      state.lastRenderSig = '';
      renderMessages();
    }
  });

  els.chatInput.addEventListener('input', () => {
    setCurrentActivity('chat_typing');
    clearTimeout(typingTimer);
    typingTimer = setTimeout(() => {
      if (isVisible()) setCurrentActivity('chatting');
    }, 3500);
  });

  els.chatBlurToggle.addEventListener('click', () => {
    state.blurMode = !state.blurMode;
    soundFX.playSoftClick();
    updateBlurToggleUI();
  });

  els.chatReplyCancel.addEventListener('click', clearReplyTarget);

  els.chatPhotoInput.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      state.draftPhoto = await compressPhotoFile(file, 540, 0.68);
      els.chatPhotoPreview.src = state.draftPhoto;
      els.chatPhotoBar.classList.remove('hidden');
      soundFX.playSoftClick();
    } catch (_) {
      showToast('Could not load photo');
    }
  });

  els.chatPhotoCancel.addEventListener('click', () => {
    state.draftPhoto = null;
    els.chatPhotoInput.value = '';
    els.chatPhotoBar.classList.add('hidden');
  });

  els.chatKissShowerBtn.addEventListener('click', () => {
    soundFX.playKissSmooch();
    spawnRomanticBurst(els.chatKissShowerBtn, ['💋', '♥'], 6);
    sendMessage('💋💋💋', true);
  });

  els.chatWallBtn.addEventListener('click', () => {
    state.wallIdx = (state.wallIdx + 1) % CHAT_WALLS.length;
    try { localStorage.setItem(PREF_CHAT_WALL_KEY, String(state.wallIdx)); } catch (_) {}
    applyChatWallpaper();
    state.lastRenderSig = '';
    renderMessages();
    soundFX.playSoftClick();
  });

  function markIncomingAsSeen() {
    const unseenUpdates = state.messages
      .filter(m => m.from !== userRole && !m.seen)
      .map(m => ({ ...m, seen: true }));
    if (unseenUpdates.length > 0) {
      state.messages = state.messages.map(m => (m.from !== userRole ? { ...m, seen: true } : m));
      syncChat({ messages: unseenUpdates }).catch(() => {});
    }
  }

  function applyState(data) {
    if (state.isSending) return;
    const incoming = (data.chat?.messages || []).filter(m => !state.deletedIds.has(m.id));
    const prevLen = state.messages.length;
    const prevLastId = state.messages[prevLen - 1]?.id || null;
    const nextLast = incoming[incoming.length - 1] || null;
    const visibleNow = isVisible();
    const isNewFromPartner = Boolean(
      nextLast &&
      nextLast.id !== prevLastId &&
      nextLast.id !== state.lastNotifiedId &&
      nextLast.from !== userRole
    );

    state.messages = incoming;

    if (visibleNow && isNewFromPartner) {
      state.lastNotifiedId = nextLast.id;
      soundFX.playKissSmooch();
    }

    if (visibleNow) {
      markIncomingAsSeen();
    }

    renderMessages(visibleNow && prevLen === 0);

    updatePartnerPresenceUI(data.partnerPresence, userRole, (isTyping) => {
      const wasHidden = els.chatTypingBar.classList.contains('hidden');
      els.chatTypingBar.classList.toggle('hidden', !isTyping);
      if (isTyping) els.chatTypingLabel.textContent = `${userRole === 'viviiii' ? 'Bittu' : 'Vivi'} is typing...`;
      if (visibleNow && isTyping && wasHidden) {
        requestAnimationFrame(() => { els.chatMessages.scrollTop = els.chatMessages.scrollHeight; });
      }
    });
  }

  function onShow() {
    applyChatWallpaper();
    markIncomingAsSeen();
    state.lastRenderSig = '';
    renderMessages(true);
  }

  applyChatWallpaper();
  updateBlurToggleUI();
  return { applyState, onShow };
}
