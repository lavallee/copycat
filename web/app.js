const api = async (operation, data = {}) => {
  const response = await fetch(`/api/${operation}`, { method: 'POST', headers: {
    'Content-Type': 'application/json', Authorization: `Bearer ${sessionStorage.getItem('copycat-token') || ''}` }, body: JSON.stringify(data) });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error);
  return result;
};
const el = (tag, text, className) => { const n = document.createElement(tag); n.textContent = text; if (className) n.className = className; return n; };
if (location.pathname === '/preview') {
  const url = new URL(location.href).searchParams.get('url');
  if (!sessionStorage.getItem('copycat-token')) location.replace('/');
  else {
    const script = document.createElement('script'); script.src = '/editor.js';
    script.onload = () => Copycat.open({ page: () => api('page', { url }), save: data => api('save', data),
      call: (operation, data = {}) => api(operation, { ...data, url }),
      getDraft: async () => JSON.parse(localStorage.getItem(`copycat:${url}`) || 'null'),
      setDraft: async draft => draft ? localStorage.setItem(`copycat:${url}`, JSON.stringify(draft)) : localStorage.removeItem(`copycat:${url}`) });
    // Bold and italic for JSX text (extension/formatting.js) must be there before the editor opens.
    const formatting = document.createElement('script'); formatting.src = '/formatting.js';
    formatting.onload = formatting.onerror = () => document.head.append(script);
    document.head.append(formatting);
  }
} else {
  async function connect() {
    const data = await api('pages');
    document.querySelector('#pair').hidden = true;
    document.querySelector('#connection').textContent = data.sandbox ? 'CONNECTED / SANDBOX' : 'CONNECTED / SOURCE';
    const list = document.querySelector('#pages'); list.hidden = false; list.replaceChildren();
    for (const page of data.pages) {
      const row = el('article', '', 'page');
      const content = el('div', '');
      content.append(el('span', data.sandbox ? 'SANDBOX · SOURCE COPY' : 'SOURCE CONNECTED', 'badge'), el('h3', page.name), el('p', new URL(page.url).hostname + new URL(page.url).pathname));
      const actions = el('div', '', 'actions');
      const preview = el('a', data.sandbox ? 'Try the editor →' : 'Inspect captured page →', 'action primary');
      preview.href = `/preview?url=${encodeURIComponent(page.url)}`;
      const live = el('a', 'Open live page ↗', 'action'); live.href = page.url; live.target = '_blank'; live.rel = 'noopener noreferrer';
      actions.append(preview, live); row.append(content, actions); list.append(row);
    }
  }
  document.querySelector('#pair').addEventListener('submit', async event => {
    event.preventDefault();
    sessionStorage.setItem('copycat-token', document.querySelector('#token').value.trim());
    try { await connect(); } catch (error) { document.querySelector('#error').textContent = error.message; sessionStorage.removeItem('copycat-token'); }
  });
  if (sessionStorage.getItem('copycat-token')) connect().catch(() => sessionStorage.removeItem('copycat-token'));
}
