import { SESSION_STORAGE_KEY } from './config.js';

const PIN_HASHES = {
  bittu: '17be62e3fa81e8d0803cb61a1a26575fba7ddec407c6dd25db45b82e5b9ed4a1',
  viviiii: '301fb05a23740457a406e6e706b17c57a75fd5874b7fe9405f95fee021937c01',
  decoy: '3ae98469c3ef4ded4bd5887986224906e1e3650c928fdcb18dedbd7e963adff1',
};

const ROLE_PAGES = {
  bittu: 'bittu.html',
  viviiii: 'vivi.html',
  decoy: 'notes.html',
};

async function sha256Hex(input) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}

export function getStoredRole() {
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data?.role || !ROLE_PAGES[data.role]) return null;
    return data.role;
  } catch (_) {
    return null;
  }
}

export async function loginWithPasscode(pin) {
  const clean = String(pin || '').trim();
  if (!/^\d{4}$/.test(clean)) {
    return { ok: false, error: 'Wrong PIN' };
  }
  const digest = await sha256Hex(`mrloaf:${clean}`);
  const entry = Object.entries(PIN_HASHES).find(([, hash]) => hash === digest);
  if (!entry) {
    return { ok: false, error: 'Wrong PIN' };
  }
  const role = entry[0];
  try {
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify({ role, ts: Date.now() }));
  } catch (_) {}
  return { ok: true, role, redirect: ROLE_PAGES[role] };
}

export async function requireAuth(allowedRoles = ['viviiii', 'bittu']) {
  const role = getStoredRole();
  if (!role) {
    window.location.replace('index.html');
    return null;
  }
  if (!allowedRoles.includes(role)) {
    window.location.replace(ROLE_PAGES[role] || 'index.html');
    return null;
  }
  return role;
}

export async function logout() {
  try {
    localStorage.removeItem(SESSION_STORAGE_KEY);
  } catch (_) {}
  window.location.href = 'index.html';
}
