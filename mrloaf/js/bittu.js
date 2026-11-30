import { requireAuth } from './auth.js';
import {
  fetchLiveState,
  getCachedLettersLocal,
  getLastLocalLettersRev,
  setLastLocalLettersRev,
  syncLettersIncremental,
} from './storage.js';
import {
  mountSharedShell,
  processIncomingPulse,
  setShellActiveTab,
  showToast,
  updateChatBadge,
  updatePartnerPresenceUI,
} from './shell.js';
import { initChatView } from './chat-view.js';
import { initLettersView } from './letters-view.js';
import { initWriteView } from './write-view.js';

const role = await requireAuth(['bittu']);
if (role) {
  const validTabs = ['chat', 'sent', 'write'];
  const hashTab = window.location.hash.replace('#', '');
  let activeTab = validTabs.includes(hashTab) ? hashTab : 'chat';

  const sections = {
    chat: document.getElementById('tab-chat'),
    sent: document.getElementById('tab-sent'),
    write: document.getElementById('tab-write'),
  };

  let chatView = null;
  let lettersView = null;
  let lastErr = '';
  let lastLettersSyncAt = 0;
  let isSyncingLetters = false;

  function switchTab(tabId) {
    if (!validTabs.includes(tabId)) return;
    activeTab = tabId;
    Object.entries(sections).forEach(([id, el]) => {
      if (el) el.classList.toggle('hidden', id !== tabId);
    });
    if (window.location.hash !== `#${tabId}`) {
      history.replaceState(null, '', `#${tabId}`);
    }
    setShellActiveTab(tabId);
    if (tabId === 'chat') chatView?.onShow();
    if (tabId === 'sent') syncLetters();
    refreshLive();
  }

  mountSharedShell({
    role,
    initialTab: activeTab,
    onTabChange: switchTab,
  });

  chatView = initChatView({
    userRole: role,
    isVisible: () => activeTab === 'chat',
  });
  lettersView = initLettersView({ userRole: role });
  initWriteView({
    onSent: () => switchTab('sent'),
  });

  Object.entries(sections).forEach(([id, el]) => {
    if (el) el.classList.toggle('hidden', id !== activeTab);
  });

  // Render cached letters immediately from IndexedDB
  const initialCached = await getCachedLettersLocal();
  if (initialCached.length) {
    lettersView.applyState({ letters: initialCached });
  }

  async function syncLetters(forceChangedIds = []) {
    if (isSyncingLetters) return;
    isSyncingLetters = true;
    try {
      const letters = await syncLettersIncremental(forceChangedIds);
      lastLettersSyncAt = Date.now();
      lettersView.applyState({ letters });
    } catch (_) {}
    finally {
      isSyncingLetters = false;
    }
  }

  async function refreshLive() {
    try {
      const live = await fetchLiveState(role);
      lastErr = '';
      chatView.applyState(live);
      updatePartnerPresenceUI(live.partnerPresence, role);
      if (live.pulse) processIncomingPulse(live.pulse, role);
      updateChatBadge(live.chat?.messages || [], role, activeTab);

      const remoteRev = Number(live.lettersMeta?.rev || 0);
      const localRev = await getLastLocalLettersRev();
      if (remoteRev > localRev) {
        await setLastLocalLettersRev(remoteRev);
        await syncLetters(live.lettersMeta?.changedId ? [live.lettersMeta.changedId] : []);
      } else if (Date.now() - lastLettersSyncAt > 30000) {
        await syncLetters();
      }
    } catch (err) {
      const msg = err?.message || 'Could not load';
      if (msg !== lastErr) {
        lastErr = msg;
        showToast(msg);
      }
    }
  }

  let pollTimer = null;
  function scheduleLoop() {
    clearTimeout(pollTimer);
    pollTimer = setTimeout(async () => {
      if (!document.hidden) await refreshLive();
      scheduleLoop();
    }, activeTab === 'chat' ? 3000 : 6000);
  }

  await syncLetters();
  await refreshLive();
  scheduleLoop();
}
