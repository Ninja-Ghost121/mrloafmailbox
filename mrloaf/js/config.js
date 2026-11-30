export const SUPABASE_URL = 'https://hplfrlmcfsulqzmqznva.supabase.co';
export const SUPABASE_ANON_KEY = 'sb_publishable_Mmlo2T8NgK4Jkw4quzk4CA_7n6YDSK7';

export const PREF_DAYLIGHT_KEY = 'mr_loaf_daylight_v1';
export const PREF_SOUND_KEY = 'mr_loaf_sound_v1';
export const PREF_CHAT_THEME_KEY = 'mr_loaf_chat_theme_v1';
export const SESSION_STORAGE_KEY = 'mr_loaf_session_v1';

export const CHAT_THEMES = ['chat-wall-velvet', 'chat-wall-bordeaux', 'chat-wall-midnight'];
export const CHAT_THEME_NAMES = ['Dark', 'Wine', 'Night'];
export const CHAT_REACTIONS = ['💋', '🔥', '❤️‍🔥', '🫦', '🥹', '🥰'];

export const PAPER_THEMES = {
  parchment:  { label: 'Parchment', swatch: '#F2DEC0', classes: 'bg-[#F2DEC0] text-[#382319]', dark: false },
  blush:      { label: 'Blush', swatch: '#F7C9D4', classes: 'bg-[#F7C9D4] text-[#4A1424]', dark: false },
  ivory:      { label: 'Ivory', swatch: '#FAF0DF', classes: 'bg-[#FAF0DF] text-[#332520]', dark: false },
  peach:      { label: 'Peach', swatch: '#FAD0B4', classes: 'bg-[#FAD0B4] text-[#4D2014]', dark: false },
  lavender:   { label: 'Lilac', swatch: '#DFCCF2', classes: 'bg-[#DFCCF2] text-[#31194A]', dark: false },
  sage:       { label: 'Sage', swatch: '#C9DFCC', classes: 'bg-[#C9DFCC] text-[#1D3826]', dark: false },
  sky:        { label: 'Slate', swatch: '#C9DFF5', classes: 'bg-[#C9DFF5] text-[#1A2E47]', dark: false },
  terracotta: { label: 'Clay', swatch: '#E8B3A0', classes: 'bg-[#E8B3A0] text-[#451C15]', dark: false },
  crimson:    { label: 'Crimson', swatch: '#6B1226', classes: 'bg-[#6B1226] text-[#FFE8EE]', dark: true },
  wine:       { label: 'Bordeaux', swatch: '#3B1520', classes: 'bg-[#3B1520] text-[#FCEBF0]', dark: true },
  espresso:   { label: 'Espresso', swatch: '#2E1E1A', classes: 'bg-[#2E1E1A] text-[#F8E8DA]', dark: true },
  midnight:   { label: 'Midnight', swatch: '#161B33', classes: 'bg-[#161B33] text-[#F0EEFA]', dark: true },
};

export const TEXTURE_CLASSES = {
  linen:      { label: 'Linen', cls: 'tex-linen' },
  lined:      { label: 'Ruled', cls: 'tex-lined' },
  rose:       { label: 'Petal', cls: 'tex-rose' },
  vintage:    { label: 'Aged', cls: 'tex-vintage' },
  starlight:  { label: 'Dusk', cls: 'tex-starlight' },
  silky:      { label: 'Satin', cls: 'tex-silky' },
  hearts:     { label: 'Soft', cls: 'tex-hearts' },
  lace:       { label: 'Border', cls: 'tex-lace' },
  goldfleck:  { label: 'Gold', cls: 'tex-goldfleck' },
  watercolor: { label: 'Wash', cls: 'tex-watercolor' },
  velvet:     { label: 'Weave', cls: 'tex-velvet' },
  rain:       { label: 'Rain', cls: 'tex-rain' },
};

export const LETTER_FONTS = {
  serif:       { label: 'Cormorant', cls: 'lfont-serif' },
  hand:        { label: 'Handwritten', cls: 'lfont-hand' },
  script:      { label: 'Script', cls: 'lfont-script' },
  diary:       { label: 'Journal', cls: 'lfont-diary' },
  typewriter:  { label: 'Typewriter', cls: 'lfont-typewriter' },
  parisienne:  { label: 'Parisienne', cls: 'lfont-parisienne' },
  alex:        { label: 'Brush', cls: 'lfont-alex' },
  vibes:       { label: 'Calligraphy', cls: 'lfont-vibes' },
  baskerville: { label: 'Baskerville', cls: 'lfont-baskerville' },
  poiret:      { label: 'Deco', cls: 'lfont-poiret' },
  sacramento:  { label: 'Signature', cls: 'lfont-sacramento' },
  satisfy:     { label: 'Cursive', cls: 'lfont-satisfy' },
  allura:      { label: 'Flourish', cls: 'lfont-allura' },
  kalam:       { label: 'Pen', cls: 'lfont-kalam' },
  cinzel:      { label: 'Engraved', cls: 'lfont-cinzel' },
  indie:       { label: 'Note', cls: 'lfont-indie' },
};

export const LETTER_EFFECTS = {
  none:        { label: 'None', cls: '' },
  candlelight: { label: 'Warm Glow', cls: 'effect-candlelight' },
  shimmer:     { label: 'Shimmer', cls: '' },
  kiss:        { label: 'Kiss Stamp', cls: '' },
};

export const SEAL_COLORS = {
  crimson: 'bg-[#8B1E32]',
  rose:    'bg-[#B9576E]',
  peony:   'bg-[#D97A8F]',
  gold:    'bg-[#B88B44]',
  plum:    'bg-[#5B2A5E]',
  forest:  'bg-[#2F5241]',
  navy:    'bg-[#2B3759]',
};

export const SEAL_HEX = {
  crimson: { fill: '#8B1E32', light: '#BC3750', dark: '#59101E' },
  rose:    { fill: '#B9576E', light: '#DA7B91', dark: '#833245' },
  peony:   { fill: '#D97A8F', light: '#F2A0B2', dark: '#A24B60' },
  gold:    { fill: '#B88B44', light: '#DBB46E', dark: '#7E5A21' },
  plum:    { fill: '#5B2A5E', light: '#834A87', dark: '#38153A' },
  forest:  { fill: '#2F5241', light: '#4B7862', dark: '#1B3428' },
  navy:    { fill: '#2B3759', light: '#485988', dark: '#171F36' },
};

export const PULSE_PRESETS = {
  heartbeat: { emoji: '💓', title: 'Heartbeat' },
  kiss:      { emoji: '💋', title: 'Kiss' },
  pull:      { emoji: '🫂', title: 'Hug' },
  craving:   { emoji: '🥹', title: 'Miss you' },
  think:     { emoji: '🌙', title: 'Up late?' },
  awake:     { emoji: '♥', title: 'Love you' },
};

export const ACTIVITY_LABELS = {
  online:        'Online',
  inbox:         'In letters',
  reading_inbox: 'In letters',
  opening:       'Opening a letter',
  reading:       'Reading a letter',
  typing_ps:     'Writing a P.S.',
  replying:      'Writing a P.S.',
  desk:          'Composing',
  writing:       'Writing...',
  typing:        'Writing...',
  sent:          'In sent',
  checking_sent: 'In sent',
  chat:          'In chat',
  chat_typing:   'Typing...',
};

export function renderHeartWaxSealSVG(sealKey = 'crimson', sizeClass = 'w-20 h-20') {
  const c = SEAL_HEX[sealKey] || SEAL_HEX.crimson;
  const uid = `ws_${sealKey}_${Math.random().toString(36).slice(2, 7)}`;
  return `
    <svg viewBox="0 0 100 94" class="${sizeClass} heart-seal-breathe overflow-visible">
      <defs>
        <radialGradient id="${uid}" cx="36%" cy="28%" r="72%">
          <stop offset="0%" stop-color="${c.light}" />
          <stop offset="58%" stop-color="${c.fill}" />
          <stop offset="100%" stop-color="${c.dark}" />
        </radialGradient>
      </defs>
      <path d="M50 87 C 46 84, 10 61, 8 34 C 7 18, 19 7, 33 8 C 42 8.5, 47.5 14, 50 19.5 C 52.5 14, 58 8.5, 67 8 C 81 7, 93 18, 92 34 C 90 61, 54 84, 50 87 Z" fill="url(#${uid})" stroke="${c.dark}" stroke-width="2" stroke-linejoin="round" />
      <path d="M50 77 C 46.5 74.5, 18 55.5, 16.5 34.5 C 15.8 23, 24 15.5, 34 16.2 C 41.5 16.8, 46.5 21.8, 50 27.5 C 53.5 21.8, 58.5 16.8, 66 16.2 C 76 15.5, 84.2 23, 83.5 34.5 C 82 55.5, 53.5 74.5, 50 77 Z" fill="none" stroke="rgba(255,245,238,0.28)" stroke-width="2" />
      <path d="M23 30 C 23 22, 29 17.5, 36 18.5" fill="none" stroke="rgba(255,255,255,0.4)" stroke-width="3" stroke-linecap="round" />
      <path d="M50 56 C 48.8 55, 38.5 48, 38 40.5 C 37.8 36.2, 41 33.5, 44.8 33.8 C 47.3 34, 49 35.6, 50 37.5 C 51 35.6, 52.7 34, 55.2 33.8 C 59 33.5, 62.2 36.2, 62 40.5 C 61.5 48, 51.2 55, 50 56 Z" fill="rgba(255,245,238,0.22)" />
    </svg>
  `;
}

export function encodePaperStyle(color, texture, font, effect = 'none') {
  return `${color}|${texture}|${font}|${effect}`;
}

export function parsePaperStyle(raw = 'parchment|linen|serif|none') {
  const [color = 'parchment', texture = 'linen', font = 'serif', effect = 'none'] = String(raw || '').split('|');
  return {
    color: PAPER_THEMES[color] ? color : 'parchment',
    texture: TEXTURE_CLASSES[texture] ? texture : 'linen',
    font: LETTER_FONTS[font] ? font : 'serif',
    effect: LETTER_EFFECTS[effect] ? effect : 'none',
  };
}

export function getTodayISO(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatDisplayDate(iso) {
  if (!iso) return '';
  const d = new Date(`${iso}T12:00:00`);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function escapeHtml(str = '') {
  return String(str).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
}

export function compressPhotoFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 760;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const scale = maxDim / Math.max(width, height);
          width = Math.round(width * scale);
          height = Math.round(height * scale);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        canvas.getContext('2d').drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.78));
      };
      img.onerror = reject;
      img.src = reader.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export function applyTailwindTheme() {
  if (!window.tailwind) return;
  window.tailwind.config = {
    theme: {
      extend: {
        colors: {
          obsidian: '#0A0406',
          velvet: '#16070C',
          cream: '#FAF4EE',
          parchment: '#F3EAE0',
          blush: '#EAB4BF',
          burgundy: '#8F162B',
          rosewood: '#5E1B28',
          gold: '#D4AF7A',
          ink: '#2A1D1B',
          mutedink: '#7B6462',
        },
        fontFamily: {
          sans: ['Plus Jakarta Sans', 'system-ui', 'sans-serif'],
          display: ['Playfair Display', 'serif'],
          letter: ['Cormorant Garamond', 'serif'],
        },
      },
    },
  };
}
