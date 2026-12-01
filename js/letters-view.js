import {
  LETTER_EFFECTS,
  LETTER_FONTS,
  PAPER_THEMES,
  TEXTURE_THEMES,
  createHeartWaxSealSVG,
  escapeHtml,
  formatDisplayDate,
  getTodayISO,
  parsePaperStyle,
} from './config.js';
import { soundFX } from './audio.js';
import { deleteLetter, refreshSingleLetter, updateLetter } from './storage.js';
import {
  mrLoafReact,
  setCatMailState,
  setCurrentActivity,
  showToast,
  spawnFloatingEmoji,
  spawnSparks,
  triggerScreenFlash,
} from './shell.js';

function isLetterTimeLocked(letter, userRole) {
  return Boolean(letter?.meta?.unlockAt && Number(letter.meta.unlockAt) > Date.now() && userRole === 'viviiii');
}

function formatCountdown(ms) {
  if (ms <= 0) return 'Ready to open ♥';
  const s = Math.floor(ms / 1000);
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60);
  if (d > 0) return `${d}d ${h}h ${m}m`;
  if (h > 0) return `${h}h ${m}m ${s % 60}s`;
  return `${m}m ${s % 60}s`;
}

function computeLetterStreak(letters) {
  const dates = [...new Set(letters.map(l => l.date).filter(Boolean))].sort().reverse();
  if (!dates.length) return 0;
  let streak = 1;
  for (let i = 1; i < dates.length; i++) {
    const prev = new Date(`${dates[i - 1]}T00:00:00`);
    const curr = new Date(`${dates[i]}T00:00:00`);
    if (Math.round((prev - curr) / 86400000) === 1) streak++;
    else break;
  }
  return streak;
}

function getKissCounts(letter) {
  const list = Array.isArray(letter?.meta?.kisses) ? letter.meta.kisses : [];
  let b = 0, v = 0;
  list.forEach(k => {
    if (k.by === 'bittu') b++;
    else v++;
  });
  return { b, v, list };
}

export function initLettersView({ userRole }) {
  const state = {
    letters: [],
    filter: 'all',
    activeLetterId: null,
    deleteArmed: false,
    isSavingPS: false,
    kissMode: false,
    countdownTimer: null,
    lastLettersSignature: '',
    didInitialScroll: false,
  };

  let psTypingTimer = null;

  const els = {
    headerStreakBadge: document.getElementById('header-streak-badge'),
    mailboxFlagDot: document.getElementById('mailbox-flag-dot'),
    mailboxHeadline: document.getElementById('mailbox-headline'),
    mailboxDateLabel: document.getElementById('mailbox-date-label'),
    streakPillTag: document.getElementById('streak-pill-tag'),
    streakDaysCount: document.getElementById('streak-days-count'),
    totalLettersCount: document.getElementById('total-letters-count'),
    unreadPillTag: document.getElementById('unread-pill-tag'),
    unreadLettersCount: document.getElementById('unread-letters-count'),
    filterBtns: document.querySelectorAll('.filter-btn'),
    lettersGrid: document.getElementById('letters-grid'),
    emptyState: document.getElementById('empty-state'),
    emptyStateText: document.getElementById('empty-state-text'),

    readerModal: document.getElementById('reader-modal'),
    readerBackdrop: document.getElementById('reader-backdrop'),
    sealedStage: document.getElementById('sealed-stage'),
    closeSealedBtn: document.getElementById('close-sealed-btn'),
    sealedTitlePreview: document.getElementById('sealed-title-preview'),
    sealedReadyWrap: document.getElementById('sealed-ready-wrap'),
    sealedLockedWrap: document.getElementById('sealed-locked-wrap'),
    sealedCountdownText: document.getElementById('sealed-countdown-text'),
    sealedUnlockDateText: document.getElementById('sealed-unlock-date-text'),
    breakSealBtn: document.getElementById('break-seal-btn'),

    unfoldedStage: document.getElementById('unfolded-stage'),
    readerPaper: document.getElementById('reader-paper'),
    readerInnerFrame: document.getElementById('reader-inner-frame'),
    readerKissesLayer: document.getElementById('reader-kisses-layer'),
    readerDate: document.getElementById('reader-date'),
    readerMood: document.getElementById('reader-mood'),
    readerKissBtn: document.getElementById('reader-kiss-btn'),
    readerKissCounts: document.getElementById('reader-kiss-counts'),
    kissModeHint: document.getElementById('kiss-mode-hint'),
    readerDeleteBtn: document.getElementById('reader-delete-btn'),
    readerDeleteLabel: document.getElementById('reader-delete-label'),
    readerFavBtn: document.getElementById('reader-fav-btn'),
    readerFavIcon: document.getElementById('reader-fav-icon'),
    closeReaderBtn: document.getElementById('close-reader-btn'),
    readerBurnBanner: document.getElementById('reader-burn-banner'),
    readerBurnText: document.getElementById('reader-burn-text'),
    readerTitle: document.getElementById('reader-title'),
    readerSalutation: document.getElementById('reader-salutation'),
    readerBody: document.getElementById('reader-body'),
    readerPolaroidWrap: document.getElementById('reader-polaroid-wrap'),
    readerPolaroidImg: document.getElementById('reader-polaroid-img'),
    readerPolaroidCaption: document.getElementById('reader-polaroid-caption'),
    readerScratchWrap: document.getElementById('reader-scratch-wrap'),
    readerScratchText: document.getElementById('reader-scratch-text'),
    scratchCanvas: document.getElementById('scratch-canvas'),
    readerWhisperWrap: document.getElementById('reader-whisper-wrap'),
    readerWhisperBox: document.getElementById('reader-whisper-box'),
    whisperProgress: document.getElementById('whisper-progress'),
    whisperHintLabel: document.getElementById('whisper-hint-label'),
    readerWhisperText: document.getElementById('reader-whisper-text'),
    readerCouponWrap: document.getElementById('reader-coupon-wrap'),
    readerCouponText: document.getElementById('reader-coupon-text'),
    claimCouponBtn: document.getElementById('claim-coupon-btn'),
    couponClaimedBadge: document.getElementById('coupon-claimed-badge'),
    readerClosing: document.getElementById('reader-closing'),
    readerSignatureKiss: document.getElementById('reader-signature-kiss'),
    reactionBtns: document.querySelectorAll('.reaction-btn'),
    psDisplay: document.getElementById('ps-display'),
    psText: document.getElementById('ps-text'),
    psEditBtn: document.getElementById('ps-edit-btn'),
    replyForm: document.getElementById('reply-form'),
    replyInput: document.getElementById('reply-input'),
    replySubmitBtn: document.getElementById('reply-submit-btn'),
    replySubmitLabel: document.getElementById('reply-submit-label'),
    burnKissOverlay: document.getElementById('burn-kiss-overlay'),
  };

  function renderSummary() {
    const total = state.letters.length;
    const unread = state.letters.filter(l => !l.isRead).length;
    const streak = computeLetterStreak(state.letters);

    els.totalLettersCount.textContent = String(total);
    els.unreadLettersCount.textContent = String(unread);
    els.unreadPillTag.classList.toggle('hidden', unread === 0);

    els.streakDaysCount.textContent = String(streak);
    els.streakPillTag.classList.toggle('hidden', streak < 1);

    const badge = document.getElementById('header-streak-badge');
    if (badge) {
      if (total > 0) {
        badge.textContent = streak > 1
          ? `${streak}d streak • ${total} letters`
          : `${total} ${total === 1 ? 'letter' : 'letters'}`;
        badge.classList.remove('hidden');
      } else {
        badge.classList.add('hidden');
      }
    }

    els.mailboxDateLabel.innerHTML = `<span class="material-symbols-rounded text-[12px] text-rosewood">calendar_month</span><span>${escapeHtml(formatDisplayDate(getTodayISO(0)))}</span>`;

    if (userRole === 'viviiii') {
      if (unread > 0) {
        els.mailboxFlagDot.className = 'w-2.5 h-2.5 rounded-full bg-burgundy animate-pulse shrink-0';
        els.mailboxHeadline.textContent = `${unread} sealed ${unread === 1 ? 'letter' : 'letters'}`;
      } else {
        els.mailboxFlagDot.className = 'w-2.5 h-2.5 rounded-full bg-gold/50 shrink-0';
        els.mailboxHeadline.textContent = 'Mailbox';
      }
    } else {
      els.mailboxFlagDot.className = unread > 0 ? 'w-2.5 h-2.5 rounded-full bg-burgundy shrink-0' : 'w-2.5 h-2.5 rounded-full bg-gold/50 shrink-0';
      els.mailboxHeadline.textContent = 'Sent';
    }

    setCatMailState(userRole === 'viviiii' && unread > 0);
  }

  function renderFilterButtons() {
    els.filterBtns.forEach(btn => {
      const active = btn.dataset.filter === state.filter;
      btn.className = active
        ? 'filter-btn shrink-0 px-3 py-1 rounded-full text-[11px] sm:text-xs font-semibold bg-burgundy text-cream shadow-sm transition-all flex items-center gap-1'
        : 'filter-btn ad-pill shrink-0 px-3 py-1 rounded-full text-[11px] sm:text-xs font-semibold bg-cream/90 text-mutedink border border-gold/25 hover:text-rosewood transition-all flex items-center gap-1';
    });
  }

  function computeSignature(ordered) {
    return `${state.filter}|` + ordered.map(l => {
      const kc = getKissCounts(l);
      const rc = Object.values(l.reactions || {}).reduce((a, b) => a + Number(b || 0), 0);
      return [
        l.id,
        l.isRead ? 1 : 0,
        l.isFavorite ? 1 : 0,
        l.title,
        l.body.slice(0, 60),
        l.paper,
        l.seal,
        l.ps || '',
        l.meta?.couponClaimed ? 1 : 0,
        kc.b,
        kc.v,
        rc,
        isLetterTimeLocked(l, userRole) ? 1 : 0,
      ].join(':');
    }).join('|');
  }

  function renderLettersGrid(force = false) {
    let list = [...state.letters];
    if (state.filter === 'unread') list = list.filter(l => !l.isRead);
    if (state.filter === 'favorites') list = list.filter(l => l.isFavorite);

    const readLetters = list.filter(l => l.isRead).sort((a, b) => a.createdAt - b.createdAt);
    const unreadLetters = list.filter(l => !l.isRead).sort((a, b) => a.createdAt - b.createdAt);
    const ordered = userRole === 'viviiii'
      ? [...readLetters, ...unreadLetters]
      : [...list].sort((a, b) => b.createdAt - a.createdAt);

    const sig = computeSignature(ordered);
    if (!force && sig === state.lastLettersSignature) return;
    state.lastLettersSignature = sig;

    els.lettersGrid.innerHTML = '';

    if (!ordered.length) {
      els.emptyState.classList.remove('hidden');
      els.emptyStateText.textContent = 'No letters yet.';
      return;
    }
    els.emptyState.classList.add('hidden');

    let dividerInserted = false;
    ordered.forEach(letter => {
      if (userRole === 'viviiii' && !dividerInserted && !letter.isRead && readLetters.length > 0) {
        dividerInserted = true;
        const divider = document.createElement('div');
        divider.className = 'col-span-full flex items-center gap-3 py-1';
        divider.innerHTML = `
          <span class="h-px flex-1 bg-burgundy/25"></span>
          <span class="px-3 py-1 rounded-full bg-blush text-burgundy text-[10px] font-semibold uppercase tracking-wider flex items-center gap-1 shadow-sm">
            <span class="material-symbols-rounded icon-filled text-[12px]">favorite</span>
            <span>New &amp; Sealed</span>
          </span>
          <span class="h-px flex-1 bg-burgundy/25"></span>
        `;
        els.lettersGrid.appendChild(divider);
      }

      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'group text-left w-full h-full min-h-[200px] flex flex-col rounded-2xl sm:rounded-3xl border transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.99] focus:outline-none relative overflow-hidden';

      const isSealedForViviiii = !letter.isRead && userRole === 'viviiii';
      if (isSealedForViviiii) {
        card.classList.add('bg-cream', 'tex-linen', 'border-gold/45', 'shadow-md', 'hover:shadow-xl', 'p-6', 'items-center', 'justify-center');
        card.innerHTML = `
          <div class="py-3 flex flex-col items-center justify-center text-center gap-3.5 w-full">
            <div class="transition-transform duration-300 group-hover:scale-110">
              ${createHeartWaxSealSVG(letter.seal, 72)}
            </div>
            <p class="font-display text-lg sm:text-xl font-semibold text-rosewood line-clamp-2 px-2">${escapeHtml(letter.title)}</p>
          </div>
        `;
      } else {
        const style = parsePaperStyle(letter.paper);
        const theme = PAPER_THEMES[style.color] || PAPER_THEMES.parchment;
        const tex = TEXTURE_THEMES[style.texture] || TEXTURE_THEMES.linen;
        const font = LETTER_FONTS[style.font] || LETTER_FONTS.serif;
        const totalReacts = Object.values(letter.reactions || {}).reduce((a, b) => a + Number(b || 0), 0);
        const kc = getKissCounts(letter);

        card.classList.add(theme.bg, theme.text, theme.border, tex.cls, 'shadow-sm', 'hover:shadow-lg', 'p-4', 'sm:p-5', 'justify-between');
        card.innerHTML = `
          <div class="w-full">
            <div class="flex items-center justify-between gap-2 mb-2">
              <span class="text-[10px] uppercase tracking-wider opacity-70">${escapeHtml(formatDisplayDate(letter.date))}</span>
              <div class="flex items-center gap-1">
                ${userRole === 'bittu' ? `<span class="px-2 py-0.5 rounded-full text-[9px] font-semibold uppercase ${letter.isRead ? 'bg-black/10' : 'bg-burgundy text-cream'}">${letter.isRead ? 'Opened' : 'Sealed'}</span>` : ''}
                ${letter.isFavorite ? '<span class="px-2 py-0.5 rounded-full text-[9px] font-semibold bg-burgundy/15 text-burgundy inline-flex items-center gap-0.5"><span class="material-symbols-rounded icon-filled text-[10px]">favorite</span>Saved</span>' : ''}
              </div>
            </div>
            <h3 class="font-display text-lg font-semibold mb-1.5 line-clamp-1">${escapeHtml(letter.title)}</h3>
            <p class="${font.card} opacity-80 line-clamp-3">${escapeHtml(letter.body)}</p>
          </div>
          <div class="w-full mt-3 pt-2.5 border-t border-current/15 flex items-center justify-between gap-1.5 flex-wrap text-[10px]">
            <div class="flex items-center gap-1 flex-wrap">
              ${letter.mood ? `<span class="px-2 py-0.5 rounded-full bg-black/10 font-medium">${escapeHtml(letter.mood)}</span>` : ''}
              ${letter.meta?.burnAfterRead ? '<span class="px-2 py-0.5 rounded-full bg-burgundy text-cream font-semibold">🔥 Burn</span>' : ''}
              ${letter.meta?.scratch ? '<span class="px-2 py-0.5 rounded-full bg-amber-500/20 font-semibold">Scratch</span>' : ''}
              ${letter.meta?.polaroid?.dataUrl ? '<span class="px-2 py-0.5 rounded-full bg-black/10">📸</span>' : ''}
              ${letter.ps ? '<span class="px-2 py-0.5 rounded-full bg-blush text-burgundy font-semibold">P.S. 💌</span>' : ''}
            </div>
            <div class="flex items-center gap-1">
              ${(kc.b > 0 || kc.v > 0) ? `<span class="px-2 py-0.5 rounded-full bg-burgundy/15 text-burgundy font-semibold">💋 B ${kc.b} · V ${kc.v}</span>` : ''}
              ${totalReacts > 0 ? `<span class="px-2 py-0.5 rounded-full bg-black/10 font-medium">${totalReacts} ♥</span>` : ''}
            </div>
          </div>
        `;
      }

      card.addEventListener('click', () => openLetterModal(letter.id));
      els.lettersGrid.appendChild(card);
    });
  }

  function resetDeleteConfirm() {
    state.deleteArmed = false;
    els.readerDeleteLabel.classList.add('hidden');
    els.readerDeleteBtn.classList.remove('bg-burgundy', 'text-cream');
  }

  function setKissMode(on) {
    state.kissMode = Boolean(on);
    els.kissModeHint.classList.toggle('hidden', !state.kissMode);
    els.readerKissBtn.classList.toggle('bg-burgundy', state.kissMode);
    els.readerKissBtn.classList.toggle('text-cream', state.kissMode);
    els.readerInnerFrame.classList.toggle('cursor-crosshair', state.kissMode);
  }

  function renderLetterKisses(letter) {
    const { b, v, list } = getKissCounts(letter);
    els.readerKissCounts.textContent = `B ${b} · V ${v}`;
    els.readerKissesLayer.innerHTML = '';
    list.forEach(k => {
      const mark = document.createElement('span');
      mark.textContent = '💋';
      const isBittu = k.by === 'bittu';
      mark.className = 'absolute select-none pointer-events-none text-2xl sm:text-3xl';
      mark.style.left = `${Math.max(4, Math.min(92, Number(k.x) || 50))}%`;
      mark.style.top = `${Math.max(4, Math.min(92, Number(k.y) || 50))}%`;
      mark.style.transform = `translate(-50%, -50%) rotate(${Number(k.rot) || 0}deg)`;
      mark.style.opacity = isBittu ? '0.68' : '0.82';
      mark.style.filter = isBittu ? 'hue-rotate(-18deg) saturate(1.15)' : 'drop-shadow(0 2px 6px rgba(190,24,65,0.4))';
      els.readerKissesLayer.appendChild(mark);
    });
  }

  let scratchState = { drawing: false, revealed: false };
  function initScratchCanvas() {
    const canvas = els.scratchCanvas;
    if (!canvas) return;
    scratchState = { drawing: false, revealed: false };
    canvas.classList.remove('opacity-0', 'pointer-events-none');
    canvas.style.transition = 'opacity 0.45s ease';

    requestAnimationFrame(() => {
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(220, Math.floor(rect.width));
      const h = Math.max(76, Math.floor(rect.height));
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, '#8B1E32');
      grad.addColorStop(0.5, '#C9A25B');
      grad.addColorStop(1, '#5C2230');
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(255,248,236,0.9)';
      ctx.font = '600 13px Quicksand, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Scratch to see', w / 2, h / 2);
    });
  }

  function scratchAt(clientX, clientY) {
    if (scratchState.revealed) return;
    const canvas = els.scratchCanvas;
    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * canvas.width;
    const y = ((clientY - rect.top) / rect.height) * canvas.height;
    const ctx = canvas.getContext('2d');
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(x, y, 20, 0, Math.PI * 2);
    ctx.fill();

    if (Math.random() < 0.38) spawnSparks(clientX, clientY, 2);

    try {
      const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      let cleared = 0;
      const step = 32;
      const total = Math.floor(data.length / (4 * step));
      for (let i = 3; i < data.length; i += 4 * step) {
        if (data[i] < 40) cleared++;
      }
      if (total > 0 && cleared / total > 0.45) {
        scratchState.revealed = true;
        canvas.classList.add('opacity-0', 'pointer-events-none');
        soundFX.playKissSmooch();
        triggerScreenFlash();
        spawnSparks(clientX, clientY, 10);
        spawnFloatingEmoji('💋', null, { x: clientX, y: clientY });
      }
    } catch (_) {}
  }

  function openLetterModal(id) {
    const letter = state.letters.find(l => l.id === id);
    if (!letter) return;
    state.activeLetterId = id;
    resetDeleteConfirm();
    setKissMode(false);
    els.readerModal.classList.remove('hidden');
    document.body.classList.add('overflow-hidden');

    if (!letter.isRead && userRole === 'viviiii') {
      showSealedStage(letter);
    } else {
      showUnfoldedStage(letter);
    }

    refreshSingleLetter(id).then(fresh => {
      if (!fresh || state.activeLetterId !== id || state.isSavingPS) return;
      const idx = state.letters.findIndex(l => l.id === id);
      if (idx !== -1) state.letters[idx] = fresh;
      renderSummary();
      renderLettersGrid();
      if (!els.unfoldedStage.classList.contains('hidden')) {
        updateReaderDynamicUI(fresh);
      }
    }).catch(() => {});
  }

  function showSealedStage(letter) {
    els.unfoldedStage.classList.add('hidden');
    els.sealedStage.classList.remove('hidden');
    els.sealedTitlePreview.textContent = letter.title;
    setCurrentActivity('opening');

    clearInterval(state.countdownTimer);
    const locked = isLetterTimeLocked(letter, userRole);
    els.sealedReadyWrap.classList.toggle('hidden', locked);
    els.sealedLockedWrap.classList.toggle('hidden', !locked);

    if (locked) {
      const unlockAt = Number(letter.meta.unlockAt);
      els.sealedUnlockDateText.textContent = `Opens ${new Date(unlockAt).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}`;
      const tick = () => {
        const rem = unlockAt - Date.now();
        if (rem <= 0) {
          clearInterval(state.countdownTimer);
          showSealedStage(letter);
          return;
        }
        els.sealedCountdownText.textContent = formatCountdown(rem);
      };
      tick();
      state.countdownTimer = setInterval(tick, 1000);
    } else {
      els.breakSealBtn.innerHTML = createHeartWaxSealSVG(letter.seal, 92);
    }
  }

  function showUnfoldedStage(letter) {
    clearInterval(state.countdownTimer);
    els.sealedStage.classList.add('hidden');
    els.unfoldedStage.classList.remove('hidden');
    soundFX.playPaperRustle();
    setCurrentActivity('reading');

    const style = parsePaperStyle(letter.paper);
    const theme = PAPER_THEMES[style.color] || PAPER_THEMES.parchment;
    const tex = TEXTURE_THEMES[style.texture] || TEXTURE_THEMES.linen;
    const font = LETTER_FONTS[style.font] || LETTER_FONTS.serif;
    const effKey = (letter.meta?.effect && LETTER_EFFECTS[letter.meta.effect]) ? letter.meta.effect : style.effect;
    const eff = LETTER_EFFECTS[effKey] || LETTER_EFFECTS.none;

    els.readerPaper.className = `flex-1 min-h-0 w-full max-h-[92dvh] overflow-y-auto overscroll-contain scroll-smooth-touch rounded-2xl sm:rounded-3xl border shadow-2xl p-2 sm:p-3.5 relative ${theme.bg} ${theme.text} ${theme.border} ${tex.cls}`;
    els.readerInnerFrame.className = `letter-inner-frame rounded-xl sm:rounded-2xl p-4 sm:p-7 relative ${eff.cls}`;
    els.readerPaper.scrollTop = 0;

    els.readerDate.innerHTML = `<span class="material-symbols-rounded text-[14px]">calendar_month</span><span>${escapeHtml(formatDisplayDate(letter.date))}</span>`;
    if (letter.mood) {
      els.readerMood.textContent = letter.mood;
      els.readerMood.classList.remove('hidden');
    } else {
      els.readerMood.classList.add('hidden');
    }

    els.readerTitle.textContent = letter.title;
    if (letter.meta?.burnAfterRead) {
      els.readerBurnBanner.classList.remove('hidden');
      els.readerBurnText.textContent = userRole === 'viviiii' ? 'Deletes after closing 🔥' : 'Deletes after reading 🔥';
    } else {
      els.readerBurnBanner.classList.add('hidden');
    }

    els.readerSalutation.textContent = letter.salutation || 'Vivi,';
    els.readerBody.className = `${font.body} whitespace-pre-wrap break-words mb-6`;
    els.readerBody.textContent = letter.body;
    els.readerClosing.textContent = letter.closing || 'Love,';
    els.readerSignatureKiss.classList.toggle('hidden', !(letter.meta?.kissStamp || style.wasKissEffect));

    if (letter.meta?.polaroid?.dataUrl) {
      els.readerPolaroidWrap.classList.remove('hidden');
      els.readerPolaroidImg.src = letter.meta.polaroid.dataUrl;
      els.readerPolaroidCaption.textContent = letter.meta.polaroid.caption || '';
    } else {
      els.readerPolaroidWrap.classList.add('hidden');
    }

    if (letter.meta?.scratch) {
      els.readerScratchWrap.classList.remove('hidden');
      els.readerScratchText.textContent = letter.meta.scratch;
      initScratchCanvas();
    } else {
      els.readerScratchWrap.classList.add('hidden');
    }

    if (letter.meta?.whisper) {
      els.readerWhisperWrap.classList.remove('hidden');
      els.readerWhisperText.textContent = letter.meta.whisper;
      els.readerWhisperBox.classList.remove('whisper-revealed');
      els.whisperProgress.style.width = '0%';
      els.whisperHintLabel.textContent = 'Hold to read';
    } else {
      els.readerWhisperWrap.classList.add('hidden');
    }

    if (letter.meta?.coupon) {
      els.readerCouponWrap.classList.remove('hidden');
      els.readerCouponText.textContent = letter.meta.coupon;
    } else {
      els.readerCouponWrap.classList.add('hidden');
    }

    els.replyInput.value = '';
    updateReaderDynamicUI(letter);
  }

  function updateReaderDynamicUI(letter) {
    const isViv = userRole === 'viviiii';
    const isBittu = userRole === 'bittu';

    renderLetterKisses(letter);
    els.readerDeleteBtn.classList.toggle('hidden', !isBittu);

    els.readerFavIcon.classList.toggle('icon-filled', Boolean(letter.isFavorite));
    els.readerFavIcon.classList.toggle('text-burgundy', Boolean(letter.isFavorite));
    els.readerFavBtn.disabled = !isViv;
    els.readerFavBtn.classList.toggle('opacity-55', !isViv);
    els.readerFavBtn.classList.toggle('cursor-default', !isViv);

    if (letter.meta?.coupon) {
      const claimed = Boolean(letter.meta?.couponClaimed);
      els.claimCouponBtn.classList.toggle('hidden', !(isViv && !claimed));
      els.couponClaimedBadge.classList.toggle('hidden', !claimed);
    }

    const reactions = letter.reactions || {};
    els.reactionBtns.forEach(btn => {
      const countEl = btn.querySelector('.reaction-count');
      if (countEl) countEl.textContent = String(reactions[btn.dataset.emoji] || 0);
      btn.disabled = !isViv;
      btn.classList.toggle('opacity-70', !isViv);
      btn.classList.toggle('cursor-default', !isViv);
    });

    const psText = letter.ps || '';
    if (psText) {
      els.psDisplay.classList.remove('hidden');
      els.psText.textContent = psText;
      els.psEditBtn.classList.toggle('hidden', !isViv);
      els.replySubmitLabel.textContent = 'Update P.S.';
    } else {
      els.psDisplay.classList.add('hidden');
      els.psEditBtn.classList.add('hidden');
      els.replySubmitLabel.textContent = 'Send P.S.';
    }
    els.replyForm.classList.toggle('hidden', !isViv);
  }

  function closeReaderModal() {
    const closingId = state.activeLetterId;
    const wasUnfolded = !els.unfoldedStage.classList.contains('hidden');
    const closingLetter = state.letters.find(l => l.id === closingId);

    clearInterval(state.countdownTimer);
    setKissMode(false);
    els.readerModal.classList.add('hidden');
    els.sealedStage.classList.add('hidden');
    els.unfoldedStage.classList.add('hidden');
    document.body.classList.remove('overflow-hidden');
    state.activeLetterId = null;
    resetDeleteConfirm();

    setCurrentActivity(userRole === 'viviiii' ? 'reading_inbox' : 'checking_sent');

    if (userRole === 'viviiii' && wasUnfolded && closingLetter?.meta?.burnAfterRead) {
      state.letters = state.letters.filter(l => l.id !== closingId);
      renderSummary();
      renderLettersGrid(true);
      triggerScreenFlash();
      soundFX.playKissSmooch();
      els.burnKissOverlay.classList.remove('hidden');
      setTimeout(() => els.burnKissOverlay.classList.add('hidden'), 1750);
      deleteLetter(closingId).catch(() => {});
    }
  }

  els.filterBtns.forEach(btn => btn.addEventListener('click', () => {
    state.filter = btn.dataset.filter;
    soundFX.playSoftClick();
    renderFilterButtons();
    renderLettersGrid(true);
  }));

  els.breakSealBtn.addEventListener('click', () => {
    const letter = state.letters.find(l => l.id === state.activeLetterId);
    if (!letter || isLetterTimeLocked(letter, userRole)) return;
    soundFX.playWaxPop();
    els.breakSealBtn.classList.add('animate-seal-break');
    setTimeout(async () => {
      els.breakSealBtn.classList.remove('animate-seal-break');
      letter.isRead = true;
      showUnfoldedStage(letter);
      renderSummary();
      renderLettersGrid(true);
      mrLoafReact('seal-broken');
      try { await updateLetter(letter.id, { isRead: true }); } catch (_) {}
    }, 420);
  });

  els.readerKissBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    setKissMode(!state.kissMode);
  });

  els.readerInnerFrame.addEventListener('click', async (e) => {
    if (!state.kissMode) return;
    if (e.target.closest('button, input, form, a, canvas, #reader-whisper-box')) return;
    const letter = state.letters.find(l => l.id === state.activeLetterId);
    if (!letter) return;

    const rect = els.readerInnerFrame.getBoundingClientRect();
    const x = Math.round(((e.clientX - rect.left) / rect.width) * 1000) / 10;
    const y = Math.round(((e.clientY - rect.top) / rect.height) * 1000) / 10;
    const rot = Math.round(Math.random() * 34 - 17);

    const kisses = Array.isArray(letter.meta?.kisses) ? [...letter.meta.kisses] : [];
    const myCount = kisses.filter(k => (userRole === 'bittu' ? k.by === 'bittu' : k.by !== 'bittu')).length;
    if (myCount >= 25) {
      const idx = kisses.findIndex(k => (userRole === 'bittu' ? k.by === 'bittu' : k.by !== 'bittu'));
      if (idx !== -1) kisses.splice(idx, 1);
    }
    kisses.push({ by: userRole, x, y, rot, ts: Date.now() });
    letter.meta = { ...(letter.meta || {}), kisses };

    soundFX.playKissSmooch();
    if (navigator.vibrate) navigator.vibrate(45);
    spawnFloatingEmoji('💋', null, { x: e.clientX, y: e.clientY });
    renderLetterKisses(letter);
    renderLettersGrid(true);
    try { await updateLetter(letter.id, { kisses }); } catch (_) {}
  });

  els.scratchCanvas.addEventListener('pointerdown', (e) => {
    scratchState.drawing = true;
    els.scratchCanvas.setPointerCapture?.(e.pointerId);
    scratchAt(e.clientX, e.clientY);
  });
  els.scratchCanvas.addEventListener('pointermove', (e) => {
    if (!scratchState.drawing) return;
    scratchAt(e.clientX, e.clientY);
  });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => {
    els.scratchCanvas.addEventListener(ev, () => { scratchState.drawing = false; });
  });

  let whisperHoldRaf = null;
  let whisperHoldStart = 0;
  function startWhisperHold(e) {
    if (e.cancelable) e.preventDefault();
    cancelAnimationFrame(whisperHoldRaf);
    whisperHoldStart = performance.now();
    soundFX.playHeartbeat();
    els.whisperHintLabel.textContent = 'Keep holding...';
    const step = (now) => {
      const pct = Math.min(100, ((now - whisperHoldStart) / 1050) * 100);
      els.whisperProgress.style.width = `${pct}%`;
      if (pct >= 100) {
        els.readerWhisperBox.classList.add('whisper-revealed');
        els.whisperHintLabel.textContent = 'Revealed';
        soundFX.playSparkle();
        return;
      }
      whisperHoldRaf = requestAnimationFrame(step);
    };
    whisperHoldRaf = requestAnimationFrame(step);
  }
  function endWhisperHold() {
    cancelAnimationFrame(whisperHoldRaf);
    els.readerWhisperBox.classList.remove('whisper-revealed');
    els.whisperProgress.style.width = '0%';
    els.whisperHintLabel.textContent = 'Hold to read';
  }
  els.readerWhisperBox.addEventListener('mousedown', startWhisperHold);
  els.readerWhisperBox.addEventListener('touchstart', startWhisperHold, { passive: false });
  ['mouseup', 'mouseleave', 'touchend', 'touchcancel'].forEach(ev => els.readerWhisperBox.addEventListener(ev, endWhisperHold));

  els.readerFavBtn.addEventListener('click', async () => {
    if (userRole !== 'viviiii') return;
    const letter = state.letters.find(l => l.id === state.activeLetterId);
    if (!letter) return;
    letter.isFavorite = !letter.isFavorite;
    updateReaderDynamicUI(letter);
    renderLettersGrid(true);
    if (letter.isFavorite) spawnFloatingEmoji('♥', els.readerFavBtn);
    try { await updateLetter(letter.id, { isFavorite: letter.isFavorite }); } catch (_) {}
  });

  els.claimCouponBtn.addEventListener('click', async () => {
    if (userRole !== 'viviiii') return;
    const letter = state.letters.find(l => l.id === state.activeLetterId);
    if (!letter) return;
    letter.meta = { ...(letter.meta || {}), couponClaimed: true };
    soundFX.playSparkle();
    updateReaderDynamicUI(letter);
    renderLettersGrid(true);
    showToast('Claimed');
    mrLoafReact('coupon-claimed');
    try { await updateLetter(letter.id, { couponClaimed: true }); } catch (_) {}
  });

  els.reactionBtns.forEach(btn => btn.addEventListener('click', async () => {
    if (userRole !== 'viviiii') return;
    const letter = state.letters.find(l => l.id === state.activeLetterId);
    if (!letter) return;
    const em = btn.dataset.emoji;
    letter.reactions = letter.reactions || { '💋': 0, '🥰': 0, '🥹': 0, '❤️‍🔥': 0, '🌹': 0 };
    letter.reactions[em] = (letter.reactions[em] || 0) + 1;
    spawnFloatingEmoji(em, btn);
    updateReaderDynamicUI(letter);
    renderLettersGrid(true);
    try { await updateLetter(letter.id, { reactions: letter.reactions }); } catch (_) {}
  }));

  els.psEditBtn.addEventListener('click', () => {
    if (userRole !== 'viviiii') return;
    const letter = state.letters.find(l => l.id === state.activeLetterId);
    if (!letter?.ps) return;
    els.replyInput.value = letter.ps;
    els.replyInput.focus();
  });

  els.replyInput.addEventListener('input', () => {
    if (userRole !== 'viviiii') return;
    setCurrentActivity('replying');
    clearTimeout(psTypingTimer);
    psTypingTimer = setTimeout(() => {
      if (state.activeLetterId) setCurrentActivity('reading');
    }, 4000);
  });

  els.replyForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (userRole !== 'viviiii' || state.isSavingPS) return;
    const letter = state.letters.find(l => l.id === state.activeLetterId);
    const text = els.replyInput.value.trim();
    if (!letter || !text) return;

    state.isSavingPS = true;
    els.replySubmitBtn.disabled = true;
    const prevPs = letter.ps;
    letter.ps = text;
    els.replyInput.value = '';
    updateReaderDynamicUI(letter);
    renderLettersGrid(true);

    try {
      await updateLetter(letter.id, { ps: text });
      soundFX.playSparkle();
      showToast('P.S. saved');
    } catch (_) {
      letter.ps = prevPs;
      els.replyInput.value = text;
      updateReaderDynamicUI(letter);
      showToast('Could not save');
    } finally {
      state.isSavingPS = false;
      els.replySubmitBtn.disabled = false;
    }
  });

  els.readerDeleteBtn.addEventListener('click', async () => {
    if (userRole !== 'bittu') return;
    const letter = state.letters.find(l => l.id === state.activeLetterId);
    if (!letter) return;
    if (!state.deleteArmed) {
      state.deleteArmed = true;
      els.readerDeleteLabel.classList.remove('hidden');
      els.readerDeleteBtn.classList.add('bg-burgundy', 'text-cream');
      return;
    }
    const idToDelete = letter.id;
    try {
      await deleteLetter(idToDelete);
      state.letters = state.letters.filter(l => l.id !== idToDelete);
      closeReaderModal();
      renderSummary();
      renderLettersGrid(true);
      showToast('Deleted');
    } catch (_) {
      showToast('Could not delete');
      resetDeleteConfirm();
    }
  });

  els.closeSealedBtn.addEventListener('click', closeReaderModal);
  els.closeReaderBtn.addEventListener('click', closeReaderModal);
  els.readerBackdrop.addEventListener('click', closeReaderModal);

  els.readerModal.addEventListener('wheel', (e) => {
    if (els.unfoldedStage.classList.contains('hidden')) return;
    if (e.target.closest('#reader-paper')) return;
    els.readerPaper.scrollTop += e.deltaY;
  }, { passive: true });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !els.readerModal.classList.contains('hidden')) {
      closeReaderModal();
    }
  });

  renderFilterButtons();

  function applyState(data) {
    if (state.isSavingPS) return;
    state.letters = data.letters || [];
    renderSummary();
    renderLettersGrid();

    if (state.activeLetterId && !els.readerModal.classList.contains('hidden')) {
      const active = state.letters.find(l => l.id === state.activeLetterId);
      if (active) updateReaderDynamicUI(active);
    }

    if (userRole === 'viviiii' && !state.didInitialScroll) {
      state.didInitialScroll = true;
      if (state.letters.some(l => !l.isRead) && document.documentElement.scrollHeight > window.innerHeight + 60) {
        setTimeout(() => window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' }), 180);
      }
    }
  }

  return { applyState };
}
