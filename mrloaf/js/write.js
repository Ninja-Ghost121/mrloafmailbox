import {
  LETTER_EFFECTS,
  LETTER_FONTS,
  PAPER_THEMES,
  SEAL_COLORS,
  TEXTURE_CLASSES,
  compressPhotoFile,
  encodePaperStyle,
  getTodayISO,
} from './config.js';
import { soundFX } from './audio.js';
import { requireAuth } from './auth.js';
import { fetchVaultState, insertLetter } from './storage.js';
import {
  mountSharedShell,
  processIncomingPulse,
  setCurrentActivity,
  showToast,
  spawnRomanticBurst,
  triggerScreenFlash,
  updateChatBadge,
  updatePartnerPresenceUI,
} from './shell.js';

const role = await requireAuth(['bittu']);
if (role) {
  mountSharedShell({ role, activePage: 'write', showCat: true });
  initWritePage(role);
}

function initWritePage(userRole) {
  const state = {
    draftPaper: 'parchment',
    draftTexture: 'linen',
    draftFont: 'serif',
    draftEffect: 'none',
    draftSeal: 'crimson',
    draftPolaroidDataUrl: null,
  };
  let composeTypingTimer = null;

  const els = {
    composeForm: document.getElementById('compose-form'),
    composeSheet: document.getElementById('compose-sheet'),
    composeShimmerOverlay: document.getElementById('compose-shimmer-overlay'),
    composeKissStamp: document.getElementById('compose-kiss-stamp'),
    paperPicker: document.getElementById('paper-picker'),
    texturePicker: document.getElementById('texture-picker'),
    fontPicker: document.getElementById('font-picker'),
    effectPicker: document.getElementById('effect-picker'),
    sealPicker: document.getElementById('seal-picker'),
    inputDate: document.getElementById('input-date'),
    inputMood: document.getElementById('input-mood'),
    inputSalutation: document.getElementById('input-salutation'),
    inputTitle: document.getElementById('input-title'),
    inputBody: document.getElementById('input-body'),
    inputClosing: document.getElementById('input-closing'),
    inputUnlockAt: document.getElementById('input-unlock-at'),
    inputPolaroidFile: document.getElementById('input-polaroid-file'),
    clearPolaroidBtn: document.getElementById('clear-polaroid-btn'),
    polaroidPreviewImg: document.getElementById('polaroid-preview-img'),
    inputPolaroidCaption: document.getElementById('input-polaroid-caption'),
    inputWhisper: document.getElementById('input-whisper'),
    inputCoupon: document.getElementById('input-coupon'),
    couponPresets: document.querySelectorAll('.coupon-preset'),
    inputScratch: document.getElementById('input-scratch'),
    scratchPresets: document.querySelectorAll('.scratch-preset'),
    inputBurnAfterRead: document.getElementById('input-burn-after-read'),
    sendLetterBtn: document.getElementById('send-letter-btn'),
  };

  function buildPickers() {
    els.paperPicker.innerHTML = '';
    Object.entries(PAPER_THEMES).forEach(([key, item]) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `shrink-0 px-3 py-1.5 rounded-full text-[11px] font-medium border transition-all flex items-center gap-1.5 ${state.draftPaper === key ? 'border-burgundy ring-2 ring-burgundy/40 bg-burgundy text-cream' : 'ui-soft ui-heading'}`;
      btn.innerHTML = `<span class="w-3.5 h-3.5 rounded-full border border-black/25" style="background:${item.swatch}"></span><span>${item.label}</span>`;
      btn.addEventListener('click', () => {
        state.draftPaper = key;
        soundFX.playSoftClick();
        buildPickers();
        updatePreview();
      });
      els.paperPicker.appendChild(btn);
    });

    els.texturePicker.innerHTML = '';
    Object.entries(TEXTURE_CLASSES).forEach(([key, item]) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `shrink-0 px-2.5 py-1 rounded-full text-[11px] font-medium border transition-all ${state.draftTexture === key ? 'bg-burgundy text-cream border-burgundy' : 'ui-soft ui-muted'}`;
      btn.textContent = item.label;
      btn.addEventListener('click', () => {
        state.draftTexture = key;
        soundFX.playSoftClick();
        buildPickers();
        updatePreview();
      });
      els.texturePicker.appendChild(btn);
    });

    els.fontPicker.innerHTML = '';
    Object.entries(LETTER_FONTS).forEach(([key, item]) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `shrink-0 px-3 py-1 rounded-full text-xs border transition-all ${item.cls} ${state.draftFont === key ? 'bg-burgundy text-cream border-burgundy' : 'ui-soft ui-heading'}`;
      btn.style.fontSize = '13px';
      btn.style.lineHeight = '1.25';
      btn.textContent = item.label;
      btn.addEventListener('click', () => {
        state.draftFont = key;
        soundFX.playSoftClick();
        buildPickers();
        updatePreview();
      });
      els.fontPicker.appendChild(btn);
    });

    els.effectPicker.innerHTML = '';
    Object.entries(LETTER_EFFECTS).forEach(([key, item]) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `shrink-0 px-2.5 py-1 rounded-full text-[11px] font-medium border transition-all ${state.draftEffect === key ? 'bg-burgundy text-cream border-burgundy' : 'ui-soft ui-muted'}`;
      btn.textContent = item.label;
      btn.addEventListener('click', () => {
        state.draftEffect = key;
        soundFX.playSoftClick();
        buildPickers();
        updatePreview();
      });
      els.effectPicker.appendChild(btn);
    });

    els.sealPicker.innerHTML = '';
    Object.entries(SEAL_COLORS).forEach(([key, bgCls]) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `w-7 h-7 rounded-full ${bgCls} border-2 transition-all ${state.draftSeal === key ? 'border-gold scale-110 ring-2 ring-burgundy/40' : 'border-white/60 opacity-80 hover:opacity-100'}`;
      btn.addEventListener('click', () => {
        state.draftSeal = key;
        soundFX.playSoftClick();
        buildPickers();
      });
      els.sealPicker.appendChild(btn);
    });
  }

  function updatePreview() {
    const theme = PAPER_THEMES[state.draftPaper];
    const tex = TEXTURE_CLASSES[state.draftTexture];
    const font = LETTER_FONTS[state.draftFont];
    const effect = LETTER_EFFECTS[state.draftEffect];
    const paperContrast = theme.dark ? 'paper-dark' : 'paper-light';

    els.composeSheet.className = `relative overflow-hidden rounded-3xl border border-gold/35 shadow-xl p-5 sm:p-10 transition-colors duration-300 ${theme.classes} ${tex.cls} ${effect.cls} ${paperContrast}`;
    els.composeShimmerOverlay.classList.toggle('hidden', state.draftEffect !== 'shimmer');
    els.inputBody.className = `w-full bg-transparent text-base sm:text-xl leading-relaxed focus:outline-none resize-y placeholder:opacity-40 ${font.cls}`;
    els.composeKissStamp.classList.toggle('hidden', state.draftEffect !== 'kiss');
  }

  els.inputBody.addEventListener('input', () => {
    setCurrentActivity('writing');
    clearTimeout(composeTypingTimer);
    composeTypingTimer = setTimeout(() => setCurrentActivity('desk'), 4500);
  });

  els.couponPresets.forEach(btn => btn.addEventListener('click', () => { els.inputCoupon.value = btn.dataset.coupon; soundFX.playSoftClick(); }));
  els.scratchPresets.forEach(btn => btn.addEventListener('click', () => { els.inputScratch.value = btn.dataset.scratch; soundFX.playSoftClick(); }));

  els.inputPolaroidFile.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      state.draftPolaroidDataUrl = await compressPhotoFile(file);
      els.polaroidPreviewImg.src = state.draftPolaroidDataUrl;
      els.polaroidPreviewImg.classList.remove('hidden');
      els.clearPolaroidBtn.classList.remove('hidden');
    } catch (_) {
      showToast('Could not load photo');
    }
  });

  els.clearPolaroidBtn.addEventListener('click', () => {
    state.draftPolaroidDataUrl = null;
    els.inputPolaroidFile.value = '';
    els.polaroidPreviewImg.classList.add('hidden');
    els.clearPolaroidBtn.classList.add('hidden');
  });

  els.composeForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const title = els.inputTitle.value.trim();
    const body = els.inputBody.value.trim();
    if (!title || !body) {
      showToast('Add a title and message first');
      return;
    }

    els.sendLetterBtn.disabled = true;
    const unlockAt = els.inputUnlockAt.value ? new Date(els.inputUnlockAt.value).getTime() : null;
    const whisper = els.inputWhisper.value.trim();
    const coupon = els.inputCoupon.value.trim();
    const scratch = els.inputScratch.value.trim();
    const polaroid = state.draftPolaroidDataUrl
      ? { dataUrl: state.draftPolaroidDataUrl, caption: els.inputPolaroidCaption.value.trim() }
      : null;

    const meta = {};
    if (unlockAt && !isNaN(unlockAt) && unlockAt > Date.now()) meta.unlockAt = unlockAt;
    if (polaroid) meta.polaroid = polaroid;
    if (whisper) meta.whisper = whisper;
    if (coupon) meta.coupon = coupon;
    if (scratch) meta.scratch = scratch;
    if (els.inputBurnAfterRead.checked) meta.burnAfterRead = true;

    const newLetter = {
      id: `ltr_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      date: els.inputDate.value || getTodayISO(0),
      mood: els.inputMood.value,
      salutation: els.inputSalutation.value.trim() || 'My dearest Viviiiiii,',
      title,
      body,
      closing: els.inputClosing.value.trim() || 'Always yours,',
      paper: encodePaperStyle(state.draftPaper, state.draftTexture, state.draftFont, state.draftEffect),
      seal: state.draftSeal,
      meta,
      createdAt: Date.now(),
    };

    try {
      await insertLetter(newLetter);
      soundFX.playWhoosh();
      spawnRomanticBurst(els.sendLetterBtn, ['♥', '💋'], 10);
      triggerScreenFlash('rgba(212, 175, 122, 0.22)');
      showToast('Sealed & sent');
      setTimeout(() => { window.location.href = 'letters.html'; }, 480);
    } catch (_) {
      showToast('Could not send letter');
      els.sendLetterBtn.disabled = false;
    }
  });

  async function refreshStatus() {
    try {
      const data = await fetchVaultState();
      updatePartnerPresenceUI(data.partnerPresence, userRole);
      if (data.pulse) processIncomingPulse(data.pulse, userRole);
      updateChatBadge(data.chat?.messages || [], userRole, 'write');
    } catch (_) {}
  }

  els.inputDate.value = getTodayISO(0);
  buildPickers();
  updatePreview();
  refreshStatus();
  setInterval(refreshStatus, 8000);
}
