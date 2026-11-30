async function apiFetch(url, options = {}) {
  const res = await fetch(url, {
    credentials: 'same-origin',
    cache: 'no-store',
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  if (res.status === 401) {
    window.location.replace('index.html');
    throw new Error('Unauthorized');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export function fetchVaultState() {
  return apiFetch('/api/state', { method: 'GET' });
}

export function insertLetter(letter) {
  return apiFetch('/api/letters', {
    method: 'POST',
    body: JSON.stringify({ letter }),
  });
}

export function updateLetter(id, patch) {
  return apiFetch(`/api/letters/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(patch),
  });
}

export function deleteLetter(id) {
  return apiFetch(`/api/letters/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export function syncChat({ messages = [], deleteIds = [] }) {
  return apiFetch('/api/chat', {
    method: 'POST',
    body: JSON.stringify({ messages, deleteIds }),
  });
}

export function sendPresence(status) {
  return apiFetch('/api/presence', {
    method: 'POST',
    body: JSON.stringify({ status }),
  }).catch(() => {});
}

export function sendHeartbeatPulse(type, whisper) {
  return apiFetch('/api/pulse', {
    method: 'POST',
    body: JSON.stringify({ type, whisper }),
  });
}
