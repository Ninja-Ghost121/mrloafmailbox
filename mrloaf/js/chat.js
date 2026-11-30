import {
  CHAT_REACTIONS,
  CHAT_THEMES,
  CHAT_THEME_NAMES,
  PREF_CHAT_THEME_KEY,
  compressPhotoFile,
  escapeHtml,
} from './config.js';
import { soundFX } from './audio.js';
import { requireAuth } from './auth.js';
import { fetchVaultState, syncChat } from './storage.js';
import {
  mountSharedShell,
  processIncomingPulse,
  setCurrentActivity,
  showToast,
  spawnFloatingEmoji,
  spawnRomanticBurst,
  triggerScreenFlash,
  updatePartnerPresenceUI,
} from './shell.js';

const role = await requireAuth(['viviiii', 'bittu']);
if (role) {
  mountSharedShell({ role, activePage: 'chat', showCat: false });
  initChatPage(role);
}

function initChatPage(userRole) {
  let savedThemeIdx = 0;
  try {
    const idx = Number(localStorage.getItem(PREF_CHAT_THEME_KEY));
    if (idx >= 0 && idx < CHAT_THEMES.length) savedThemeIdx = idx;
  } catch (_) {}

  const state = {
    messages: [],
    deletedIds: new Set(),
    replyTo: null,
    blurMode: false,
    draftPhoto: null,
    themeIdx: savedThemeIdx,
    isSending: false,
    lastNotifiedId: null,
  };
  let typingTimer = null;

  const els = {
    chatShell: document.getElementById('chat-shell'),
    chatPartnerInitial: document.getElementById('chat-partner-initial'),
    chatPartnerName: document.getElementById('chat-partner-name'),
    chatKissShowerBtn: document.getElementById('chat-kiss-shower-btn'),
    chatThemeBtn: document.getElementById('chat-theme-btn'),
    chatMessagesScroll: document.getElementById('chat-messages-scroll'),
    chatEmptyBanner: document.getElementById('chat-empty-banner'),
    chatMessagesList: document.getElementById('chat-messages-list'),
    chatTypingBubble: document.getElementById('chat-typing-bubble'),
    chatFlirtPills: document.querySelectorAll('.chat-flirt-pill'),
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

  els.chatPartnerName.textContent = userRole === 'viviiii' ? 'Bittu' : 'Viviiiiii';
  els.chatPartnerInitial.textContent = userRole === 'viviiii' ? 'B' : 'V';

  CHAT_THEMES.forEach(cls => els.chatShell.classList.remove(cls));
  els.chatShell.classList.add(CHAT_THEMES[state.themeIdx]);

  function formatChatTime(ts) {
    return new Date(ts).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  }

  function formatChatDayLabel(ts) {
    const d = new Date(ts);
    const today = new Date();
    const yest = new Date();
    yest.setDate(today.getDate() - 1);
    if (d.toDateString() === today.toDateString()) return 'Today';
    if (d.toDateString() === yest.toDateString()) return 'Yesterday';
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }

  function scrollChatToBottom(smooth = false) {
    requestAnimationFrame(() => {
      els.chatMessagesScroll.scrollTo({
        top: els.chatMessagesScroll.scrollHeight,
        behavior: smooth ? 'smooth' : 'auto',
      });
    });
  }

  function isChatNearBottom() {
    const sc = els.chatMessagesScroll;
    return sc.scrollHeight - sc.scrollTop - sc.clientHeight < 140;
  }

  function renderReactionsHtml(msg) {
    const entries = Object.entries(msg.reactions || {}).filter(([, ct]) => ct > 0);
    if (!entries.length) return '';
    return entries.map(([em, ct]) =>
      `<span class="px-1.5 py-0.5 rounded-full bg-[#241018] border border-gold/30 shadow-sm text-[11px] text-cream leading-none">${em}${ct > 1 ? `<span class="ml-0.5 text-[9px] font-semibold">${ct}</span>` : ''}</span>`
    ).join('');
  }

  function createMessageElement(msg, animate = false) {
    const isMine = msg.from === userRole;
    const row = document.createElement('div');
    row.dataset.msgId = msg.id;
    row.className = `${animate ? 'chat-msg-enter ' : ''}flex flex-col ${isMine ? 'items-end' : 'items-start'}`;

    const bubbleColors = isMine
      ? 'chat-bubble-mine bg-gradient-to-br from-burgundy to-rosewood text-cream border border-gold/25 shadow-md'
      : 'chat-bubble-theirs bg-[#240F17] text-cream border border-gold/25 shadow-sm';

    const quoteHtml = msg.replyTo
      ? `<div class="mb-1.5 px-2.5 py-1 rounded-xl ${isMine ? 'bg-black/25 border-l-2 border-blush/75' : 'bg-white/10 border-l-2 border-gold/70'} text-[11px] leading-snug">
           <p class="font-semibold opacity-90">${escapeHtml(msg.replyTo.author)}</p>
           <p class="truncate opacity-75">${escapeHtml(msg.replyTo.text)}</p>
         </div>`
      : '';

    const photoHtml = msg.photo
      ? `<div class="mb-1.5 overflow-hidden rounded-xl ${msg.isBlur ? 'chat-whisper-blur cursor-pointer' : ''}">
           <img src="${msg.photo}" alt="Photo" class="max-w-[230px] sm:max-w-[260px] max-h-64 object-cover rounded-xl" />
         </div>`
      : '';

    const textHtml = msg.text
      ? `<p class="text-[14px] sm:text-[15px] leading-snug whitespace-pre-wrap break-words ${msg.isBlur ? 'chat-whisper-blur cursor-pointer' : ''}">${escapeHtml(msg.text)}</p>`
      : '';

    const blurHintHtml = msg.isBlur
      ? `<p class="chat-blur-hint text-[9px] uppercase tracking-wider font-semibold mt-1 text-blush/85">Tap to reveal</p>`
      : '';

    const seenHtml = isMine
      ? `<span class="chat-seen-mark text-[10px] leading-none ${msg.seen ? 'text-blush font-semibold' : 'opacity-55'}" title="${msg.seen ? 'Seen' : 'Sent'}">${msg.seen ? '♥♥' : '♥'}</span>`
      : '';

    const reactionsInner = renderReactionsHtml(msg);

    row.innerHTML = `
      <div class="group relative max-w-[84%] sm:max-w-[70%]">
        <div class="chat-bubble-body relative px-3.5 py-2 ${bubbleColors}">
          ${quoteHtml}
          ${photoHtml}
          ${textHtml}
          ${blurHintHtml}
          <div class="mt-1 flex items-center justify-end gap-1.5 text-[10px] text-blush/70">
            <span>${formatChatTime(msg.ts)}</span>
            ${seenHtml}
          </div>
        </div>

        <div class="chat-reactions-bar ${reactionsInner ? '' : 'hidden'} flex items-center gap-1 -mt-2 px-1.5 ${isMine ? 'justify-end' : 'justify-start'}">
          ${reactionsInner}
        </div>

        <div class="chat-msg-actions hidden mt-1.5 flex items-center gap-1 ${isMine ? 'justify-end' : 'justify-start'}">
          <div class="inline-flex items-center gap-0.5 px-1.5 py-1 rounded-full bg-[#16070C] border border-gold/30 shadow-xl">
            ${CHAT_REACTIONS.map(em => `<button type="button" data-react="${em}" class="w-6 h-6 rounded-full hover:bg-white/10 active:scale-110 transition-transform text-sm flex items-center justify-center">${em}</button>`).join('')}
            <button type="button" data-action="reply" title="Reply" class="w-6 h-6 rounded-full hover:bg-white/10 text-blush flex items-center justify-center">
              <span class="material-symbols-rounded text-[15px]">reply</span>
            </button>
            ${isMine ? `<button type="button" data-action="delete" title="Unsend" class="w-6 h-6 rounded-full hover:bg-burgundy/40 text-blush flex items-center justify-center"><span class="material-symbols-rounded text-[15px]">delete</span></button>` : ''}
          </div>
        </div>
      </div>
    `;

    const bubbleEl = row.querySelector('.chat-bubble-body');
    const actionsEl = row.querySelector('.chat-msg-actions');
    let clickTimer = null;

    bubbleEl.addEventListener('click', () => {
      if (msg.isBlur) {
        const blurredEls = bubbleEl.querySelectorAll('.chat-whisper-blur');
        const hint = bubbleEl.querySelector('.chat-blur-hint');
        let nowOpen = false;
        blurredEls.forEach(el => {
          el.classList.toggle('chat-whisper-open');
          nowOpen = el.classList.contains('chat-whisper-open');
        });
        if (hint) hint.textContent = nowOpen ? 'Tap to hide' : 'Tap to reveal';
        if (nowOpen) soundFX.playSparkle();
        return;
      }
      clearTimeout(clickTimer);
      clickTimer = setTimeout(() => {
        const wasHidden = actionsEl.classList.contains('hidden');
        els.chatMessagesList.querySelectorAll('.chat-msg-actions').forEach(el => el.classList.add('hidden'));
        if (wasHidden) actionsEl.classList.remove('hidden');
      }, 210);
    });

    bubbleEl.addEventListener('dblclick', () => {
      clearTimeout(clickTimer);
      actionsEl.classList.add('hidden');
      toggleReaction(msg.id, '💋', bubbleEl);
    });

    row.querySelectorAll('[data-react]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        actionsEl.classList.add('hidden');
        toggleReaction(msg.id, btn.dataset.react, btn);
      });
    });

    row.querySelector('[data-action="reply"]')?.addEventListener('click', (e) => {
      e.stopPropagation();
      actionsEl.classList.add('hidden');
      const current = state.messages.find(m => m.id === msg.id) || msg;
      setReplyTarget(current);
    });

    row.querySelector('[data-action="delete"]')?.addEventListener('click', async (e) => {
      e.stopPropagation();
      state.deletedIds.add(msg.id);
      state.messages = state.messages.filter(m => m.id !== msg.id);
      renderMessages(false);
      try {
        await syncChat({ messages: state.messages, deleteIds: [msg.id] });
        showToast('Message unsent');
      } catch (_) {}
    });

    return row;
  }

  function updateMessageElement(row, msg) {
    const isMine = msg.from === userRole;
    const seenEl = row.querySelector('.chat-seen-mark');
    if (seenEl && isMine) {
      const nextText = msg.seen ? '♥♥' : '♥';
      if (seenEl.textContent !== nextText) {
        seenEl.textContent = nextText;
        seenEl.className = `chat-seen-mark text-[10px] leading-none ${msg.seen ? 'text-blush font-semibold' : 'opacity-55'}`;
        seenEl.title = msg.seen ? 'Seen' : 'Sent';
      }
    }
    const rxBar = row.querySelector('.chat-reactions-bar');
    if (rxBar) {
      const sig = JSON.stringify(msg.reactions || {});
      if (rxBar.dataset.sig !== sig) {
        rxBar.dataset.sig = sig;
        const html = renderReactionsHtml(msg);
        rxBar.innerHTML = html;
        rxBar.classList.toggle('hidden', !html);
      }
    }
  }

  function renderMessages(scrollToEnd = false) {
    const msgs = state.messages || [];
    els.chatEmptyBanner.classList.toggle('hidden', msgs.length > 0);
    if (!msgs.length) {
      if (els.chatMessagesList.children.length > 0) els.chatMessagesList.innerHTML = '';
      return;
    }

    const existingNodes = new Map();
    [...els.chatMessagesList.children].forEach(el => {
      if (el.dataset.msgId) existingNodes.set(el.dataset.msgId, el);
      else if (el.dataset.daySep) existingNodes.set(`sep:${el.dataset.daySep}`, el);
    });

    const isInitial = existingNodes.size === 0;
    const desiredKeys = new Set();
    const orderedNodes = [];
    let lastDay = '';

    msgs.forEach(msg => {
      const dayLabel = formatChatDayLabel(msg.ts);
      if (dayLabel !== lastDay) {
        lastDay = dayLabel;
        const sepKey = `sep:${dayLabel}`;
        desiredKeys.add(sepKey);
        let sep = existingNodes.get(sepKey);
        if (!sep) {
          sep = document.createElement('div');
          sep.dataset.daySep = dayLabel;
          sep.className = 'flex justify-center py-1.5';
          sep.innerHTML = `<span class="px-3 py-0.5 rounded-full bg-black/25 backdrop-blur-sm text-[10px] font-medium uppercase tracking-wider text-cream/85">${escapeHtml(dayLabel)}</span>`;
        }
        orderedNodes.push(sep);
      }

      desiredKeys.add(msg.id);
      let row = existingNodes.get(msg.id);
      if (!row) row = createMessageElement(msg, !isInitial);
      else updateMessageElement(row, msg);
      orderedNodes.push(row);
    });

    existingNodes.forEach((node, key) => {
      if (!desiredKeys.has(key)) node.remove();
    });

    orderedNodes.forEach((node, idx) => {
      const curr = els.chatMessagesList.children[idx];
      if (curr !== node) els.chatMessagesList.insertBefore(node, curr || null);
    });

    if (scrollToEnd) scrollChatToBottom(true);
  }

  function setReplyTarget(msg) {
    const author = msg.from === 'bittu' ? 'Bittu' : 'Viviiiiii';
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
    soundFX.playSparkle();
    spawnFloatingEmoji(emoji, anchorEl);
    renderMessages(false);
    try { await syncChat({ messages: state.messages }); } catch (_) {}
  }

  async function sendMessage(overrideText = null) {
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
      isBlur: Boolean(state.blurMode),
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
    soundFX.playSoftClick();
    renderMessages(true);
    setCurrentActivity('chat');

    try {
      const res = await syncChat({ messages: [newMsg] });
      if (res?.chat?.messages) {
        state.messages = res.chat.messages;
        renderMessages(false);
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
    els.chatBlurToggle.classList.toggle('text-cream', state.blurMode);
    els.chatBlurToggle.classList.toggle('border-gold/50', state.blurMode);
    els.chatInput.placeholder = state.blurMode ? 'Hidden until tapped...' : 'Write a message...';
  }

  els.chatForm.addEventListener('submit', (e) => {
    e.preventDefault();
    sendMessage();
  });

  els.chatMessagesScroll.addEventListener('click', (e) => {
    if (!e.target.closest('.chat-bubble-body') && !e.target.closest('.chat-msg-actions')) {
      els.chatMessagesList.querySelectorAll('.chat-msg-actions').forEach(el => el.classList.add('hidden'));
    }
  });

  els.chatInput.addEventListener('input', () => {
    setCurrentActivity('chat_typing');
    clearTimeout(typingTimer);
    typingTimer = setTimeout(() => setCurrentActivity('chat'), 3500);
  });

  els.chatBlurToggle.addEventListener('click', () => {
    state.blurMode = !state.blurMode;
    soundFX.playSoftClick();
    updateBlurToggleUI();
    showToast(state.blurMode ? 'Blurred until tapped' : 'Normal message');
  });

  els.chatReplyCancel.addEventListener('click', clearReplyTarget);

  els.chatPhotoInput.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      state.draftPhoto = await compressPhotoFile(file);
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

  els.chatFlirtPills.forEach(btn => btn.addEventListener('click', () => sendMessage(btn.dataset.flirt)));

  els.chatKissShowerBtn.addEventListener('click', () => {
    soundFX.playKissSmooch();
    triggerScreenFlash('rgba(143, 22, 43, 0.25)');
    spawnRomanticBurst(els.chatKissShowerBtn, ['💋', '♥'], 10);
    sendMessage('💋💋💋');
  });

  els.chatThemeBtn.addEventListener('click', () => {
    state.themeIdx = (state.themeIdx + 1) % CHAT_THEMES.length;
    try { localStorage.setItem(PREF_CHAT_THEME_KEY, String(state.themeIdx)); } catch (_) {}
    CHAT_THEMES.forEach(cls => els.chatShell.classList.remove(cls));
    els.chatShell.classList.add(CHAT_THEMES[state.themeIdx]);
    soundFX.playSoftClick();
    showToast(CHAT_THEME_NAMES[state.themeIdx]);
  });

  async function refresh() {
    if (state.isSending) return;
    try {
      const data = await fetchVaultState();
      if (state.isSending) return;

      const incoming = (data.chat?.messages || []).filter(m => !state.deletedIds.has(m.id));
      const prevLen = state.messages.length;
      const prevLastId = state.messages[prevLen - 1]?.id || null;
      const nextLast = incoming[incoming.length - 1] || null;
      const isNewFromPartner = Boolean(
        nextLast &&
        nextLast.id !== prevLastId &&
        nextLast.id !== state.lastNotifiedId &&
        nextLast.from !== userRole
      );

      state.messages = incoming;

      if (isNewFromPartner) {
        state.lastNotifiedId = nextLast.id;
        soundFX.playKissSmooch();
      }

      const unseenUpdates = incoming.filter(m => m.from !== userRole && !m.seen).map(m => ({ ...m, seen: true }));
      if (unseenUpdates.length > 0) {
        state.messages = incoming.map(m => (m.from !== userRole ? { ...m, seen: true } : m));
        syncChat({ messages: unseenUpdates }).catch(() => {});
      }

      const shouldAutoScroll = (isNewFromPartner && isChatNearBottom()) || prevLen === 0;
      renderMessages(shouldAutoScroll);

      updatePartnerPresenceUI(data.partnerPresence, userRole, (isTyping) => {
        const wasHidden = els.chatTypingBubble.classList.contains('hidden');
        els.chatTypingBubble.classList.toggle('hidden', !isTyping);
        if (isTyping && wasHidden) scrollChatToBottom(true);
      });
      if (data.pulse) processIncomingPulse(data.pulse, userRole);
    } catch (err) {
      if (!state.messages.length && err?.message) {
        showToast(err.message);
      }
    }
  }

  refresh();
  setInterval(refresh, 2800);
}
