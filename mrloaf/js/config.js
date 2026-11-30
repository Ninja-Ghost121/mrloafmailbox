export const SUPABASE_URL = 'https://hplfrlmcfsulqzmqznva.supabase.co';
export const SUPABASE_ANON_KEY = 'sb_publishable_Mmlo2T8NgK4Jkw4quzk4CA_7n6YDSK7';

export const PREF_AFTER_DARK_KEY = 'mailbox_after_dark';
export const PREF_SOUND_KEY = 'mr_loaf_sound_v1';
export const PREF_CHAT_WALL_KEY = 'mr_loaf_chat_wall_v1';
export const SESSION_STORAGE_KEY = 'mr_loaf_session_v1';

export const CHAT_WALLS = [
  { id: 'blush',    label: 'Blush',    cls: 'chat-wall-blush',    dark: false },
  { id: 'velvet',   label: 'Velvet',   cls: 'chat-wall-velvet',   dark: true },
  { id: 'midnight', label: 'Midnight', cls: 'chat-wall-midnight', dark: true },
];
export const CHAT_REACTIONS = ['💋', '🔥', '❤️‍🔥', '🫦', '🥹', '🥰'];

export const PAPER_THEMES = {
  parchment:  { label: 'Parchment',    swatch: '#F5E6CE', bg: 'bg-[#F5E6CE]', text: 'text-[#312118]', border: 'border-[#C9A25B]/60', dark: false },
  blush:      { label: 'Blush Rose',   swatch: '#FAD4DC', bg: 'bg-[#FAD4DC]', text: 'text-[#441724]', border: 'border-rose-400/60', dark: false },
  ivory:      { label: 'Warm Cream',   swatch: '#FFF1D6', bg: 'bg-[#FFF1D6]', text: 'text-[#312420]', border: 'border-amber-300/70', dark: false },
  sunset:     { label: 'Sunset Peach', swatch: '#FCD7BE', bg: 'bg-[#FCD7BE]', text: 'text-[#4A2218]', border: 'border-orange-300/70', dark: false },
  lavender:   { label: 'Lilac Mist',   swatch: '#E9D8F7', bg: 'bg-[#E9D8F7]', text: 'text-[#341E4A]', border: 'border-purple-300/70', dark: false },
  sage:       { label: 'Garden Sage',  swatch: '#D7EBD8', bg: 'bg-[#D7EBD8]', text: 'text-[#1F3826]', border: 'border-emerald-300/70', dark: false },
  sky:        { label: 'Powder Blue',  swatch: '#D6E7F5', bg: 'bg-[#D6E7F5]', text: 'text-[#1C2F47]', border: 'border-sky-300/70', dark: false },
  terracotta: { label: 'Terracotta',   swatch: '#F0C6B4', bg: 'bg-[#F0C6B4]', text: 'text-[#4A1F18]', border: 'border-orange-400/50', dark: false },
  mauve:      { label: 'Dusty Mauve',  swatch: '#E8CED7', bg: 'bg-[#E8CED7]', text: 'text-[#3F1929]', border: 'border-pink-300/60', dark: false },
  velvet:     { label: 'Velvet Ruby',  swatch: '#421422', bg: 'bg-[#421422]', text: 'text-[#FCECEF]', border: 'border-rose-300/35', dark: true },
  mocha:      { label: 'Dark Mocha',   swatch: '#2E1E19', bg: 'bg-[#2E1E19]', text: 'text-[#F8EAE0]', border: 'border-amber-300/30', dark: true },
  midnight:   { label: 'Starry Night', swatch: '#171C30', bg: 'bg-[#171C30]', text: 'text-[#F5EFE6]', border: 'border-indigo-300/30', dark: true },
};

const PAPER_ALIASES = {
  peach: 'sunset',
  crimson: 'velvet',
  wine: 'velvet',
  espresso: 'mocha',
};

export const TEXTURE_THEMES = {
  linen:      { label: 'Linen',        cls: 'tex-linen' },
  lined:      { label: 'Diary Lined',  cls: 'tex-lined' },
  petals:     { label: 'Pressed Rose', cls: 'tex-petals' },
  vintage:    { label: 'Vintage',      cls: 'tex-vintage' },
  starlight:  { label: 'Starlight',    cls: 'tex-starlight' },
  silky:      { label: 'Silky',        cls: 'tex-silky' },
  lace:       { label: 'Lace',         cls: 'tex-lace' },
  dots:       { label: 'Wax Dots',     cls: 'tex-dots' },
  watercolor: { label: 'Watercolor',   cls: 'tex-watercolor' },
  velvet:     { label: 'Velvet',       cls: 'tex-velvet' },
};

const TEXTURE_ALIASES = {
  rose: 'petals',
  hearts: 'dots',
  goldfleck: 'starlight',
  rain: 'rain',
};

export const LETTER_FONTS = {
  serif:       { label: 'Serif',        preview: 'font-letter text-sm',       body: 'font-letter text-lg sm:text-xl leading-8',            card: 'font-letter text-sm leading-5' },
  handwritten: { label: 'Handwritten',  preview: 'font-handwritten text-base', body: 'font-handwritten text-2xl sm:text-[26px] leading-8', card: 'font-handwritten text-lg leading-5' },
  script:      { label: 'Script',       preview: 'font-script text-base',     body: 'font-script text-2xl sm:text-[27px] leading-9',       card: 'font-script text-lg leading-5' },
  diary:       { label: 'Diary',        preview: 'font-diary text-xs',        body: 'font-diary text-base sm:text-lg leading-8',           card: 'font-diary text-xs leading-5' },
  typewriter:  { label: 'Typewriter',   preview: 'font-typewriter text-xs',   body: 'font-typewriter text-[14px] sm:text-[15px] leading-7 tracking-[0.015em]', card: 'font-typewriter text-xs leading-5' },
  sacramento:  { label: 'Sacramento',   preview: 'font-sacramento text-lg',   body: 'font-sacramento text-3xl sm:text-[34px] leading-9',   card: 'font-sacramento text-2xl leading-6' },
  satisfy:     { label: 'Satisfy',      preview: 'font-satisfy text-sm',      body: 'font-satisfy text-xl sm:text-2xl leading-9',          card: 'font-satisfy text-base leading-6' },
  allura:      { label: 'Allura',       preview: 'font-allura text-lg',       body: 'font-allura text-3xl sm:text-[34px] leading-9',       card: 'font-allura text-2xl leading-6' },
  kalam:       { label: 'Kalam',        preview: 'font-kalam text-xs',        body: 'font-kalam text-base sm:text-lg leading-8',           card: 'font-kalam text-xs leading-5' },
  cinzel:      { label: 'Cinzel',       preview: 'font-cinzel text-[11px]',   body: 'font-cinzel text-sm sm:text-base leading-8 tracking-wide', card: 'font-cinzel text-xs leading-5' },
  indie:       { label: 'Indie',        preview: 'font-indie text-sm',        body: 'font-indie text-lg sm:text-xl leading-8',             card: 'font-indie text-sm leading-5' },
  editorial:   { label: 'Editorial',    preview: 'font-display text-xs',      body: 'font-display text-base sm:text-lg leading-8',         card: 'font-display text-xs leading-5' },
  poet:        { label: 'Poet',         preview: 'font-poet text-sm',         body: 'font-poet text-lg sm:text-xl leading-8',              card: 'font-poet text-sm leading-5' },
  parisienne:  { label: 'Parisienne',   preview: 'font-parisienne text-base', body: 'font-parisienne text-2xl sm:text-[28px] leading-9',   card: 'font-parisienne text-lg leading-6' },
  marck:       { label: 'Marck',        preview: 'font-marck text-base',      body: 'font-marck text-2xl sm:text-[26px] leading-8',        card: 'font-marck text-lg leading-5' },
  soft:        { label: 'Modern',       preview: 'font-sans text-xs',         body: 'font-sans text-sm sm:text-base leading-7',            card: 'font-sans text-xs leading-5' },
};

const FONT_ALIASES = {
  hand: 'handwritten',
  baskerville: 'editorial',
  alex: 'allura',
  vibes: 'script',
  poiret: 'soft',
};

export const SEAL_COLORS = {
  crimson: { label: 'Crimson',    hex: '#8B1E32', hi: '#B8324B', lo: '#57101E' },
  rose:    { label: 'Dusty Rose', hex: '#B9576E', hi: '#D6758C', lo: '#7F3145' },
  peony:   { label: 'Peony',      hex: '#D97A8F', hi: '#F09CB0', lo: '#9C485B' },
  gold:    { label: 'Gold',       hex: '#B88B44', hi: '#DCB46C', lo: '#7D5B24' },
  plum:    { label: 'Plum',       hex: '#5B2A5E', hi: '#834587', lo: '#38163A' },
  forest:  { label: 'Forest',     hex: '#2F5241', hi: '#4A7862', lo: '#1B3327' },
  navy:    { label: 'Navy',       hex: '#2B3759', hi: '#465887', lo: '#192138' },
};

export const LETTER_EFFECTS = {
  none:        { label: 'None',           cls: '' },
  candlelight: { label: '🕯️ Candlelight', cls: 'effect-candlelight' },
  shimmer:     { label: '✨ Shimmer',     cls: 'effect-shimmer' },
  roseaura:    { label: '🌹 Rose Aura',   cls: 'effect-roseaura' },
};

export const MOOD_LIST = [
  'Thinking of you',
  'Missing you',
  'Late night',
  'Happy',
  'Random',
  'Love',
];

export const PULSE_PRESETS = {
  heartbeat: { emoji: '💓', title: 'Heartbeat',  btn: 'Send Heartbeat 💓' },
  kiss:      { emoji: '💋', title: 'Kiss',       btn: 'Send Kiss 💋' },
  pull:      { emoji: '🫂', title: 'Hug',        btn: 'Send Hug 🫂' },
  craving:   { emoji: '🥹', title: 'Miss you',   btn: 'Send Miss You 🥹' },
  obsessed:  { emoji: '👀', title: 'Hey',        btn: 'Send Hey 👀' },
  latenight: { emoji: '🌙', title: 'Up late?',   btn: 'Send Up Late? 🌙' },
  think:     { emoji: '🌙', title: 'Up late?',   btn: 'Send Up Late? 🌙' },
  awake:     { emoji: '♥',  title: 'Love you',   btn: 'Send Love You ♥' },
};

export const ACTIVITY_META = {
  online:        { label: 'Online',                icon: 'favorite',          dot: 'bg-emerald-500', ping: 'bg-emerald-400', active: true },
  inbox:         { label: 'In Mailbox',            icon: 'mail',              dot: 'bg-emerald-500', ping: 'bg-emerald-400', active: true },
  reading_inbox: { label: 'In Mailbox',            icon: 'mail',              dot: 'bg-emerald-500', ping: 'bg-emerald-400', active: true },
  sent:          { label: 'In Sent',               icon: 'mark_email_read',   dot: 'bg-emerald-500', ping: 'bg-emerald-400', active: true },
  checking_sent: { label: 'In Sent',               icon: 'mark_email_read',   dot: 'bg-emerald-500', ping: 'bg-emerald-400', active: true },
  opening:       { label: 'Opening a letter...',   icon: 'mark_email_unread', dot: 'bg-burgundy',    ping: 'bg-rose-400',    active: true },
  reading:       { label: 'Reading a letter',      icon: 'auto_stories',      dot: 'bg-burgundy',    ping: 'bg-rose-400',    active: true },
  typing_ps:     { label: 'Writing a P.S....',     icon: 'edit',              dot: 'bg-burgundy',    ping: 'bg-rose-400',    active: true },
  replying:      { label: 'Writing a P.S....',     icon: 'edit',              dot: 'bg-burgundy',    ping: 'bg-rose-400',    active: true },
  desk:          { label: 'Composing',             icon: 'edit_note',         dot: 'bg-burgundy',    ping: 'bg-rose-400',    active: true },
  writing:       { label: 'Composing',             icon: 'edit_note',         dot: 'bg-burgundy',    ping: 'bg-rose-400',    active: true },
  typing:        { label: 'Writing a letter...',   icon: 'ink_pen',           dot: 'bg-burgundy',    ping: 'bg-rose-400',    active: true },
  chat:          { label: 'In Chat',               icon: 'forum',             dot: 'bg-rose-500',    ping: 'bg-rose-400',    active: true },
  chatting:      { label: 'In Chat',               icon: 'forum',             dot: 'bg-rose-500',    ping: 'bg-rose-400',    active: true },
  chat_typing:   { label: 'Typing...',             icon: 'favorite',          dot: 'bg-rose-500',    ping: 'bg-rose-400',    active: true },
  offline:       { label: 'Offline',               icon: 'schedule',          dot: 'bg-stone-300',   ping: '',               active: false },
};

export function createHeartWaxSealSVG(sealKey = 'crimson', sizePx = 74) {
  const s = SEAL_COLORS[sealKey] || SEAL_COLORS.crimson;
  const uid = `hs_${sealKey}_${Math.random().toString(36).slice(2, 7)}`;
  return `
    <svg viewBox="0 0 100 96" width="${sizePx}" height="${sizePx}" class="drop-shadow-[0_6px_12px_rgba(68,23,36,0.34)] select-none">
      <defs>
        <radialGradient id="${uid}_g" cx="35%" cy="30%" r="72%">
          <stop offset="0%" stop-color="${s.hi}" />
          <stop offset="58%" stop-color="${s.hex}" />
          <stop offset="100%" stop-color="${s.lo}" />
        </radialGradient>
      </defs>
      <path d="M50 90 C34 83, 10 66, 7 42 C4 22, 18 8, 34 10 C42 11, 47 16, 50 22 C53 16, 58 11, 66 10 C82 8, 96 22, 93 42 C90 66, 66 83, 50 90 Z" fill="url(#${uid}_g)" />
      <path d="M50 79 C37 73, 19 59, 17 41 C15 27, 25 18, 36 19 C43 20, 47 25, 50 30 C53 25, 57 20, 64 19 C75 18, 85 27, 83 41 C81 59, 63 73, 50 79 Z" fill="none" stroke="rgba(255,244,232,0.36)" stroke-width="2.2" />
      <path d="M24 31 C25 22, 34 18, 41 21" fill="none" stroke="rgba(255,255,255,0.45)" stroke-width="3.2" stroke-linecap="round" />
      <path d="M50 58 C45 54, 38 49, 38 43.5 C38 39.5, 41.2 37, 44.5 37 C47 37, 49 38.5, 50 40.5 C51 38.5, 53 37, 55.5 37 C58.8 37, 62 39.5, 62 43.5 C62 49, 55 54, 50 58 Z" fill="rgba(255,245,235,0.88)" />
    </svg>
  `;
}

export function encodePaperStyle(color, texture, font, effect = 'none') {
  return `${color}|${texture}|${font}|${effect || 'none'}`;
}

export function parsePaperStyle(raw = 'parchment|linen|serif|none') {
  const [cRaw = 'parchment', tRaw = 'linen', fRaw = 'serif', eRaw = 'none'] = String(raw || '').split('|');
  const color = PAPER_THEMES[cRaw] ? cRaw : (PAPER_ALIASES[cRaw] || 'parchment');
  const texture = TEXTURE_THEMES[tRaw] ? tRaw : (TEXTURE_ALIASES[tRaw] || 'linen');
  const font = LETTER_FONTS[fRaw] ? fRaw : (FONT_ALIASES[fRaw] || 'serif');
  const effect = LETTER_EFFECTS[eRaw] ? eRaw : 'none';
  const wasKissEffect = eRaw === 'kiss';
  return { color, texture, font, effect, wasKissEffect };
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

export function compressPhotoFile(file, maxDim = 640, quality = 0.72) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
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
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = reject;
      img.src = reader.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
