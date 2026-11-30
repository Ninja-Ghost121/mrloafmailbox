import {
  LETTER_EFFECTS,
  LETTER_FONTS,
  PAPER_THEMES,
  TEXTURE_CLASSES,
  escapeHtml,
  formatDisplayDate,
  parsePaperStyle,
  renderHeartWaxSealSVG,
} from './config.js';
import { soundFX } from './audio.js';
import { requireAuth } from './auth.js';
import { deleteLetter, fetchVaultState, insertLetter, updateLetter } from './storage.js';
import {
  mountSharedShell,
  processIncomingPulse,
  setCatMailState,
  setCurrentActivity,
  showToast,
  spawnFloatingEmoji,
  spawnRomanticBurst,
  triggerScreenFlash,
  updateChatBadge,
  updatePartnerPresenceUI,
} from './shell.js';

const role = await requireAuth(['viviiii', 'bittu']);
if (role) {
  mountSharedShell({ role, activePage: 'letters', showCat: true });
  initLettersPage(role);
}

function isLetterTimeLocked(letter, userRole) {
  return Boolean(letter?.meta?.unlockAt && Date.now() < letter.meta.unlockAt && userRole === 'viviiii');
}

function formatCountdown(unlockAt) {
  const diff = Math.max(0, unlockAt - Date.now());
  const hrs = Math.floor(diff / 3600000);
  const mins = Math.floor((diff % 3600000) / 60000);
  if (hrs >= 24) return `${Math.floor(hrs / 24)}d ${hrs % 24}h`;
  if (hrs > 0) return `${hrs}h ${mins}m`;
  return `${Math.max(1, mins)}m`;
}

function initLettersPage(userRole) {
  const state = {
    letters: [],
    filter: 'all',
    activeLetterId: null,
    deleteArmed: false,
    isSavingPS: false,
    kissMode: false,
    lastLettersSignature: '',
    didInitialScroll: false,
  };

  let psTypingTimer = null;

  const els = {
    mailboxHeadline: document.getElementById('mailbox-headline'),
    mailboxSubline: document.getElementById('mailbox-subline'),
    filterBtns: document.querySelectorAll('.filter-btn'),
    lettersGrid: document.getElementById('letters-grid'),
    emptyState: document.getElementById('empty-state'),

    readerModal: document.getElementById('reader-modal'),
    readerBackdrop: document.getElementById('reader-backdrop'),
    sealedStage: document.getElementById('sealed-stage'),
    closeSealedBtn: document.getElementById('close-sealed-btn'),
    sealedDate: document.getElementById('sealed-date'),
    sealedTitle: document.getElementById('sealed-title'),
    breakSealBtn: document.getElementById('break-seal-btn'),
    breakSealSvg: document.getElementById('break-seal-svg'),
    readerPaper: document.getElementById('reader-paper'),
    readerShimmerOverlay: document.getElementById('reader-shimmer-overlay'),
    readerInnerFrame: document.getElementById('reader-inner-frame'),
    readerKissLayer: document.getElementById('reader-kiss-layer'),
    readerKissModeBtn: document.getElementById('reader-kiss-mode-btn'),
    readerKissCount: document.getElementById('reader-kiss-count'),
    kissModeBanner: document.getElementById('kiss-mode-banner'),
    kissModeDoneBtn: document.getElementById('kiss-mode-done-btn'),
    burnFlameVeil: document.getElementById('burn-flame-veil'),
    readerDate: document.getElementById('reader-date'),
    readerMood: document.getElementById('reader-mood'),
    readerFavBtn: document.getElementById('reader-fav-btn'),
    readerFavIcon: document.getElementById('reader-fav-icon'),
    readerDeleteBtn: document.getElementById('reader-delete-btn'),
    readerDeleteLabel: document.getElementById('reader-delete-label'),
    closeReaderBtn: document.getElementById('close-reader-btn'),
    readerBurnBanner: document.getElementById('reader-burn-banner'),
    readerSalutation: document.getElementById('reader-salutation'),
    readerTitle: document.getElementById('reader-title'),
    readerBody: document.getElementById('reader-body'),
    readerPolaroidWrap: document.getElementById('reader-polaroid-wrap'),
    readerPolaroidImg: document.getElementById('reader-polaroid-img'),
    readerPolaroidCaption: document.getElementById('reader-polaroid-caption'),
    readerWhisperWrap: document.getElementById('reader-whisper-wrap'),
    whisperHoldBox: document.getElementById('whisper-hold-box'),
    whisperProgress: document.getElementById('whisper-progress'),
    whisperHint: document.getElementById('whisper-hint'),
    readerWhisperText: document.getElementById('reader-whisper-text'),
    readerCouponWrap: document.getElementById('reader-coupon-wrap'),
    readerCouponText: document.getElementById('reader-coupon-text'),
    claimCouponBtn: document.getElementById('claim-coupon-btn'),
    couponClaimedBadge: document.getElementById('coupon-claimed-badge'),
    readerScratchWrap: document.getElementById('reader-scratch-wrap'),
    readerScratchText: document.getElementById('reader-scratch-text'),
    scratchBox: document.getElementById('scratch-box'),
    scratchCanvas: document.getElementById('scratch-canvas'),
    readerClosing: document.getElementById('reader-closing'),
    readerKissStamp: document.getElementById('reader-kiss-stamp'),
    reactionBtns: document.querySelectorAll('.reaction-btn'),
    psDisplay: document.getElementById('ps-display'),
    psText: document.getElementById('ps-text'),
    psEditBtn: document.getElementById('ps-edit-btn'),
    replyForm: document.getElementById('reply-form'),
    replyInput: document.getElementById('reply-input'),
    replySubmitBtn: document.getElementById('reply-submit-btn'),
    replySubmitLabel: document.getElementById('reply-submit-label'),
    burnKissOverlay: document.getElementById('burn-kiss-overlay'),
    burnKissMark: document.getElementById('burn-kiss-mark'),
  };

  if (els.mailboxHeadline) {
    els.mailboxHeadline.textContent = userRole === 'viviiii' ? 'Letters for You' : 'Sent Letters';
  }

  function renderSummary() {
    const total = state.letters.length;
    const unread = state.letters.filter(l => !l.isRead).length;
    els.mailboxSubline.textContent = unread > 0
      ? `${total} letter${total === 1 ? '' : 's'} • ${unread} sealed`
      : `${total} letter${total === 1 ? '' : 's'}`;
    setCatMailState(userRole === 'viviiii' && unread > 0);
  }

  function computeSignature(ordered) {
    return `${state.filter}|` + ordered.map(l => [
      l.id,
      l.isRead ? 1 : 0,
      l.isFavorite ? 1 : 0,
      l.title,
      l.body.slice(0, 60),
      l.paper,
      l.seal,
      l.ps || '',
      l.meta?.couponClaimed ? 1 : 0,
      l.meta?.kisses?.length || 0,
      isLetterTimeLocked(l, userRole) ? 1 : 0,
    ].join(':')).join('|');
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
    const isFirstBuild = state.lastLettersSignature === '';
    state.lastLettersSignature = sig;

    if (!ordered.length) {
      els.lettersGrid.innerHTML = '';
      els.emptyState.classList.remove('hidden');
      return;
    }
    els.emptyState.classList.add('hidden');
    els.lettersGrid.innerHTML = '';

    let dividerInserted = false;
    ordered.forEach((letter, idx) => {
      if (userRole === 'viviiii' && !dividerInserted && !letter.isRead && readLetters.length > 0) {
        dividerInserted = true;
        const div = document.createElement('div');
        div.className = 'col-span-full flex items-center gap-3 py-1';
        div.innerHTML = `
          <div class="h-px flex-1 bg-gold/25"></div>
          <span class="px-3 py-0.5 rounded-full ui-soft border text-[10px] font-semibold uppercase tracking-[0.18em] ui-muted">Sealed</span>
          <div class="h-px flex-1 bg-gold/25"></div>
        `;
        els.lettersGrid.appendChild(div);
      }

      const style = parsePaperStyle(letter.paper);
      const theme = PAPER_THEMES[style.color];
      const tex = TEXTURE_CLASSES[style.texture];
      const font = LETTER_FONTS[style.font];
      const effect = LETTER_EFFECTS[style.effect];
      const locked = isLetterTimeLocked(letter, userRole);

      const card = document.createElement('div');
      if (isFirstBuild) card.style.animationDelay = `${Math.min(idx * 35, 220)}ms`;

      if (!letter.isRead && userRole === 'viviiii') {
        card.className = `letter-card ${isFirstBuild ? 'card-enter-once ' : ''}cursor-pointer relative overflow-hidden rounded-3xl border border-gold/40 bg-gradient-to-br from-[#230D14] via-[#1A0910] to-[#2C101A] text-cream px-5 py-8 sm:px-6 sm:py-10 shadow-lg flex flex-col items-center justify-center text-center gap-4 min-h-[185px] sm:min-h-[215px]`;
        card.innerHTML = `
          ${renderHeartWaxSealSVG(letter.seal, 'w-16 h-16 sm:w-20 sm:h-20')}
          <div class="space-y-1 max-w-[92%]">
            <h3 class="font-display italic text-xl sm:text-2xl font-medium text-cream leading-snug">${escapeHtml(letter.title)}</h3>
            ${locked ? `<p class="text-[11px] text-gold/85">Opens in ${formatCountdown(letter.meta.unlockAt)}</p>` : ''}
          </div>
        `;
      } else {
        const metaNotes = [];
        if (letter.ps) metaNotes.push('P.S.');
        if (letter.meta?.polaroid?.dataUrl) metaNotes.push('Photo');
        if (letter.meta?.coupon) metaNotes.push(letter.meta.couponClaimed ? 'Claimed' : 'Promise');
        if (letter.meta?.burnAfterRead) metaNotes.push('Burns');

        const paperContrast = theme.dark ? 'paper-dark' : 'paper-light';
        card.className = `letter-card ${isFirstBuild ? 'card-enter-once ' : ''}cursor-pointer relative overflow-hidden rounded-3xl border border-gold/35 p-6 shadow-md flex flex-col justify-between gap-4 ${theme.classes} ${tex.cls} ${effect.cls} ${paperContrast}`;
        card.innerHTML = `
          ${style.effect === 'shimmer' ? '<div class="effect-shimmer-overlay"></div>' : ''}
          <div class="relative z-10 space-y-2.5">
            <div class="flex items-center justify-between gap-2 text-[11px] opacity-75 font-medium">
              <span>${formatDisplayDate(letter.date)}</span>
              <span class="flex items-center gap-1.5">
                ${letter.isFavorite ? '<span class="material-symbols-rounded icon-filled text-[15px] paper-accent">favorite</span>' : ''}
                ${!letter.isRead ? '<span class="px-2 py-0.5 rounded-full bg-burgundy text-cream text-[9px] uppercase tracking-wider">Sealed</span>' : ''}
              </span>
            </div>
            <h3 class="font-display text-xl font-semibold leading-snug">${escapeHtml(letter.title)}</h3>
            <p class="${font.cls} text-base opacity-85 line-clamp-3">${escapeHtml(letter.body)}</p>
          </div>
          <div class="relative z-10 flex items-center justify-between gap-2 pt-3 border-t paper-border text-[11px] opacity-80">
            <span class="truncate">${escapeHtml(letter.mood)}</span>
            ${metaNotes.length ? `<span class="truncate text-[10px] font-medium opacity-75">${metaNotes.join(' · ')}</span>` : ''}
          </div>
        `;
      }

      card.addEventListener('click', () => {
        if (locked) {
          soundFX.playSoftClick();
          showToast(`Opens in ${formatCountdown(letter.meta.unlockAt)}`);
          return;
        }
        openLetterModal(letter.id);
      });
      els.lettersGrid.appendChild(card);
    });
  }

  function openLetterModal(id) {
    const letter = state.letters.find(l => l.id === id);
    if (!letter) return;
    state.activeLetterId = id;
    state.deleteArmed = false;
    els.readerDeleteLabel.classList.add('hidden');
    els.readerDeleteBtn.classList.remove('bg-burgundy', 'text-cream', 'border-burgundy');
    els.readerModal.classList.remove('hidden');

    if (!letter.isRead && userRole === 'viviiii') {
      els.sealedStage.classList.remove('hidden');
      els.readerPaper.classList.add('hidden');
      els.sealedDate.textContent = formatDisplayDate(letter.date);
      els.sealedTitle.textContent = letter.title;
      els.breakSealSvg.innerHTML = renderHeartWaxSealSVG(letter.seal, 'w-28 h-28');
      setCurrentActivity('opening');
    } else {
      showUnfoldedLetter(letter);
    }
  }

  function showUnfoldedLetter(letter) {
    els.sealedStage.classList.add('hidden');
    els.readerPaper.classList.remove('hidden', 'paper-burning');
    els.burnFlameVeil.classList.add('hidden');
    els.burnFlameVeil.classList.remove('burn-veil-active');
    setCurrentActivity('reading');

    const style = parsePaperStyle(letter.paper);
    const theme = PAPER_THEMES[style.color];
    const tex = TEXTURE_CLASSES[style.texture];
    const font = LETTER_FONTS[style.font];
    const effect = LETTER_EFFECTS[style.effect];
    const paperContrast = theme.dark ? 'paper-dark' : 'paper-light';

    els.readerPaper.className = `relative z-10 w-full max-w-3xl max-h-[92dvh] sm:max-h-[88vh] rounded-3xl border border-gold/40 shadow-2xl p-2.5 sm:p-6 animate-unfold ${theme.classes} ${tex.cls} ${effect.cls} ${paperContrast}`;
    els.readerShimmerOverlay.classList.toggle('hidden', style.effect !== 'shimmer');
    els.readerDate.textContent = formatDisplayDate(letter.date);
    els.readerMood.textContent = letter.mood;
    els.readerSalutation.textContent = letter.salutation;
    els.readerTitle.textContent = letter.title;
    els.readerBody.className = `whitespace-pre-wrap break-words text-base sm:text-xl leading-relaxed mb-7 ${font.cls}`;
    els.readerBody.textContent = letter.body;
    els.readerClosing.textContent = letter.closing;

    els.readerDeleteBtn.classList.toggle('hidden', userRole !== 'bittu');
    els.readerBurnBanner.classList.toggle('hidden', !letter.meta?.burnAfterRead);
    els.readerKissStamp.classList.toggle('hidden', style.effect !== 'kiss');

    if (letter.meta?.polaroid?.dataUrl) {
      els.readerPolaroidWrap.classList.remove('hidden');
      els.readerPolaroidImg.src = letter.meta.polaroid.dataUrl;
      els.readerPolaroidCaption.textContent = letter.meta.polaroid.caption || '';
    } else {
      els.readerPolaroidWrap.classList.add('hidden');
    }

    if (letter.meta?.whisper) {
      els.readerWhisperWrap.classList.remove('hidden');
      els.readerWhisperText.textContent = letter.meta.whisper;
      els.readerWhisperText.classList.add('blur-md');
      els.whisperProgress.style.width = '0%';
      els.whisperHint.textContent = 'Press and hold';
    } else {
      els.readerWhisperWrap.classList.add('hidden');
    }

    if (letter.meta?.scratch) {
      els.readerScratchWrap.classList.remove('hidden');
      els.readerScratchText.textContent = letter.meta.scratch;
      setTimeout(() => initScratchCard(), 350);
    } else {
      els.readerScratchWrap.classList.add('hidden');
    }

    setKissMode(false);
    els.replyInput.value = '';
    els.readerKissLayer.dataset.sig = '';
    updateReaderDynamicUI(letter);
  }

  function setKissMode(active) {
    state.kissMode = active;
    els.readerPaper.classList.toggle('kiss-mode-active', active);
    els.kissModeBanner.classList.toggle('hidden', !active);
    els.readerKissModeBtn.classList.toggle('bg-burgundy', active);
    els.readerKissModeBtn.classList.toggle('text-cream', active);
  }

  function renderLetterKisses(letter, animateLast = false) {
    if (!els.readerKissLayer) return;
    const kisses = Array.isArray(letter?.meta?.kisses) ? letter.meta.kisses : [];
    const bittuCount = kisses.filter(k => k.by === 'bittu').length;
    const vivCount = kisses.filter(k => k.by !== 'bittu').length;

    const parts = [];
    if (bittuCount > 0) parts.push(`B ${bittuCount}`);
    if (vivCount > 0) parts.push(`V ${vivCount}`);
    els.readerKissCount.textContent = parts.join(' · ');

    const sig = JSON.stringify(kisses);
    if (!animateLast && els.readerKissLayer.dataset.sig === sig) return;
    els.readerKissLayer.dataset.sig = sig;
    els.readerKissLayer.innerHTML = '';

    kisses.forEach((k, idx) => {
      const wrap = document.createElement('div');
      const isNewest = animateLast && idx === kisses.length - 1;
      const isBittu = k.by === 'bittu';
      wrap.className = `letter-kiss-mark ${isNewest ? 'letter-kiss-pop' : ''}`;
      wrap.style.left = `${k.x}%`;
      wrap.style.top = `${k.y}%`;
      wrap.style.setProperty('--krot', `${k.rot || -10}deg`);
      wrap.innerHTML = `
        <svg viewBox="0 0 110 70" class="w-14 sm:w-16 h-auto">
          <path d="M11 34 C 22 18, 38 10, 48 18 C 52.5 21.5, 57.5 21.5, 62 18 C 72 10, 88 18, 99 34 C 86 30, 73 33, 55 31 C 37 33, 24 30, 11 34 Z" fill="${isBittu ? '#8B1E32' : '#B91C3C'}" />
          <path d="M14 38 C 29 36, 42 39, 55 38 C 68 39, 81 36, 96 38 C 87 57, 71 63, 55 62 C 39 63, 23 57, 14 38 Z" fill="${isBittu ? '#9F1239' : '#C81E42'}" />
        </svg>
      `;
      els.readerKissLayer.appendChild(wrap);
    });
  }

  function updateReaderDynamicUI(letter) {
    const isViv = userRole === 'viviiii';
    renderLetterKisses(letter, false);

    els.readerFavIcon.classList.toggle('icon-filled', letter.isFavorite);
    els.readerFavIcon.classList.toggle('paper-accent', letter.isFavorite);
    els.readerFavBtn.disabled = !isViv;
    els.readerFavBtn.classList.toggle('cursor-default', !isViv);
    els.readerFavBtn.classList.toggle('opacity-60', !isViv && !letter.isFavorite);

    if (letter.meta?.coupon) {
      els.readerCouponWrap.classList.remove('hidden');
      els.readerCouponText.textContent = letter.meta.coupon;
      const claimed = Boolean(letter.meta.couponClaimed);
      els.claimCouponBtn.classList.toggle('hidden', claimed || !isViv);
      els.couponClaimedBadge.classList.toggle('hidden', !claimed);
    } else {
      els.readerCouponWrap.classList.add('hidden');
    }

    els.reactionBtns.forEach(btn => {
      const count = Number(letter.reactions?.[btn.dataset.emoji] || 0);
      btn.querySelector('.reaction-count').textContent = count;
      btn.disabled = !isViv;
      btn.classList.toggle('cursor-default', !isViv);
      btn.classList.toggle('opacity-70', !isViv && count === 0);
      btn.classList.toggle('bg-burgundy/20', count > 0);
    });

    if (letter.ps) {
      els.psDisplay.classList.remove('hidden');
      els.psText.textContent = letter.ps;
      els.psEditBtn.classList.toggle('hidden', !isViv);
      els.replySubmitLabel.textContent = 'Update P.S.';
    } else {
      els.psDisplay.classList.add('hidden');
      els.replySubmitLabel.textContent = 'Send P.S.';
    }
    els.replyForm.classList.toggle('hidden', !isViv);
  }

  function showLingeringKissMark() {
    els.burnKissOverlay.classList.remove('hidden');
    els.burnKissMark.classList.remove('kiss-linger-anim');
    void els.burnKissMark.offsetWidth;
    els.burnKissMark.classList.add('kiss-linger-anim');
    soundFX.playKissSmooch();
    triggerScreenFlash('rgba(143, 22, 43, 0.34)');
    setTimeout(() => els.burnKissOverlay.classList.add('hidden'), 4050);
  }

  function finalizeCloseReaderModal() {
    state.activeLetterId = null;
    setKissMode(false);
    els.readerModal.classList.add('hidden');
    els.sealedStage.classList.add('hidden');
    els.readerPaper.classList.add('hidden');
    els.readerPaper.classList.remove('paper-burning');
    els.burnFlameVeil.classList.add('hidden');
    els.burnFlameVeil.classList.remove('burn-veil-active');
    setCurrentActivity(userRole === 'viviiii' ? 'inbox' : 'sent');
  }

  function closeReaderModal() {
    const letter = state.letters.find(l => l.id === state.activeLetterId);
    const shouldBurn = Boolean(
      letter &&
      letter.meta?.burnAfterRead &&
      userRole === 'viviiii' &&
      !els.readerPaper.classList.contains('hidden')
    );

    if (shouldBurn) {
      if (els.readerPaper.classList.contains('paper-burning')) return;
      soundFX.playBurnCrackle();
      els.burnFlameVeil.classList.remove('hidden');
      els.burnFlameVeil.classList.add('burn-veil-active');
      els.readerPaper.classList.add('paper-burning');
      spawnRomanticBurst(els.readerPaper, ['🔥', '✨'], 10);

      const idToBurn = letter.id;
      setTimeout(async () => {
        try { await deleteLetter(idToBurn); } catch (_) {}
        state.letters = state.letters.filter(l => l.id !== idToBurn);
        finalizeCloseReaderModal();
        renderSummary();
        renderLettersGrid(true);
        showLingeringKissMark();
      }, 1450);
      return;
    }

    finalizeCloseReaderModal();
  }

  /* Scratch Card */
  let scratchMouseUpBound = false;
  let activeScratchStop = null;

  function initScratchCard() {
    const canvas = els.scratchCanvas;
    const box = els.scratchBox;
    if (!canvas || !box) return;
    const w = box.clientWidth;
    const h = box.clientHeight;
    if (!w || !h) return;

    canvas.width = w;
    canvas.height = h;
    canvas.style.opacity = '1';
    canvas.style.pointerEvents = 'auto';

    const ctx = canvas.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#5E1B28');
    grad.addColorStop(0.5, '#C49A60');
    grad.addColorStop(1, '#3D101B');
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 1;
    for (let x = -h; x < w + h; x += 16) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + h, h);
      ctx.stroke();
    }

    ctx.fillStyle = 'rgba(250, 244, 238, 0.92)';
    ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('RUB GENTLY TO REVEAL', w / 2, h / 2);

    let scratching = false;
    let cleared = false;
    let strokeCount = 0;

    const getPos = (e) => {
      const r = canvas.getBoundingClientRect();
      const pt = e.touches ? e.touches[0] : e;
      return { x: ((pt.clientX - r.left) / r.width) * w, y: ((pt.clientY - r.top) / r.height) * h };
    };

    const scratchAt = (e) => {
      if (!scratching || cleared) return;
      if (e.cancelable) e.preventDefault();
      const { x, y } = getPos(e);
      ctx.globalCompositeOperation = 'destination-out';
      ctx.beginPath();
      ctx.arc(x, y, 24, 0, Math.PI * 2);
      ctx.fill();
      strokeCount += 1;

      if (strokeCount % 10 === 0) {
        const pixels = ctx.getImageData(0, 0, w, h).data;
        let transparent = 0;
        let sampled = 0;
        for (let i = 3; i < pixels.length; i += 32) {
          sampled += 1;
          if (pixels[i] === 0) transparent += 1;
        }
        if (sampled > 0 && transparent / sampled > 0.44) {
          cleared = true;
          canvas.style.opacity = '0';
          canvas.style.pointerEvents = 'none';
          soundFX.playKissSmooch();
          spawnRomanticBurst(canvas, ['💋', '♥'], 10);
        }
      }
    };

    activeScratchStop = () => { scratching = false; };
    if (!scratchMouseUpBound) {
      scratchMouseUpBound = true;
      window.addEventListener('mouseup', () => { if (activeScratchStop) activeScratchStop(); }, { passive: true });
    }

    canvas.onmousedown = (e) => { scratching = true; scratchAt(e); };
    canvas.onmousemove = scratchAt;
    canvas.ontouchstart = (e) => { scratching = true; scratchAt(e); };
    canvas.ontouchmove = scratchAt;
    canvas.ontouchend = () => { scratching = false; };
  }

  /* Hold to Reveal */
  let whisperTimer = null;
  let whisperPct = 0;
  function startWhisperHold(e) {
    if (e.cancelable) e.preventDefault();
    clearInterval(whisperTimer);
    whisperPct = 0;
    els.whisperHint.textContent = 'Keep holding...';
    soundFX.playHeartbeat();
    whisperTimer = setInterval(() => {
      whisperPct += 10;
      els.whisperProgress.style.width = `${Math.min(100, whisperPct)}%`;
      if (whisperPct >= 100) {
        clearInterval(whisperTimer);
        els.readerWhisperText.classList.remove('blur-md');
        els.whisperHint.textContent = 'Revealed';
        soundFX.playSparkle();
        if (navigator.vibrate) navigator.vibrate(45);
      }
    }, 65);
  }
  function endWhisperHold() {
    clearInterval(whisperTimer);
    whisperPct = 0;
    els.whisperProgress.style.width = '0%';
    els.readerWhisperText.classList.add('blur-md');
    els.whisperHint.textContent = 'Press and hold';
  }

  /* Events */
  els.filterBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      state.filter = btn.dataset.filter;
      soundFX.playSoftClick();
      els.filterBtns.forEach(b => {
        const active = b === btn;
        b.classList.toggle('bg-burgundy', active);
        b.classList.toggle('text-cream', active);
        b.classList.toggle('border-burgundy', active);
        b.classList.toggle('ui-soft', !active);
        b.classList.toggle('ui-muted', !active);
      });
      renderLettersGrid(true);
    });
  });

  els.breakSealBtn.addEventListener('click', async () => {
    const letter = state.letters.find(l => l.id === state.activeLetterId);
    if (!letter) return;
    soundFX.playWaxPop();
    setTimeout(() => soundFX.playPaperRustle(), 110);
    spawnRomanticBurst(els.breakSealBtn, ['♥', '💋'], 10);

    letter.isRead = true;
    showUnfoldedLetter(letter);
    renderSummary();
    renderLettersGrid(true);
    try { await updateLetter(letter.id, { isRead: true }); } catch (_) {}
  });

  els.readerFavBtn.addEventListener('click', async () => {
    if (userRole !== 'viviiii') return;
    const letter = state.letters.find(l => l.id === state.activeLetterId);
    if (!letter) return;
    letter.isFavorite = !letter.isFavorite;
    if (letter.isFavorite) {
      soundFX.playSparkle();
      spawnRomanticBurst(els.readerFavBtn, ['♥'], 6);
    } else {
      soundFX.playSoftClick();
    }
    updateReaderDynamicUI(letter);
    renderLettersGrid(true);
    try { await updateLetter(letter.id, { isFavorite: letter.isFavorite }); } catch (_) {}
  });

  els.claimCouponBtn.addEventListener('click', async () => {
    if (userRole !== 'viviiii') return;
    const letter = state.letters.find(l => l.id === state.activeLetterId);
    if (!letter) return;
    letter.meta = { ...(letter.meta || {}), couponClaimed: true };
    soundFX.playKissSmooch();
    triggerScreenFlash('rgba(143, 22, 43, 0.24)');
    spawnRomanticBurst(els.claimCouponBtn, ['💋', '♥'], 10);
    updateReaderDynamicUI(letter);
    renderLettersGrid(true);
    showToast('Claimed');
    try { await updateLetter(letter.id, { couponClaimed: true }); } catch (_) {}
  });

  els.reactionBtns.forEach(btn => {
    btn.addEventListener('click', async () => {
      if (userRole !== 'viviiii') return;
      const letter = state.letters.find(l => l.id === state.activeLetterId);
      if (!letter) return;
      const emoji = btn.dataset.emoji;
      letter.reactions = { ...(letter.reactions || {}), [emoji]: Number(letter.reactions?.[emoji] || 0) + 1 };
      soundFX.playSparkle();
      spawnFloatingEmoji(emoji, btn);
      updateReaderDynamicUI(letter);
      try { await updateLetter(letter.id, { reactions: letter.reactions }); } catch (_) {}
    });
  });

  els.whisperHoldBox.addEventListener('mousedown', startWhisperHold);
  els.whisperHoldBox.addEventListener('touchstart', startWhisperHold, { passive: false });
  ['mouseup', 'mouseleave', 'touchend', 'touchcancel'].forEach(evt => {
    els.whisperHoldBox.addEventListener(evt, endWhisperHold);
  });

  els.replyInput.addEventListener('input', () => {
    if (userRole !== 'viviiii') return;
    setCurrentActivity('typing_ps');
    clearTimeout(psTypingTimer);
    psTypingTimer = setTimeout(() => {
      if (state.activeLetterId) setCurrentActivity('reading');
    }, 4000);
  });

  els.psEditBtn.addEventListener('click', () => {
    if (userRole !== 'viviiii') return;
    const letter = state.letters.find(l => l.id === state.activeLetterId);
    if (!letter) return;
    els.replyInput.value = letter.ps || '';
    els.replyInput.focus();
  });

  els.replyForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (userRole !== 'viviiii') return;
    const letter = state.letters.find(l => l.id === state.activeLetterId);
    const text = els.replyInput.value.trim();
    if (!letter || !text || state.isSavingPS) return;

    state.isSavingPS = true;
    els.replySubmitBtn.disabled = true;
    letter.ps = text;
    els.replyInput.value = '';
    soundFX.playKissSmooch();
    spawnFloatingEmoji('♥', els.replySubmitBtn);
    updateReaderDynamicUI(letter);
    renderLettersGrid(true);

    try {
      await updateLetter(letter.id, { ps: text });
      showToast('P.S. saved');
    } catch (_) {
      showToast('Could not save P.S.');
    } finally {
      state.isSavingPS = false;
      els.replySubmitBtn.disabled = false;
    }
  });

  els.closeSealedBtn.addEventListener('click', closeReaderModal);
  els.closeReaderBtn.addEventListener('click', closeReaderModal);
  els.readerBackdrop.addEventListener('click', closeReaderModal);

  els.readerKissModeBtn.addEventListener('click', () => {
    soundFX.playSoftClick();
    setKissMode(!state.kissMode);
  });
  els.kissModeDoneBtn.addEventListener('click', () => setKissMode(false));

  els.readerInnerFrame.addEventListener('click', async (e) => {
    if (!state.kissMode) return;
    if (e.target.closest('button, input, textarea, form, canvas, #whisper-hold-box')) return;
    const letter = state.letters.find(l => l.id === state.activeLetterId);
    if (!letter) return;

    const rect = els.readerInnerFrame.getBoundingClientRect();
    const x = Math.max(6, Math.min(94, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(6, Math.min(94, ((e.clientY - rect.top) / rect.height) * 100));
    const rot = Math.round((Math.random() - 0.5) * 34);

    const kisses = Array.isArray(letter.meta?.kisses) ? [...letter.meta.kisses] : [];
    const myKissesCount = kisses.filter(k => (userRole === 'bittu' ? k.by === 'bittu' : k.by !== 'bittu')).length;
    if (myKissesCount >= 25) {
      const firstIdx = kisses.findIndex(k => (userRole === 'bittu' ? k.by === 'bittu' : k.by !== 'bittu'));
      if (firstIdx !== -1) kisses.splice(firstIdx, 1);
    }
    kisses.push({ x: Number(x.toFixed(1)), y: Number(y.toFixed(1)), rot, by: userRole });
    letter.meta = { ...(letter.meta || {}), kisses };

    soundFX.playKissSmooch();
    if (navigator.vibrate) navigator.vibrate(35);
    spawnFloatingEmoji('💋', null);
    renderLetterKisses(letter, true);
    renderLettersGrid(true);
    try { await updateLetter(letter.id, { kisses }); } catch (_) {}
  });

  els.readerDeleteBtn.addEventListener('click', async () => {
    if (userRole !== 'bittu') return;
    const letter = state.letters.find(l => l.id === state.activeLetterId);
    if (!letter) return;

    if (!state.deleteArmed) {
      state.deleteArmed = true;
      els.readerDeleteLabel.classList.remove('hidden');
      els.readerDeleteBtn.classList.add('bg-burgundy', 'text-cream', 'border-burgundy');
      return;
    }

    const idToDelete = letter.id;
    try {
      await deleteLetter(idToDelete);
      state.letters = state.letters.filter(l => l.id !== idToDelete);
      finalizeCloseReaderModal();
      renderSummary();
      renderLettersGrid(true);
      showToast('Deleted');
    } catch (_) {
      showToast('Could not delete');
    }
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !els.readerModal.classList.contains('hidden')) {
      closeReaderModal();
    }
  });

  let lastErrMsg = '';
  let didLocalMigrate = false;

  async function recoverUnsyncedLocalLetters(serverLetters) {
    if (didLocalMigrate) return serverLetters;
    didLocalMigrate = true;
    try {
      const raw = localStorage.getItem('mailbox_letters_v2');
      if (!raw) return serverLetters;
      const localList = JSON.parse(raw);
      if (!Array.isArray(localList)) return serverLetters;

      const serverIds = new Set(serverLetters.map(l => l.id));
      const missing = localList.filter(l => l && l.id && !String(l.id).startsWith('starter-') && !serverIds.has(l.id));
      if (!missing.length) return serverLetters;

      if (userRole === 'bittu' && !localStorage.getItem('mr_loaf_local_migrated_v1')) {
        let syncedCount = 0;
        for (const ltr of missing) {
          try {
            await insertLetter(ltr);
            syncedCount += 1;
          } catch (_) {}
        }
        if (syncedCount > 0) {
          localStorage.setItem('mr_loaf_local_migrated_v1', '1');
          showToast(`Recovered ${syncedCount} local letter${syncedCount === 1 ? '' : 's'}`);
          return [...serverLetters, ...missing];
        }
      }
      return [...serverLetters, ...missing];
    } catch (_) {
      return serverLetters;
    }
  }

  async function refresh() {
    if (state.isSavingPS) return;
    try {
      const data = await fetchVaultState();
      if (state.isSavingPS) return;
      lastErrMsg = '';
      state.letters = await recoverUnsyncedLocalLetters(data.letters || []);
      updatePartnerPresenceUI(data.partnerPresence, userRole);
      if (data.pulse) processIncomingPulse(data.pulse, userRole);
      updateChatBadge(data.chat?.messages || [], userRole, 'letters');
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
    } catch (err) {
      const msg = err?.message || 'Could not load letters';
      if (msg !== lastErrMsg) {
        lastErrMsg = msg;
        showToast(msg);
      }
    }
  }

  refresh();
  setInterval(refresh, 7500);
}
