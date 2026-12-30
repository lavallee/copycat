// Opens Copycat on a page served by the Copycat host (no extension needed). The key in
// the page's meta tag is valid only for this server process and its allowed origins.
(() => {
  const key = document.querySelector('meta[name="copycat-host"]')?.content;
  if (!key || !globalThis.Copycat) return;
  const api = async (operation, data = {}) => {
    let response;
    try {
      response = await fetch(`/api/${operation}`, { method: 'POST', credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
        body: JSON.stringify({ ...data, url: location.origin + location.pathname }) });
    } catch { throw new Error('The editor server did not answer. Check that it is running.'); }
    const result = await response.json().catch(() => ({ error: response.status === 401 || response.status === 403
      ? 'This editing session has expired. Reload the page.' : 'The editor server did not answer.' }));
    if (response.status === 401) throw new Error('This editing session has ended (the editor restarted). Reload the page; your draft is kept.');
    if (!response.ok) throw new Error(result.error || 'The editor could not complete that.');
    return result;
  };
  // One draft per site when the server names a draft scope (every page of a served
  // artifact), so an edit made on one page survives moving to another. A draft kept
  // under this page's own path by an earlier editor is moved into the scope once and
  // its old copy kept under copycat:migrated:, which the editor offers for export.
  let draftKey = `copycat:draft:${location.pathname}`;
  const scopeDraft = scope => {
    if (!scope) return;
    const key = `copycat:draft:${scope}`;
    try {
      if (!localStorage.getItem(key)) {
        const legacy = Object.keys(localStorage).filter(k => k.startsWith(`copycat:draft:${scope}`) && k !== key && localStorage.getItem(k) && localStorage.getItem(k) !== 'null')
          .sort((a, b) => (a === `copycat:draft:${location.pathname}` ? -1 : 0) - (b === `copycat:draft:${location.pathname}` ? -1 : 0))[0];
        if (legacy) {
          localStorage.setItem(key, localStorage.getItem(legacy));
          localStorage.setItem(legacy.replace('copycat:draft:', 'copycat:migrated:'), localStorage.getItem(legacy));
          localStorage.removeItem(legacy);
        }
      }
    } catch { /* storage blocked: stay on this page's own key */ return; }
    draftKey = key;
  };
  // Drafts written by earlier editors on this origin are offered for export, never dropped.
  const earlierDrafts = () => {
    try {
      return Object.keys(localStorage).filter(k => k.startsWith('copycat:') && !k.startsWith('copycat:draft:') && !k.startsWith('copycat:chat:') && k !== 'copycat:notice')
        .map(k => ({ key: k, value: localStorage.getItem(k) })).filter(d => d.value && d.value !== 'null');
    } catch { return []; }
  };
  // The page's conversation as a live stream (GET /chat-stream), followed with the shared
  // package's client, which is bundled into web/chat.js: it keeps a copy of the conversation
  // up to date from the server's events, reconnects by itself and resumes from the last event
  // it applied. The key stays here; the editor only gets the handlers. While paused (the page
  // is hidden) no connection is held: the next attempt waits here until resume(), and then
  // carries on from where the stream stopped.
  const follow = globalThis.CopycatChat?.followConversation;
  const chatStream = typeof follow !== 'function' || typeof ReadableStream !== 'function' ? undefined : ({ onStatus, ...handlers }) => {
    let paused = false, release = null;
    const gated = (url, init) => !paused ? fetch(url, init) : new Promise((resolve, reject) => {
      const stop = () => { release = null; reject(init.signal.reason); };
      init.signal?.addEventListener('abort', stop, { once: true });
      release = () => { init.signal?.removeEventListener('abort', stop); resolve(fetch(url, init)); };
    });
    const feed = follow(`/chat-stream?url=${encodeURIComponent(location.origin + location.pathname)}`, { ...handlers, fetch: gated,
      headers: { Authorization: `Bearer ${key}` }, onStatus: (status, detail) => { if (!paused || status === 'closed') onStatus?.(status, detail); } });
    return { close: () => feed.close(), reconnect: () => { if (!paused) feed.reconnect(); },
      pause() { if (paused) return; paused = true; onStatus?.('paused'); feed.reconnect(); },
      resume() { if (!paused) return; paused = false; const go = release; release = null; if (go) go(); else feed.reconnect(); } };
  };
  Copycat.open({
    host: true,
    earlierDrafts,
    page: () => api('page').then(page => { scopeDraft(page.draftScope); return page; }),
    save: data => api('save', data),
    call: (operation, data) => api(operation, data),
    // The shared chat panel (web/chat.js), present when the page has an agent.
    chat: globalThis.CopycatChat,
    chatStream,
    getDraft: async () => JSON.parse(localStorage.getItem(draftKey) || 'null'),
    setDraft: async draft => draft ? localStorage.setItem(draftKey, JSON.stringify(draft)) : localStorage.removeItem(draftKey),
  });
})();
