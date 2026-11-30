import { requireAuth } from './auth.js';
import { fetchVaultState } from './storage.js';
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

const role = await requireAuth(['viviiii']);
if (role) {
  const validTabs = ['letters', 'chat'];
  const hashTab = window.location.hash.replace('#', '');
  let activeTab = validTabs.includes(hashTab) ? hashTab : 'letters';

  const sections = {
    letters: document.getElementById('tab-letters'),
    chat: document.getElementById('tab-chat'),
  };

  let chatView = null;
  let lettersView = null;
  let lastErr = '';

  function switchTab(tabId) {
    if (!validTabs.includes(tabId)) return;
    activeTab = tabId;
    Object.entries(sections).forEach(([id, el]) => {
      if (el) el.classList.toggle('hidden', id !== tabId);
    });
    document.body.classList.toggle('pb-24', tabId !== 'chat');
    document.body.classList.toggle('sm:pb-28', tabId !== 'chat');
    if (window.location.hash !== `#${tabId}`) {
      history.replaceState(null, '', `#${tabId}`);
    }
    setShellActiveTab(tabId);
    if (tabId === 'chat') chatView?.onShow();
    refresh();
  }

  mountSharedShell({
    role,
    initialTab: activeTab,
    onTabChange: switchTab,
  });

  lettersView = initLettersView({ userRole: role });
  chatView = initChatView({
    userRole: role,
    isVisible: () => activeTab === 'chat',
  });

  Object.entries(sections).forEach(([id, el]) => {
    if (el) el.classList.toggle('hidden', id !== activeTab);
  });
  document.body.classList.toggle('pb-24', activeTab !== 'chat');
  document.body.classList.toggle('sm:pb-28', activeTab !== 'chat');

  let pollTimer = null;
  async function refresh() {
    try {
      const data = await fetchVaultState(role);
      lastErr = '';
      lettersView.applyState(data);
      chatView.applyState(data);
      updatePartnerPresenceUI(data.partnerPresence, role);
      if (data.pulse) processIncomingPulse(data.pulse, role);
      updateChatBadge(data.chat?.messages || [], role, activeTab);
    } catch (err) {
      const msg = err?.message || 'Could not load';
      if (msg !== lastErr) {
        lastErr = msg;
        showToast(msg);
      }
    }
  }

  function scheduleLoop() {
    clearTimeout(pollTimer);
    pollTimer = setTimeout(async () => {
      await refresh();
      scheduleLoop();
    }, activeTab === 'chat' ? 2800 : 6500);
  }

  await refresh();
  scheduleLoop();
}
