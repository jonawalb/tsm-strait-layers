// Form -> brg-relay Worker (queue in Cloudflare KV) -> Mac mini runner -> .docx served by the Worker. No GitHub.
const RELAY = 'https://brg-relay.REPLACE.workers.dev';   // set after the Worker is deployed
const SITEKEY = 'REPLACE_TURNSTILE_SITEKEY';                       // Turnstile site key (public)
const METHOD = 'https://github.com/jonawalb/tsm-strait-layers' + '/tree/main/tools/brg-workup/method';
const STORE = 'brg-requests';

const form = document.getElementById('brg-form');
const msg = document.getElementById('brg-msg');
const box = document.getElementById('brg-status');
const list = document.getElementById('brg-list');
document.getElementById('brg-repo').href = METHOD;

let widget = null;
function mountCaptcha() {
  if (window.turnstile) widget = window.turnstile.render('#brg-captcha', { sitekey: SITEKEY });
  else setTimeout(mountCaptcha, 200);
}
mountCaptcha();

const mine = () => JSON.parse(localStorage.getItem(STORE) || '[]');
const remember = (n, battle) => localStorage.setItem(STORE, JSON.stringify([{ n, battle }, ...mine().filter((r) => r.n !== n)].slice(0, 20)));

function esc(s) { return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

async function statusOf(id) {
  const r = await fetch(`${RELAY}/status/${id}`);
  if (!r.ok) throw new Error('status');
  return r.json();
}

async function render() {
  const rs = mine();
  box.hidden = rs.length === 0;
  list.innerHTML = rs.map((r) => `<li id="brg-r${esc(r.n)}"><strong>${esc(r.battle)}</strong> <span>(checking…)</span></li>`).join('');
  for (const r of rs) {
    const span = document.getElementById('brg-r' + r.n).querySelector('span');
    try {
      const j = await statusOf(r.n);
      if (j.status === 'done' && j.download) span.innerHTML = `— <a href="${esc(j.download)}">Download the workup (.docx)</a>`;
      else if (j.status === 'failed') span.textContent = '— the run failed. Submit it again.';
      else if (j.status === 'queued') span.textContent = '— waiting to start. Runs take 10 to 60 minutes; this page checks every minute.';
      else span.textContent = '— in progress. Runs take 10 to 60 minutes; this page checks every minute.';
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
    const r = await fetch(RELAY + '/request', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.id) { msg.textContent = j.error || 'The request could not be sent.'; }
    else { msg.textContent = 'Request received. It appears under Your requests below.'; remember(j.id, payload.battle); form.reset(); render(); }
  } catch { msg.textContent = 'The request could not be sent. Check your connection and try again.'; }
  if (window.turnstile && widget !== null) window.turnstile.reset(widget);
});

render();
setInterval(render, 60000);
