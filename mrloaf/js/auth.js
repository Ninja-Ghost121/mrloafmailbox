export async function loginWithPasscode(pin) {
  const res = await fetch('/api/login', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pin }),
  });
  const text = await res.text().catch(() => '');
  let data = {};
  try {
    if (text) data = JSON.parse(text);
  } catch (_) {}
  if (!res.ok && !data.error) {
    data.error = res.status === 404 ? 'API not deployed (404)' : `Server error (${res.status})`;
  }
  return { status: res.status, ...data };
}

export async function requireAuth(allowedRoles = ['viviiii', 'bittu']) {
  try {
    const res = await fetch('/api/session', {
      method: 'GET',
      credentials: 'same-origin',
      cache: 'no-store',
    });
    if (!res.ok) {
      window.location.replace('index.html');
      return null;
    }
    const data = await res.json();
    const role = data?.role;
    if (!role || !allowedRoles.includes(role)) {
      if (role === 'decoy') window.location.replace('notes.html');
      else if (role === 'viviiii') window.location.replace('letters.html');
      else window.location.replace('index.html');
      return null;
    }
    return role;
  } catch (_) {
    window.location.replace('index.html');
    return null;
  }
}

export async function logout() {
  try {
    await fetch('/api/logout', { method: 'POST', credentials: 'same-origin' });
  } catch (_) {}
  window.location.href = 'index.html';
}
