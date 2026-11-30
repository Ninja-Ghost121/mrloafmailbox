import { SUPABASE_ANON_KEY, SUPABASE_URL } from './config.js';
import { getStoredRole } from './auth.js';
import {
  decryptJsonEnvelope,
  decryptValue,
  encryptJsonEnvelope,
  encryptValue,
} from './crypto.js';

const LETTERS_ENDPOINT = `${SUPABASE_URL}/rest/v1/letters`;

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

export async function fetchVaultState(roleOverride = null) {
  const role = roleOverride || getStoredRole();
  const partnerRole = role === 'bittu' ? 'viviiii' : 'bittu';
  const rows = await sbFetch(`${LETTERS_ENDPOINT}?select=*&order=created_at.asc`, {
    method: 'GET',
  });

  const list = Array.isArray(rows) ? rows : [];
  let chat = { messages: [], deletedIds: [] };
  let partnerPresence = null;
  let pulse = null;
  const letterRows = [];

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
    } else if (!String(row.id).startsWith('__')) {
      letterRows.push(row);
    }
  }

  const letters = await Promise.all(letterRows.map(decodeLetterRow));
  return { letters, chat, partnerPresence, pulse };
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
    reactions: letter.reactions || { '💋': 0, '🥰': 0, '🥹': 0 },
    reply,
  };

  return sbFetch(LETTERS_ENDPOINT, {
    method: 'POST',
    headers: { Prefer: 'return=representation' },
    body: JSON.stringify(row),
  });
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

  return sbFetch(`${LETTERS_ENDPOINT}?id=eq.${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { Prefer: 'return=representation' },
    body: JSON.stringify(updateBody),
  });
}

export async function deleteLetter(id) {
  return sbFetch(`${LETTERS_ENDPOINT}?id=eq.${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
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
