const form = document.querySelector('form');
chrome.storage.local.get(['endpoint', 'token']).then(values => {
  if (values.endpoint) form.elements.endpoint.value = values.endpoint;
  if (values.token) form.elements.token.value = values.token;
});
form.addEventListener('submit', async event => {
  event.preventDefault();
  const status = document.querySelector('#status');
  status.textContent = 'Connecting…';
  try {
    const u = new URL(form.elements.endpoint.value);
    if (u.protocol !== 'https:' && !(u.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(u.hostname)))
      throw new Error('Use HTTPS, or a companion on this machine (localhost).');
    const endpoint = u.origin;
    // A companion elsewhere needs access to its own address, granted here for that address only.
    if (u.protocol === 'https:' && !await chrome.permissions.request({ origins: [`https://${u.hostname}/*`] }))
      throw new Error('Copycat needs access to that address to reach your companion.');
    const token = form.elements.token.value.trim();
    const response = await fetch(`${endpoint}/api/pages`, { method: 'POST', credentials: 'include', headers: {
      'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: '{}' });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error);
    await chrome.storage.local.set({ endpoint, token });
    status.textContent = `Connected · ${data.pages.length} page(s)${data.sandbox ? ' · Sandbox source' : ''}. Open your page to begin.`;
  } catch (error) { status.textContent = error.message; }
});
