import {
  LETTER_EFFECTS,
  LETTER_FONTS,
  MOOD_LIST,
  PAPER_THEMES,
  SEAL_COLORS,
  TEXTURE_THEMES,
  compressPhotoFile,
  encodePaperStyle,
  getTodayISO,
} from './config.js';
import { soundFX } from './audio.js';
import {
  getLocalWriteDraft,
  insertLetter,
  loadRemoteWriteDraft,
  saveLocalWriteDraft,
  syncRemoteWriteDraft,
} from './storage.js';
import {
  mrLoafReact,
  setCurrentActivity,
  showToast,
} from './shell.js';

export function initWriteView({ onSent }) {
  const state = {
    draftPaper: 'parchment',
    draftTexture: 'linen',
    draftFont: 'serif',
    draftSeal: 'crimson',
    draftEffect: 'none',
    draftMood: MOOD_LIST[0],
    draftPolaroidDataUrl: '',
  };
  let typingTimer = null;
  let remoteDraftTimer = null;

  const els = {
    composeForm: document.getElementById('compose-form'),
    composeSheet: document.getElementById('compose-sheet'),
    composeInner: document.getElementById('compose-inner'),
    pickerPapers: document.getElementById('picker-papers'),
    pickerSeals: document.getElementById('picker-seals'),
    pickerTextures: document.getElementById('picker-textures'),
    pickerFonts: document.getElementById('picker-fonts'),
    pickerEffects: document.getElementById('picker-effects'),
    pickerMoods: document.getElementById('picker-moods'),
    inputDate: document.getElementById('input-date'),
    inputTitle: document.getElementById('input-title'),
    inputSalutation: document.getElementById('input-salutation'),
    inputBody: document.getElementById('input-body'),
    inputClosing: document.getElementById('input-closing'),
    sendLetterBtn: document.getElementById('send-letter-btn'),
    toggleExtrasBtn: document.getElementById('toggle-extras-btn'),
    extrasChevron: document.getElementById('extras-chevron'),
    composeExtrasPanel: document.getElementById('compose-extras-panel'),
    inputPolaroidFile: document.getElementById('input-polaroid-file'),
    polaroidFileLabel: document.getElementById('polaroid-file-label'),
    polaroidPreviewWrap: document.getElementById('polaroid-preview-wrap'),
    polaroidPreviewImg: document.getElementById('polaroid-preview-img'),
    inputPolaroidCaption: document.getElementById('input-polaroid-caption'),
    clearPolaroidBtn: document.getElementById('clear-polaroid-btn'),
    inputUnlockAt: document.getElementById('input-unlock-at'),
    clearUnlockBtn: document.getElementById('clear-unlock-btn'),
    inputScratch: document.getElementById('input-scratch'),
    inputWhisper: document.getElementById('input-whisper'),
    inputCoupon: document.getElementById('input-coupon'),
    inputKissStamp: document.getElementById('input-kiss-stamp'),
    inputBurnAfterRead: document.getElementById('input-burn-after-read'),
  };

  function collectDraft(includePhoto = true) {
    return {
      paper: state.draftPaper,
      texture: state.draftTexture,
      font: state.draftFont,
      seal: state.draftSeal,
      effect: state.draftEffect,
      mood: state.draftMood,
      date: els.inputDate.value || getTodayISO(0),
      title: els.inputTitle.value,
      salutation: els.inputSalutation.value,
      body: els.inputBody.value,
      closing: els.inputClosing.value,
      unlockAt: els.inputUnlockAt.value,
      scratch: els.inputScratch.value,
      whisper: els.inputWhisper.value,
      coupon: els.inputCoupon.value,
      kissStamp: Boolean(els.inputKissStamp.checked),
      burnAfterRead: Boolean(els.inputBurnAfterRead.checked),
      polaroidCaption: els.inputPolaroidCaption.value,
      polaroidDataUrl: includePhoto ? state.draftPolaroidDataUrl : '',
      updatedAt: Date.now(),
    };
  }

  function hasDraftContent(d) {
    if (!d) return false;
    return Boolean(
      (d.title || '').trim() ||
      (d.body || '').trim() ||
      (d.scratch || '').trim() ||
      (d.whisper || '').trim() ||
      (d.coupon || '').trim() ||
      d.polaroidDataUrl
    );
  }

  function applyDraft(d) {
    if (!d) return;
    if (d.paper && PAPER_THEMES[d.paper]) state.draftPaper = d.paper;
    if (d.texture && TEXTURE_THEMES[d.texture]) state.draftTexture = d.texture;
    if (d.font && LETTER_FONTS[d.font]) state.draftFont = d.font;
    if (d.seal && SEAL_COLORS[d.seal]) state.draftSeal = d.seal;
    if (d.effect && LETTER_EFFECTS[d.effect]) state.draftEffect = d.effect;
    if (d.mood && MOOD_LIST.includes(d.mood)) state.draftMood = d.mood;

    if (d.date) els.inputDate.value = d.date;
    if (d.title !== undefined) els.inputTitle.value = d.title;
    if (d.salutation !== undefined && d.salutation !== '') els.inputSalutation.value = d.salutation;
    if (d.body !== undefined) els.inputBody.value = d.body;
    if (d.closing !== undefined && d.closing !== '') els.inputClosing.value = d.closing;
    if (d.unlockAt !== undefined) {
      els.inputUnlockAt.value = d.unlockAt;
      els.clearUnlockBtn.classList.toggle('hidden', !d.unlockAt);
    }
    if (d.scratch !== undefined) els.inputScratch.value = d.scratch;
    if (d.whisper !== undefined) els.inputWhisper.value = d.whisper;
    if (d.coupon !== undefined) els.inputCoupon.value = d.coupon;
    if (d.kissStamp !== undefined) els.inputKissStamp.checked = Boolean(d.kissStamp);
    if (d.burnAfterRead !== undefined) els.inputBurnAfterRead.checked = Boolean(d.burnAfterRead);
    if (d.polaroidCaption !== undefined) els.inputPolaroidCaption.value = d.polaroidCaption;
    if (d.polaroidDataUrl) {
      state.draftPolaroidDataUrl = d.polaroidDataUrl;
      els.polaroidPreviewImg.src = d.polaroidDataUrl;
      els.polaroidPreviewWrap.classList.remove('hidden');
      els.clearPolaroidBtn.classList.remove('hidden');
      els.polaroidFileLabel.textContent = 'Change photo';
    }
    updateVisuals();
  }

  function persistDraft() {
    const full = collectDraft(true);
    if (!hasDraftContent(full)) {
      saveLocalWriteDraft(null);
    } else {
      saveLocalWriteDraft(full);
    }
    clearTimeout(remoteDraftTimer);
    remoteDraftTimer = setTimeout(() => {
      const textOnly = collectDraft(false);
      syncRemoteWriteDraft(hasDraftContent(textOnly) ? textOnly : null);
    }, 2200);
  }

  function buildPickers() {
    els.pickerPapers.innerHTML = '';
    Object.entries(PAPER_THEMES).forEach(([key, cfg]) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.paper = key;
      b.title = cfg.label;
      b.style.backgroundColor = cfg.swatch;
      b.className = 'paper-opt shrink-0 w-6 h-6 rounded-full border border-black/20 transition-transform hover:scale-110';
      b.addEventListener('click', () => { state.draftPaper = key; soundFX.playSoftClick(); updateVisuals(); persistDraft(); });
      els.pickerPapers.appendChild(b);
    });

    els.pickerSeals.innerHTML = '';
    Object.entries(SEAL_COLORS).forEach(([key, cfg]) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.seal = key;
      b.title = cfg.label;
      b.style.backgroundColor = cfg.hex;
      b.className = 'seal-opt shrink-0 w-6 h-6 rounded-full border border-white/30 transition-transform hover:scale-110';
      b.addEventListener('click', () => { state.draftSeal = key; soundFX.playSoftClick(); updateVisuals(); persistDraft(); });
      els.pickerSeals.appendChild(b);
    });

    els.pickerTextures.innerHTML = '';
    Object.entries(TEXTURE_THEMES).forEach(([key, cfg]) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.texture = key;
      b.textContent = cfg.label;
      b.className = 'texture-opt shrink-0 px-2.5 py-1 rounded-full text-[11px] font-medium border border-gold/30 transition-all';
      b.addEventListener('click', () => { state.draftTexture = key; soundFX.playSoftClick(); updateVisuals(); persistDraft(); });
      els.pickerTextures.appendChild(b);
    });

    els.pickerFonts.innerHTML = '';
    Object.entries(LETTER_FONTS).forEach(([key, cfg]) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.font = key;
      b.textContent = cfg.label;
      b.className = `font-opt shrink-0 px-2.5 py-0.5 rounded-full border border-gold/30 transition-all ${cfg.preview}`;
      b.addEventListener('click', () => { state.draftFont = key; soundFX.playSoftClick(); updateVisuals(); persistDraft(); });
      els.pickerFonts.appendChild(b);
    });

    els.pickerEffects.innerHTML = '';
    Object.entries(LETTER_EFFECTS).forEach(([key, cfg]) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.effect = key;
      b.textContent = cfg.label;
      b.className = 'effect-opt shrink-0 px-2.5 py-1 rounded-full text-[11px] font-medium border border-gold/30 transition-all';
      b.addEventListener('click', () => { state.draftEffect = key; soundFX.playSoftClick(); updateVisuals(); persistDraft(); });
      els.pickerEffects.appendChild(b);
    });

    els.pickerMoods.innerHTML = '';
    MOOD_LIST.forEach((m) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.mood = m;
      b.textContent = m;
      b.className = 'mood-opt shrink-0 px-2.5 py-0.5 rounded-full text-[10px] font-medium border border-current/25 opacity-75 hover:opacity-100 transition-all';
      b.addEventListener('click', () => { state.draftMood = m; soundFX.playSoftClick(); updateVisuals(); persistDraft(); });
      els.pickerMoods.appendChild(b);
    });
  }

  function updateVisuals() {
    const theme = PAPER_THEMES[state.draftPaper] || PAPER_THEMES.parchment;
    const tex = TEXTURE_THEMES[state.draftTexture] || TEXTURE_THEMES.linen;
    const font = LETTER_FONTS[state.draftFont] || LETTER_FONTS.serif;
    const eff = LETTER_EFFECTS[state.draftEffect] || LETTER_EFFECTS.none;

    els.composeSheet.className = `rounded-2xl sm:rounded-3xl border shadow-lg p-3 sm:p-5 transition-all duration-300 ${theme.bg} ${theme.text} ${theme.border} ${tex.cls}`;
    els.composeInner.className = `letter-inner-frame rounded-xl sm:rounded-2xl p-4 sm:p-7 ${eff.cls}`;
    els.inputBody.className = `w-full bg-transparent ${font.body} placeholder:opacity-40 focus:outline-none resize-y`;
    els.inputDate.style.colorScheme = theme.dark ? 'dark' : 'light';

    els.pickerPapers.querySelectorAll('.paper-opt').forEach(b => {
      const on = b.dataset.paper === state.draftPaper;
      b.classList.toggle('ring-2', on);
      b.classList.toggle('ring-burgundy', on);
      b.classList.toggle('ring-offset-1', on);
    });
    els.pickerSeals.querySelectorAll('.seal-opt').forEach(b => {
      const on = b.dataset.seal === state.draftSeal;
      b.classList.toggle('ring-2', on);
      b.classList.toggle('ring-gold', on);
      b.classList.toggle('ring-offset-1', on);
    });
    const styleChip = (btn, on) => {
      btn.classList.toggle('bg-burgundy', on);
      btn.classList.toggle('text-cream', on);
      btn.classList.toggle('border-burgundy', on);
      btn.classList.toggle('bg-black/[0.04]', !on);
    };
    els.pickerTextures.querySelectorAll('.texture-opt').forEach(b => styleChip(b, b.dataset.texture === state.draftTexture));
    els.pickerFonts.querySelectorAll('.font-opt').forEach(b => styleChip(b, b.dataset.font === state.draftFont));
    els.pickerEffects.querySelectorAll('.effect-opt').forEach(b => styleChip(b, b.dataset.effect === state.draftEffect));
    els.pickerMoods.querySelectorAll('.mood-opt').forEach(b => {
      const on = b.dataset.mood === state.draftMood;
      b.classList.toggle('bg-black/15', on);
      b.classList.toggle('opacity-100', on);
      b.classList.toggle('opacity-70', !on);
    });
  }

  function resetForm() {
    els.inputTitle.value = '';
    els.inputBody.value = '';
    els.inputDate.value = getTodayISO(0);
    state.draftPolaroidDataUrl = '';
    els.inputPolaroidFile.value = '';
    els.inputPolaroidCaption.value = '';
    els.polaroidPreviewWrap.classList.add('hidden');
    els.clearPolaroidBtn.classList.add('hidden');
    els.polaroidFileLabel.textContent = 'Choose photo';
    els.inputUnlockAt.value = '';
    els.clearUnlockBtn.classList.add('hidden');
    els.inputScratch.value = '';
    els.inputWhisper.value = '';
    els.inputCoupon.value = '';
    els.inputKissStamp.checked = false;
    els.inputBurnAfterRead.checked = false;
    saveLocalWriteDraft(null);
    syncRemoteWriteDraft(null);
  }

  els.toggleExtrasBtn.addEventListener('click', () => {
    const hidden = els.composeExtrasPanel.classList.toggle('hidden');
    els.extrasChevron.style.transform = hidden ? 'rotate(0deg)' : 'rotate(180deg)';
  });

  els.inputPolaroidFile.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      els.polaroidFileLabel.textContent = 'Preparing...';
      const dataUrl = await compressPhotoFile(file, 520, 0.68);
      state.draftPolaroidDataUrl = dataUrl;
      els.polaroidPreviewImg.src = dataUrl;
      els.polaroidPreviewWrap.classList.remove('hidden');
      els.clearPolaroidBtn.classList.remove('hidden');
      els.polaroidFileLabel.textContent = 'Change photo';
      persistDraft();
    } catch (_) {
      els.polaroidFileLabel.textContent = 'Choose photo';
      showToast('Could not load photo');
    }
  });

  els.clearPolaroidBtn.addEventListener('click', () => {
    state.draftPolaroidDataUrl = '';
    els.inputPolaroidFile.value = '';
    els.inputPolaroidCaption.value = '';
    els.polaroidPreviewWrap.classList.add('hidden');
    els.clearPolaroidBtn.classList.add('hidden');
    els.polaroidFileLabel.textContent = 'Choose photo';
    persistDraft();
  });

  els.inputUnlockAt.addEventListener('input', () => {
    els.clearUnlockBtn.classList.toggle('hidden', !els.inputUnlockAt.value);
    persistDraft();
  });
  els.clearUnlockBtn.addEventListener('click', () => {
    els.inputUnlockAt.value = '';
    els.clearUnlockBtn.classList.add('hidden');
    persistDraft();
  });

  [els.inputDate, els.inputPolaroidCaption, els.inputScratch, els.inputWhisper, els.inputCoupon, els.inputClosing].forEach(el => {
    el.addEventListener('input', persistDraft);
  });
  [els.inputKissStamp, els.inputBurnAfterRead].forEach(el => {
    el.addEventListener('change', persistDraft);
  });

  [els.inputTitle, els.inputSalutation, els.inputBody].forEach(inp => {
    inp.addEventListener('input', () => {
      persistDraft();
      setCurrentActivity('typing');
      clearTimeout(typingTimer);
      typingTimer = setTimeout(() => setCurrentActivity('writing'), 4500);
    });
  });

  els.composeForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const title = els.inputTitle.value.trim();
    const salutation = els.inputSalutation.value.trim() || 'Vivi,';
    const body = els.inputBody.value.trim();
    const date = els.inputDate.value || getTodayISO(0);
    const closing = els.inputClosing.value.trim() || 'Love,';
    if (!title || !body) {
      showToast('Add a title and message');
      return;
    }

    els.sendLetterBtn.disabled = true;
    const unlockAt = els.inputUnlockAt.value ? new Date(els.inputUnlockAt.value).getTime() : null;
    const meta = {};
    if (state.draftEffect !== 'none') meta.effect = state.draftEffect;
    if (unlockAt && !isNaN(unlockAt) && unlockAt > Date.now()) meta.unlockAt = unlockAt;
    if (state.draftPolaroidDataUrl) meta.polaroid = { dataUrl: state.draftPolaroidDataUrl, caption: els.inputPolaroidCaption.value.trim() };
    if (els.inputScratch.value.trim()) meta.scratch = els.inputScratch.value.trim();
    if (els.inputWhisper.value.trim()) meta.whisper = els.inputWhisper.value.trim();
    if (els.inputCoupon.value.trim()) meta.coupon = els.inputCoupon.value.trim();
    if (els.inputKissStamp.checked) meta.kissStamp = true;
    if (els.inputBurnAfterRead.checked) meta.burnAfterRead = true;

    const newLetter = {
      id: `ltr_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      createdAt: Date.now(),
      date,
      mood: state.draftMood,
      salutation,
      title,
      body,
      closing,
      paper: encodePaperStyle(state.draftPaper, state.draftTexture, state.draftFont, state.draftEffect),
      seal: state.draftSeal,
      meta,
    };

    try {
      await insertLetter(newLetter);
      soundFX.playWhoosh();
      showToast('Sent');
      mrLoafReact('letter-sent');
      resetForm();
      if (onSent) onSent();
    } catch (_) {
      showToast('Could not send');
    } finally {
      els.sendLetterBtn.disabled = false;
    }
  });

  els.inputDate.value = getTodayISO(0);
  buildPickers();
  updateVisuals();

  const localDraft = getLocalWriteDraft();
  if (localDraft) applyDraft(localDraft);

  loadRemoteWriteDraft().then(remoteDraft => {
    if (!remoteDraft || !hasDraftContent(remoteDraft)) return;
    const currentLocal = getLocalWriteDraft();
    if (!currentLocal || Number(remoteDraft.updatedAt || 0) > Number(currentLocal.updatedAt || 0)) {
      applyDraft(remoteDraft);
      saveLocalWriteDraft(remoteDraft);
    }
  }).catch(() => {});
}
