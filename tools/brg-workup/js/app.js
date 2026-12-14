const REPO = 'https://github.com/jonawalb/tsm-strait-layers';
const METHOD = REPO + '/tree/main/tools/brg-workup/method';
const form = document.getElementById('brg-form');
const msg = document.getElementById('brg-msg');
document.getElementById('brg-repo').href = METHOD;
form.addEventListener('submit', (e) => {
  e.preventDefault();
  const d = new FormData(form);
  const battle = (d.get('battle') || '').trim();
  const paragraph = (d.get('paragraph') || '').trim();
  if (!battle || !paragraph) { msg.textContent = 'Battle and paragraph are required.'; return; }
  const q = new URLSearchParams({ template: 'workup-request.yml', title: 'Workup: ' + battle,
    battle, sides: (d.get('sides') || '').trim(), dates: (d.get('dates') || '').trim(), paragraph });
  const url = REPO + '/issues/new?' + q.toString();
  if (url.length > 7000) { msg.textContent = 'The paragraph is too long for a link. Shorten it, or open the repository and paste it into the form there.'; return; }
  msg.textContent = '';
  window.open(url, '_blank', 'noopener');
});
