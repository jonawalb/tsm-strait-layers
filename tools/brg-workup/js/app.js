// Form → brg-relay Worker, which queues the job. Status comes from the Worker's /status/<id>.
const RELAY = 'https://brg-relay.brg-relay.workers.dev';           // set after the Worker is deployed
const SITEKEY = '0x4AAAAAAGvg8ECMmDlkWyfy';                       // Turnstile site key (public)
const METHOD = 'https://github.com/jonawalb/tsm-strait-layers/tree/main/tools/brg-workup/method';
const STORE = 'brg-jobs';
const ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

const form = document.getElementById('brg-form');
const msg = document.getElementById('brg-msg');
const box = document.getElementById('brg-status');
const list = document.getElementById('brg-list');
document.getElementById('brg-repo').href = METHOD;
localStorage.removeItem('brg-requests'); // list from the earlier issue-number version

let widget = null;
function mountCaptcha() {
  if (window.turnstile) widget = window.turnstile.render('#brg-captcha', { sitekey: SITEKEY });
  else setTimeout(mountCaptcha, 200);
}
mountCaptcha();

const mine = () => {
  try { return JSON.parse(localStorage.getItem(STORE) || '[]').filter((r) => r && ID_RE.test(r.id)); } catch { return []; }
};
const remember = (id, battle) =>
  localStorage.setItem(STORE, JSON.stringify([{ id, battle, at: new Date().toISOString() }, ...mine().filter((r) => r.id !== id)].slice(0, 20)));

function esc(s) { return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

async function statusOf(id) {
  const r = await fetch(`${RELAY}/status/${id}`, { cache: 'no-store' });
  if (r.status === 404) return { status: 'missing' };
  if (!r.ok) throw new Error('status ' + r.status);
  return r.json();
}

// Only accept download links that point back at the relay's own /file/ endpoint.
function safeDownload(url, id) {
  return url === `${RELAY}/file/${id}` ? url : null;
}

async function render() {
  const rs = mine();
  box.hidden = rs.length === 0;
  list.innerHTML = rs.map((r) => `<li id="brg-r${r.id}"><strong>${esc(r.battle)}</strong> <span>(checking…)</span></li>`).join('');
  for (const r of rs) {
    const span = document.getElementById('brg-r' + r.id).querySelector('span');
    try {
      const s = await statusOf(r.id);
      const dl = s.status === 'done' && s.download ? safeDownload(s.download, r.id) : null;
      if (dl) span.innerHTML = `— <a href="${esc(dl)}">Download the workup (.docx)</a>`;
      else if (s.status === 'failed') span.textContent = '— could not be completed. Contact the TSM team.';
      else if (s.status === 'missing') span.textContent = '— not found';
      else if (s.status === 'claimed') span.textContent = '— in progress. Runs take 10 to 60 minutes; this page checks every minute.';
      else span.textContent = '— received, waiting to start. This page checks every minute.';
    } catch { span.textContent = '— status unavailable right now'; }
  }
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const d = new FormData(form);
  const get = (k) => String(d.get(k) || '').trim();
  const payload = { battle: get('battle'), sides: get('sides'), dates: get('dates'), paragraph: get('paragraph'), passcode: get('passcode'),
    turnstileToken: widget !== null && window.turnstile ? window.turnstile.getResponse(widget) : '' };
  if (!payload.battle || !payload.paragraph) { msg.textContent = 'Battle and paragraph are required.'; return; }
  if (!payload.passcode) { msg.textContent = 'Enter the analyst passcode.'; return; }
  if (!payload.turnstileToken) { msg.textContent = 'Complete the check above the button.'; return; }
  msg.textContent = 'Sending…';
  try {
    const r = await fetch(`${RELAY}/request`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !ID_RE.test(j.id || '')) { msg.textContent = j.error || 'The request could not be sent.'; }
    else { msg.textContent = 'Request received.'; remember(j.id, payload.battle); form.reset(); render(); }
  } catch { msg.textContent = 'The request could not be sent. Check your connection and try again.'; }
  if (window.turnstile && widget !== null) window.turnstile.reset(widget);
});

render();
setInterval(render, 60000);

// Shared library of finished workups (passcode-gated list from the relay).
const libForm = document.getElementById('brg-lib-form');
const libMsg = document.getElementById('brg-lib-msg');
const libList = document.getElementById('brg-lib-list');
async function loadLibrary(pass) {
  libMsg.textContent = 'Loading…';
  try {
    const r = await fetch(`${RELAY}/library`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ passcode: pass }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { libMsg.textContent = j.error || 'Could not load the list.'; libList.innerHTML = ''; return; }
    const items = (j.items || []).filter((i) => ID_RE.test(i.id) && safeDownload(i.download, i.id));
    libMsg.textContent = items.length ? '' : 'No completed workups yet.';
    libList.innerHTML = items.map((i) => {
      const day = String(i.done || '').slice(0, 10);
      const meta = [i.sides, i.dates, day && 'finished ' + day].filter(Boolean).map(esc).join(' · ');
      return `<li><strong>${esc(i.battle)}</strong> — <a href="${esc(i.download)}">Download (.docx)</a><br><span class="fine">${meta}</span></li>`;
    }).join('');
  } catch { libMsg.textContent = 'Could not load the list. Check your connection.'; }
}
libForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const pass = String(new FormData(libForm).get('libpass') || '').trim();
  if (!pass) { libMsg.textContent = 'Enter the analyst passcode.'; return; }
  sessionStorage.setItem('brg-pass', pass);
  loadLibrary(pass);
});
if (sessionStorage.getItem('brg-pass')) loadLibrary(sessionStorage.getItem('brg-pass'));
