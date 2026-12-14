// Form → brg-relay Worker → GitHub issue (filed as 3gd-tsm-jem). Status read from GitHub's public API.
const RELAY = 'https://brg-relay.REPLACE.workers.dev/request';   // set after the Worker is deployed
const SITEKEY = 'REPLACE_TURNSTILE_SITEKEY';                       // Turnstile site key (public)
const REPO = 'jonawalb/tsm-strait-layers';
const METHOD = 'https://github.com/' + REPO + '/tree/main/tools/brg-workup/method';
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

async function statusOf(n) {
  const api = `https://api.github.com/repos/${REPO}/issues/${n}`;
  const [issue, comments] = await Promise.all([
    fetch(api).then((r) => (r.ok ? r.json() : null)),
    fetch(api + '/comments?per_page=100').then((r) => (r.ok ? r.json() : [])),
  ]);
  let docx = null;
  for (const c of comments) {
    const m = (c.body || '').match(/https:\/\/[^\s)<>"]+\.docx/);
    if (m && c.author_association !== 'NONE') docx = m[0];
  }
  return { issue, docx };
}

async function render() {
  const rs = mine();
  box.hidden = rs.length === 0;
  list.innerHTML = rs.map((r) => `<li id="brg-r${r.n}"><strong>Request #${r.n}</strong> received: ${esc(r.battle)} <span>(checking…)</span></li>`).join('');
  for (const r of rs) {
    const li = document.getElementById('brg-r' + r.n);
    try {
      const { issue, docx } = await statusOf(r.n);
      const span = li.querySelector('span');
      if (docx) span.innerHTML = `— <a href="${esc(docx)}">Download the workup (.docx)</a>`;
      else if (issue && issue.state === 'closed') span.textContent = '— closed without a file';
      else span.textContent = '— in progress. Runs take 10 to 60 minutes; this page checks every minute.';
    } catch { li.querySelector('span').textContent = '— status unavailable right now'; }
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
    const r = await fetch(RELAY, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.number) { msg.textContent = j.error || 'The request could not be sent.'; }
    else { msg.textContent = `Request #${j.number} received.`; remember(j.number, payload.battle); form.reset(); render(); }
  } catch { msg.textContent = 'The request could not be sent. Check your connection and try again.'; }
  if (window.turnstile && widget !== null) window.turnstile.reset(widget);
});

render();
setInterval(render, 60000);
