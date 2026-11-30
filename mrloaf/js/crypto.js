const VAULT_PASSPHRASE = [
  '7f4ce228e3a2a30c',
  '74056ff980a01798',
  '469f30c9249dab46',
  '84f5b9a1278f26ec',
].join('');

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

let cachedAesKeyPromise = null;

function getAesKey() {
  if (!cachedAesKeyPromise) {
    cachedAesKeyPromise = (async () => {
      const digest = await crypto.subtle.digest('SHA-256', textEncoder.encode(VAULT_PASSPHRASE));
      return crypto.subtle.importKey('raw', digest, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
    })();
  }
  return cachedAesKeyPromise;
}

function toBase64Url(bytes) {
  let bin = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(str) {
  let b64 = str.replace(/-/g, '+').replace(/_/g, '/');
  const pad = b64.length % 4;
  if (pad === 2) b64 += '==';
  else if (pad === 3) b64 += '=';
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export async function encryptValue(plain) {
  if (plain === null || plain === undefined) return '';
  const str = String(plain);
  const key = await getAesKey();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = new Uint8Array(
    await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, textEncoder.encode(str))
  );
  const ct = encrypted.subarray(0, encrypted.length - 16);
  const tag = encrypted.subarray(encrypted.length - 16);
  return `enc:v1:${toBase64Url(iv)}.${toBase64Url(tag)}.${toBase64Url(ct)}`;
}

export async function decryptValue(value) {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (!str.startsWith('enc:v1:')) return str;
  const parts = str.slice(7).split('.');
  if (parts.length !== 3) return '';
  try {
    const iv = fromBase64Url(parts[0]);
    const tag = fromBase64Url(parts[1]);
    const ct = fromBase64Url(parts[2]);
    const combined = new Uint8Array(ct.length + tag.length);
    combined.set(ct, 0);
    combined.set(tag, ct.length);
    const key = await getAesKey();
    const plainBuf = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, combined);
    return textDecoder.decode(plainBuf);
  } catch (_) {
    return '';
  }
}

export async function encryptJsonEnvelope(obj) {
  return { _enc: await encryptValue(JSON.stringify(obj)) };
}

export async function decryptJsonEnvelope(raw) {
  if (!raw) return null;
  if (typeof raw === 'string') {
    if (raw.startsWith('enc:v1:')) {
      const dec = await decryptValue(raw);
      return dec ? JSON.parse(dec) : null;
    }
    try { return JSON.parse(raw); } catch (_) { return null; }
  }
  if (typeof raw === 'object' && typeof raw._enc === 'string') {
    const dec = await decryptValue(raw._enc);
    if (!dec) return null;
    try { return JSON.parse(dec); } catch (_) { return null; }
  }
  return raw;
}
