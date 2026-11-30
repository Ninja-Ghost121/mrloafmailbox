import { SUPABASE_ANON_KEY, SUPABASE_URL } from './config.js';
import { getStoredRole } from './auth.js';
import {
  decryptJsonEnvelope,
  decryptValue,
  encryptJsonEnvelope,
  encryptValue,
} from './crypto.js';
import {
  deleteCachedLetters,
  getAllCachedLetters,
  getCacheMeta,
  putCachedLetters,
  setCacheMeta,
} from './cache.js';

const LETTERS_ENDPOINT = `${SUPABASE_URL}/rest/v1/letters`;
const LOCAL_DRAFT_KEY = 'mr_loaf_write_draft_v1';

function supabaseHeaders(extra = {}) {
  return {
    apikey: SUPABASE_ANON_KEY,
    Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
    'Content-Type': 'application/json',
    ...extra,
  };
}

async function sbFetch(url, options = {}) {
  const res = await fetch(url, {
    cache: 'no-store',
    ...options,
    headers: supabaseHeaders(options.headers || {}),
  });
  const text = await res.text().catch(() => '');
  let data = null;
  if (text) {
    try { data = JSON.parse(text); } catch (_) { data = text; }
  }
  if (!res.ok) {
    const msg = data?.message || data?.error || data?.hint || `Database error (${res.status})`;
    throw new Error(msg);
  }
  return data;
}

async function decodeLetterRow(row) {
  const replyObj = (await decryptJsonEnvelope(row.reply)) || {};
  const meta = { ...(replyObj._meta || {}) };
  if (replyObj.couponClaimed) meta.couponClaimed = true;

  const [title, salutation, mood, body, closing] = await Promise.all([
    decryptValue(row.title),
    decryptValue(row.salutation),
    decryptValue(row.mood),
    decryptValue(row.body),
    decryptValue(row.closing),
  ]);

  return {
    id: row.id,
    createdAt: Number(row.created_at || 0),
    date: row.date || '',
    title,
    salutation,
    mood,
    body,
    closing,
    paper: row.paper || 'parchment|linen|serif|none',
    seal: row.seal || 'crimson',
    isRead: Boolean(row.is_read),
    isFavorite: Boolean(row.is_favorite),
    reactions: row.reactions && typeof row.reactions === 'object' ? row.reactions : {},
    ps: replyObj.text || '',
    meta,
  };
}

function buildSystemRowShell(id, replyEnvelope) {
  return {
    id,
    created_at: 0,
    title: id,
    salutation: '',
    date: null,
    mood: null,
    paper: 'parchment',
    seal: 'crimson',
    body: id,
    closing: '',
    is_read: false,
    is_favorite: false,
    reactions: {},
    reply: replyEnvelope,
  };
}

async function upsertSystemRow(id, payloadObj) {
  const replyEnvelope = await encryptJsonEnvelope(payloadObj);
  return sbFetch(`${LETTERS_ENDPOINT}?on_conflict=id`, {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
    body: JSON.stringify(buildSystemRowShell(id, replyEnvelope)),
  });
}

async function bumpLettersRevision(changedId = null) {
  const rev = Date.now();
  await setCacheMeta('letters_rev', rev);
  return upsertSystemRow('__letters_meta', { rev, changedId }).catch(() => {});
}

// Fast poll: fetches ONLY chat, partner presence, pulse, and letters revision (zero letters/photos)
export async function fetchLiveState(roleOverride = null) {
  const role = roleOverride || getStoredRole();
  const partnerRole = role === 'bittu' ? 'viviiii' : 'bittu';
  const ids = [
    '__chat_messages',
    `__presence_${partnerRole}`,
    '__pulse_signal',
    '__letters_meta',
  ];

  const rows = await sbFetch(
    `${LETTERS_ENDPOINT}?id=in.(${ids.join(',')})&select=id,reply`,
    { method: 'GET' }
  );

  const list = Array.isArray(rows) ? rows : [];
  let chat = { messages: [], deletedIds: [] };
  let partnerPresence = null;
  let pulse = null;
  let lettersMeta = null;

  for (const row of list) {
    if (!row?.id) continue;
    if (row.id === '__chat_messages') {
      const parsed = await decryptJsonEnvelope(row.reply);
      if (parsed && Array.isArray(parsed.messages)) {
        chat = {
          messages: parsed.messages,
          deletedIds: Array.isArray(parsed.deletedIds) ? parsed.deletedIds : [],
        };
      }
    } else if (row.id === `__presence_${partnerRole}`) {
      partnerPresence = await decryptJsonEnvelope(row.reply);
    } else if (row.id === '__pulse_signal') {
      pulse = await decryptJsonEnvelope(row.reply);
    } else if (row.id === '__letters_meta') {
      lettersMeta = await decryptJsonEnvelope(row.reply);
    }
  }

  return { chat, partnerPresence, pulse, lettersMeta };
}

export async function getCachedLettersLocal() {
  const list = await getAllCachedLetters();
  return list.sort((a, b) => Number(a.createdAt || 0) - Number(b.createdAt || 0));
}

// Lightweight incremental sync: checks tiny letter index (no body/photos) and downloads ONLY new or changed letters
export async function syncLettersIncremental(forceChangedIds = []) {
  const cachedList = await getAllCachedLetters();
  const cachedMap = new Map(cachedList.map(l => [l.id, l]));

  const indexRows = await sbFetch(
    `${LETTERS_ENDPOINT}?created_at=gt.0&select=id,created_at,is_read,is_favorite,reactions&order=created_at.asc`,
    { method: 'GET' }
  );

  const remoteIndex = (Array.isArray(indexRows) ? indexRows : []).filter(
    r => r?.id && !String(r.id).startsWith('__')
  );
  const remoteIds = new Set(remoteIndex.map(r => r.id));
  const forceSet = new Set((forceChangedIds || []).filter(Boolean));

  const missingOrForced = [];
  const metaPatched = [];

  for (const row of remoteIndex) {
    const cached = cachedMap.get(row.id);
    if (!cached || forceSet.has(row.id)) {
      missingOrForced.push(row.id);
    } else {
      const nextRead = Boolean(row.is_read);
      const nextFav = Boolean(row.is_favorite);
      const nextRx = row.reactions && typeof row.reactions === 'object' ? row.reactions : {};
      if (
        cached.isRead !== nextRead ||
        cached.isFavorite !== nextFav ||
        JSON.stringify(cached.reactions || {}) !== JSON.stringify(nextRx)
      ) {
        const updated = { ...cached, isRead: nextRead, isFavorite: nextFav, reactions: nextRx };
        cachedMap.set(row.id, updated);
        metaPatched.push(updated);
      }
    }
  }

  const deletedIds = [...cachedMap.keys()].filter(id => !remoteIds.has(id));
  if (deletedIds.length) {
    deletedIds.forEach(id => cachedMap.delete(id));
    await deleteCachedLetters(deletedIds);
  }

  if (metaPatched.length) {
    await putCachedLetters(metaPatched);
  }

  if (missingOrForced.length) {
    const chunkSize = 15;
    const fetched = [];
    for (let i = 0; i < missingOrForced.length; i += chunkSize) {
      const slice = missingOrForced.slice(i, i + chunkSize).map(id => encodeURIComponent(id));
      const fullRows = await sbFetch(
        `${LETTERS_ENDPOINT}?id=in.(${slice.join(',')})&select=*`,
        { method: 'GET' }
      );
      if (Array.isArray(fullRows)) {
        const decoded = await Promise.all(fullRows.map(decodeLetterRow));
        fetched.push(...decoded);
      }
    }
    if (fetched.length) {
      fetched.forEach(l => cachedMap.set(l.id, l));
      await putCachedLetters(fetched);
    }
  }

  return [...cachedMap.values()].sort((a, b) => Number(a.createdAt || 0) - Number(b.createdAt || 0));
}

export async function refreshSingleLetter(id) {
  const rows = await sbFetch(
    `${LETTERS_ENDPOINT}?id=eq.${encodeURIComponent(id)}&select=*`,
    { method: 'GET' }
  );
  const row = Array.isArray(rows) ? rows[0] : null;
  if (!row) return null;
  const decoded = await decodeLetterRow(row);
  await putCachedLetters([decoded]);
  return decoded;
}

export async function getLastLocalLettersRev() {
  return Number((await getCacheMeta('letters_rev')) || 0);
}

export async function setLastLocalLettersRev(rev) {
  return setCacheMeta('letters_rev', Number(rev || 0));
}

export async function insertLetter(letter) {
  const [title, salutation, mood, body, closing, reply] = await Promise.all([
    encryptValue(letter.title || ''),
    encryptValue(letter.salutation || ''),
    encryptValue(letter.mood || ''),
    encryptValue(letter.body || ''),
    encryptValue(letter.closing || ''),
    encryptJsonEnvelope({ _meta: letter.meta || {} }),
  ]);

  const row = {
    id: letter.id,
    created_at: Number(letter.createdAt || Date.now()),
    title,
    salutation,
    date: letter.date || null,
    mood,
    paper: letter.paper || 'parchment|linen|serif|none',
    seal: letter.seal || 'crimson',
    body,
    closing,
    is_read: Boolean(letter.isRead),
    is_favorite: Boolean(letter.isFavorite),
    reactions: letter.reactions || { '💋': 0, '🥰': 0, '🥹': 0, '❤️‍🔥': 0, '🌹': 0 },
    reply,
  };

  const res = await sbFetch(LETTERS_ENDPOINT, {
    method: 'POST',
    headers: { Prefer: 'return=representation' },
    body: JSON.stringify(row),
  });

  await putCachedLetters([{
    ...letter,
    isRead: Boolean(letter.isRead),
    isFavorite: Boolean(letter.isFavorite),
    reactions: row.reactions,
    ps: '',
  }]);
  await bumpLettersRevision(letter.id);
  return res;
}

export async function updateLetter(id, patch) {
  const updateBody = {};
  if (patch.isRead !== undefined) updateBody.is_read = Boolean(patch.isRead);
  if (patch.isFavorite !== undefined) updateBody.is_favorite = Boolean(patch.isFavorite);
  if (patch.reactions !== undefined) updateBody.reactions = patch.reactions;

  if (patch.ps !== undefined || patch.couponClaimed !== undefined || patch.kisses !== undefined) {
    const existingRows = await sbFetch(
      `${LETTERS_ENDPOINT}?id=eq.${encodeURIComponent(id)}&select=id,reply`,
      { method: 'GET' }
    );
    const existingRow = Array.isArray(existingRows) ? existingRows[0] : null;
    const replyObj = (existingRow ? await decryptJsonEnvelope(existingRow.reply) : null) || {};
    const nextMeta = { ...(replyObj._meta || {}) };

    if (patch.ps !== undefined) {
      replyObj.text = patch.ps;
      replyObj.updatedAt = Date.now();
    }
    if (patch.couponClaimed) {
      replyObj.couponClaimed = true;
      replyObj.couponClaimedAt = Date.now();
      nextMeta.couponClaimed = true;
    }
    if (patch.kisses !== undefined) {
      nextMeta.kisses = patch.kisses;
    }
    replyObj._meta = nextMeta;
    updateBody.reply = await encryptJsonEnvelope(replyObj);
  }

  if (Object.keys(updateBody).length === 0) return null;

  const res = await sbFetch(`${LETTERS_ENDPOINT}?id=eq.${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { Prefer: 'return=representation' },
    body: JSON.stringify(updateBody),
  });

  const cachedList = await getAllCachedLetters();
  const existing = cachedList.find(l => l.id === id);
  if (existing) {
    const updated = { ...existing };
    if (patch.isRead !== undefined) updated.isRead = Boolean(patch.isRead);
    if (patch.isFavorite !== undefined) updated.isFavorite = Boolean(patch.isFavorite);
    if (patch.reactions !== undefined) updated.reactions = patch.reactions;
    if (patch.ps !== undefined) updated.ps = patch.ps;
    if (patch.couponClaimed) updated.meta = { ...(updated.meta || {}), couponClaimed: true };
    if (patch.kisses !== undefined) updated.meta = { ...(updated.meta || {}), kisses: patch.kisses };
    await putCachedLetters([updated]);
  }

  if (patch.ps !== undefined || patch.couponClaimed !== undefined || patch.kisses !== undefined) {
    await bumpLettersRevision(id);
  }
  return res;
}

export async function deleteLetter(id) {
  const res = await sbFetch(`${LETTERS_ENDPOINT}?id=eq.${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  await deleteCachedLetters([id]);
  await bumpLettersRevision(id);
  return res;
}

export async function syncChat({ messages = [], deleteIds = [] }) {
  const rows = await sbFetch(
    `${LETTERS_ENDPOINT}?id=eq.__chat_messages&select=id,reply`,
    { method: 'GET' }
  );
  const currentRow = Array.isArray(rows) ? rows[0] : null;
  const currentObj = (currentRow ? await decryptJsonEnvelope(currentRow.reply) : null) || {};
  const existingMsgs = Array.isArray(currentObj.messages) ? currentObj.messages : [];
  const existingDel = Array.isArray(currentObj.deletedIds) ? currentObj.deletedIds : [];

  const delSet = new Set([...existingDel, ...deleteIds]);
  const byId = new Map();

  for (const m of existingMsgs) {
    if (m?.id && !delSet.has(m.id)) byId.set(m.id, m);
  }

  for (const inc of messages) {
    if (!inc?.id || delSet.has(inc.id)) continue;
    const prev = byId.get(inc.id);
    if (!prev) {
      byId.set(inc.id, inc);
    } else {
      const mergedReactions = { ...(prev.reactions || {}) };
      for (const [em, ct] of Object.entries(inc.reactions || {})) {
        mergedReactions[em] = Math.max(Number(mergedReactions[em] || 0), Number(ct || 0));
      }
      byId.set(inc.id, {
        ...prev,
        ...inc,
        seen: Boolean(prev.seen || inc.seen),
        reactions: mergedReactions,
      });
    }
  }

  const mergedMessages = [...byId.values()].sort((a, b) => Number(a.ts || 0) - Number(b.ts || 0));
  const nextChat = {
    messages: mergedMessages,
    deletedIds: [...delSet].slice(-250),
    updatedAt: Date.now(),
  };

  await upsertSystemRow('__chat_messages', nextChat);
  return { chat: nextChat };
}

export function sendPresence(status) {
  const role = getStoredRole();
  if (!role || role === 'decoy') return Promise.resolve();
  return upsertSystemRow(`__presence_${role}`, {
    status,
    updatedAt: Date.now(),
  }).catch(() => {});
}

export function sendHeartbeatPulse(type, whisper = '') {
  const role = getStoredRole();
  if (!role || role === 'decoy') return Promise.reject(new Error('Unauthorized'));
  const pulse = {
    pulseId: `pls_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    from: role,
    type,
    whisper,
    sentAt: Date.now(),
  };
  return upsertSystemRow('__pulse_signal', pulse);
}

// Unsent Write Drafts (local + synced to Supabase __draft_bittu)
export function getLocalWriteDraft() {
  try {
    const raw = localStorage.getItem(LOCAL_DRAFT_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (_) {
    return null;
  }
}

export function saveLocalWriteDraft(draft) {
  try {
    if (!draft) localStorage.removeItem(LOCAL_DRAFT_KEY);
    else localStorage.setItem(LOCAL_DRAFT_KEY, JSON.stringify(draft));
  } catch (_) {}
}

export async function syncRemoteWriteDraft(draft) {
  const clean = draft
    ? { ...draft, updatedAt: Date.now() }
    : { cleared: true, updatedAt: Date.now() };
  return upsertSystemRow('__draft_bittu', clean).catch(() => {});
}

export async function loadRemoteWriteDraft() {
  try {
    const rows = await sbFetch(
      `${LETTERS_ENDPOINT}?id=eq.__draft_bittu&select=id,reply`,
      { method: 'GET' }
    );
    const row = Array.isArray(rows) ? rows[0] : null;
    if (!row) return null;
    const parsed = await decryptJsonEnvelope(row.reply);
    if (!parsed || parsed.cleared) return null;
    return parsed;
  } catch (_) {
    return null;
  }
}
