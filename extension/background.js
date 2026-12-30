async function settings() {
  const { endpoint, token } = await chrome.storage.local.get(['endpoint', 'token']);
  if (!endpoint || !token) throw new Error('Open Copycat extension options and pair your companion.');
  return { endpoint, token };
}
// Operations the page may ask for. Saves can rebuild the page, so they get longer.
const OPERATIONS = { source: 15000, comments: 15000, comment: 15000, status: 15000, agent: 30000, 'agent-result': 15000, build: 310000,
  // Live conversation, routines, and shared drafts.
  chat: 15000, 'chat-send': 30000, 'chat-status': 15000, 'chat-stop': 15000, 'chat-answer': 15000, 'chat-reset': 15000, 'chat-sync': 15000,
  'chat-attachment': 30000, 'chat-routine-save': 15000, 'chat-routine-remove': 15000, 'chat-profile': 15000,
  'draft-open': 15000, 'draft-change': 15000, 'draft-poll': 15000, 'draft-discard': 15000,
  // Assets, diagrams, and PDF export.
  asset: 30000, diagrams: 15000, diagram: 60000, pdf: 120000,
  // Guarded publishing: the page asks; the companion decides and runs its own configured command.
  'publish-preview': 15000, publish: 30000, 'publish-status': 15000,
  // History: versions to look back at. Putting one back is a draft edit in the page; nothing is written.
  versions: 15000, version: 15000, 'version-name': 15000,
  // Work sent to a runner the companion's config names: listed, created, sent, cancelled, asked after.
  work: 15000, 'work-create': 45000, 'work-send': 45000, 'work-cancel': 45000, 'work-refresh': 60000, 'work-verify': 15000, 'work-evidence': 15000 };
async function api(operation, data) {
  const { endpoint, token } = await settings();
  const response = await fetch(`${endpoint}/api/${operation}`, { method: 'POST', credentials: 'include',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(data), signal: AbortSignal.timeout(operation === 'save' ? 310000 : OPERATIONS[operation] || 15000) });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error);
  return result;
}
chrome.action.onClicked.addListener(async tab => {
  try {
    await settings();
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['markdown.js', 'formatting.js', 'html.js', 'chat.js', 'editor.js'] });
    await chrome.tabs.sendMessage(tab.id, { type: 'copycat:open' });
    await chrome.action.setBadgeText({ tabId: tab.id, text: '' });
  } catch (error) {
    await chrome.action.setBadgeText({ tabId: tab.id, text: '!' });
    await chrome.action.setTitle({ tabId: tab.id, title: error.message });
    await chrome.runtime.openOptionsPage();
  }
});
chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (!sender.tab || !['copycat:page', 'copycat:save', 'copycat:api', 'copycat:draft:get', 'copycat:draft:set', 'copycat:capture'].includes(message.type)) return;
  (async () => {
    // The tab identity, never a page-supplied URL, determines which source may be edited.
    const u = new URL(sender.tab.url);
    const url = u.origin + u.pathname;
    if (!['https:', 'http:'].includes(u.protocol)) throw new Error('Open a web page to edit.');
    const key = `draft:${url}`;
    if (message.type === 'copycat:draft:get') return (await chrome.storage.local.get(key))[key] || null;
    if (message.type === 'copycat:draft:set') {
      if (message.draft) await chrome.storage.local.set({ [key]: message.draft });
      else await chrome.storage.local.remove(key);
      return {};
    }
    // A screenshot of what the tab shows, for a request's evidence (docs/feedback.md). Only of
    // the tab that asked, which the person opened Copycat on.
    if (message.type === 'copycat:capture') return chrome.tabs.captureVisibleTab(sender.tab.windowId, { format: 'png' });
    if (message.type === 'copycat:page') return api('page', { url });
    if (message.type === 'copycat:api') {
      if (!Object.hasOwn(OPERATIONS, message.operation)) throw new Error('Unknown Copycat operation.');
      return api(message.operation, { ...(message.data || {}), url });
    }
    return api('save', { ...message.data, url });
  })().then(data => respond({ data }), error => respond({ error: error.message }));
  return true;
});
