// PRC Countersanctions Ledger: state, URL hash, stat strip and wiring.
import { addExportBar } from '../../../shared/js/export.js';
import { countUp } from '../../../shared/js/motion.js';
import { ACTIONS, EVENTS, EXCLUDED, RETRIEVED, BODY, BODY_KEYS, CAT, CAT_KEYS, LINK, actById, targetByKey, rollup, median, visible, fmtD } from './model.js';
import { createTimeline } from './timeline.js';
import { createScatter } from './scatter.js';
import { renderTargets, renderActions, renderDetail, renderTarget, csvActions, csvTargets } from './ledger.js';

const DEFAULTS = () => ({ cat: 'all', body: 'all', link: 'all', q: '', sel: 'a251226', tk: null, view: 'targets' });
const S = DEFAULTS();
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = id => document.getElementById(id);
const LINK_OPTS = [['all', 'Any trigger status'], ['linked', 'Named or inferred'], ...Object.keys(LINK).map(k => [k, LINK[k].label])];

// ---- URL hash: #c=arms&b=MFA&l=named&a=a240522&t=<target key>&v=actions
function readHash() {
  const q = new URLSearchParams(location.hash.slice(1));
  if (CAT_KEYS.includes(q.get('c'))) S.cat = q.get('c');
  if (BODY_KEYS.includes(q.get('b'))) S.body = q.get('b');
  if (LINK_OPTS.some(([k]) => k === q.get('l'))) S.link = q.get('l');
  if (actById[q.get('a')]) S.sel = q.get('a');
  if (targetByKey[q.get('t')]) S.tk = q.get('t');
  if (q.get('v') === 'actions') S.view = 'actions';
}
function writeHash() {
  const q = new URLSearchParams();
  if (S.cat !== 'all') q.set('c', S.cat);
  if (S.body !== 'all') q.set('b', S.body);
  if (S.link !== 'all') q.set('l', S.link);
  if (S.tk) q.set('t', S.tk); else if (S.sel) q.set('a', S.sel);
  if (S.view !== 'targets') q.set('v', S.view);
  history.replaceState(null, '', q.toString() ? '#' + q : location.pathname + location.search);
}

// ---- Stat strip
let counted = false;
function stats(acts, targets) {
  const lagged = acts.filter(a => a.lag != null);
  const named = lagged.filter(a => a.link === 'named');
  const med = median(lagged.map(a => a.lag));
  const medN = median(named.map(a => a.lag));
  const by = k => acts.filter(a => a.body === k).length;
  const kinds = k => targets.filter(t => t.kind === k).length;
  const listings = acts.reduce((s, a) => s + a.targets.length, 0);
  const span = acts.length ? `${acts[0].date.slice(0, 4)}–${acts[acts.length - 1].date.slice(0, 4)}` : '';
  $('tiles').innerHTML = `
    <div class="t-a"><dt>Actions</dt><dd class="num" data-v="${acts.length}">${acts.length}</dd>
      <small>${span ? span + ': ' : ''}${by('MFA')} Foreign Ministry, ${by('MOFCOM-UEL')} Unreliable Entity List, ${by('MOFCOM-ECL')} export-control list, ${by('TAO')} Taiwan Affairs Office.</small></div>
    <div class="t-t"><dt>Distinct named targets</dt><dd class="num" data-v="${targets.length}">${targets.length}</dd>
      <small>${kinds('firm')} companies, ${kinds('exec')} executives, ${targets.length - kinds('firm') - kinds('exec')} other people and bodies; ${listings} listings in all. <button type="button" data-go="targets">Most-hit targets</button></small></div>
    <div class="t-l"><dt>Median lag</dt><dd>${med == null ? 'n/a' : `<span class="num" data-v="${med}">${med}</span> days`}</dd>
      <small>${lagged.length ? `From the U.S. event to the PRC action, over ${lagged.length} actions with a named or inferred trigger. Named triggers only: ${medN == null ? 'none in view' : `${medN} days (${named.length} actions)`}.` : 'No action in this view has a dated trigger.'}</small></div>
    <div class="t-s"><dt>Trigger stated</dt><dd><span class="num" data-v="${named.length}">${named.length}</span> of ${acts.length}</dd>
      <small>${acts.filter(a => a.link === 'recent').length} cite a sale or aid "recently announced" (TSM infers which); ${acts.filter(a => a.link === 'general').length} give no event; ${acts.filter(a => a.link === 'none').length} give no Taiwan ground. <button type="button" data-go="general">Show unlinked</button></small></div>`;
  if (!counted) $('tiles').querySelectorAll('[data-v]').forEach(d => countUp(d, Number(d.dataset.v), { from: 0, ms: 700, fmt: v => String(Math.round(v * 2) / 2) }));
  counted = true;
  $('tiles').querySelectorAll('[data-go]').forEach(b => b.onclick = () => {
    if (b.dataset.go === 'targets') apply({ view: 'targets' }, 'ledger-h');
    else apply({ link: 'general', view: 'actions' }, 'ledger-h');
  });
}

const tl = createTimeline($('timeline'), $('tl-tip'), { onSelect: id => select(id, true) });
const sc = createScatter($('scatter'), $('sc-tip'), { onSelect: id => select(id, true) });

function buildFilters() {
  $('f-cat').innerHTML = [['all', 'All targets'], ...CAT_KEYS.map(k => [k, CAT[k]])]
    .map(([k, l]) => `<button type="button" data-k="${k}">${l}<small>${(n => `${n} action${n === 1 ? '' : 's'}`)(k === 'all' ? ACTIONS.length : ACTIONS.filter(a => a.cat === k).length)}</small></button>`).join('');
  $('f-cat').querySelectorAll('button').forEach(b => b.onclick = () => apply({ cat: b.dataset.k }));
  $('f-body').innerHTML = [['all', 'All bodies', 'var(--ink)'], ...BODY_KEYS.map(k => [k, BODY[k].label, BODY[k].color])]
    .map(([k, l, c]) => `<button type="button" data-k="${k}" style="border-left-color:${c}">${l}</button>`).join('');
  $('f-body').querySelectorAll('button').forEach(b => b.onclick = () => apply({ body: b.dataset.k }));
  $('f-link').innerHTML = LINK_OPTS.map(([k, l]) => `<option value="${k}">${l}</option>`).join('');
  $('f-link').onchange = () => apply({ link: $('f-link').value });
  $('f-q').oninput = () => apply({ q: $('f-q').value });
  document.querySelectorAll('[data-view]').forEach(b => b.onclick = () => apply({ view: b.dataset.view }));
  $('t-more').onclick = () => { S.all = !S.all; render(); };
  $('reset').onclick = () => { Object.assign(S, DEFAULTS()); $('f-q').value = ''; render(); };
}

function syncFilters(acts) {
  $('f-cat').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.k === S.cat)));
  $('f-body').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.k === S.body)));
  $('f-link').value = S.link;
  document.querySelectorAll('[data-view]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.view === S.view)));
  $('t-wrap').hidden = S.view !== 'targets';
  $('a-wrap').hidden = S.view !== 'actions';
  const parts = [S.cat !== 'all' && CAT[S.cat].toLowerCase(), S.body !== 'all' && BODY[S.body].label, S.link !== 'all' && LINK_OPTS.find(o => o[0] === S.link)[1].toLowerCase(), S.q && `"${S.q}"`].filter(Boolean);
  $('filter-read').textContent = `Showing ${acts.length} of ${ACTIONS.length} actions${parts.length ? ': ' + parts.join(', ') : ''}.`;
}

let acts = [], targets = [];
function render() {
  acts = visible(S);
  targets = rollup(acts);
  stats(acts, targets);
  tl.update(EVENTS, acts, S.sel);
  sc.update(acts, S.sel);
  renderTargets($('t-body'), S.all ? targets : targets.slice(0, 25), S.tk, k => selectTarget(k));
  $('t-more').hidden = targets.length <= 25;
  $('t-more').textContent = S.all ? 'Show the 25 most-named only' : `Show all ${targets.length} targets`;
  $('t-more').setAttribute('aria-expanded', String(!!S.all));
  renderActions($('a-body'), acts, S.sel, id => select(id, false));
  showDetail();
  syncFilters(acts);
  writeHash();
}

function showDetail() {
  if (S.tk && targetByKey[S.tk]) renderTarget($('detail'), targetByKey[S.tk], id => select(id, false));
  else renderDetail($('detail'), S.sel ? actById[S.sel] : null);
}

function select(id, fromChart) {
  S.sel = id; S.tk = null;
  tl.update(EVENTS, acts, S.sel);
  sc.update(acts, S.sel);
  showDetail();
  document.querySelectorAll('#a-body tr').forEach(tr => tr.classList.toggle('on', tr.dataset.id === id));
  document.querySelectorAll('#t-body tr').forEach(tr => tr.classList.remove('on'));
  writeHash();
  if (fromChart && matchMedia('(max-width: 1020px)').matches) $('detail').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'nearest' });
}

function selectTarget(k) {
  S.tk = k;
  showDetail();
  document.querySelectorAll('#t-body tr').forEach(tr => tr.classList.toggle('on', tr.dataset.k === k));
  writeHash();
  if (matchMedia('(max-width: 1020px)').matches) $('detail').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'nearest' });
}

function apply(set, scrollTo) {
  Object.assign(S, set);
  render();
  if (scrollTo) $(scrollTo).scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
}

// Excluded list in the Method panel
$('excluded').innerHTML = EXCLUDED.map(([when, who, why]) => `<li><b>${when}:</b> ${who}. ${why}</li>`).join('');

readHash();
buildFilters();
$('asof').textContent = fmtD(RETRIEVED);
$('copy-link').onclick = async e => {
  const b = e.currentTarget;
  try { await navigator.clipboard.writeText(location.href); b.textContent = 'Link copied'; } catch { b.textContent = 'Copy the address bar'; }
  setTimeout(() => { b.textContent = 'Copy link to this view'; }, 1800);
};
const NOTE = `Data: TSM, PRC Countersanctions Ledger (PRC MFA, MOFCOM and TAO official texts; U.S. notifications via DSCA), as of ${fmtD(RETRIEVED)}`;
addExportBar($('tlbox'), { target: () => $('timeline'), note: NOTE, title: 'U.S. arms announcements and PRC countersanctions, 2019–2026' });
addExportBar($('scbox'), { target: () => $('scatter'), note: NOTE + '. Severity is a TSM ordinal scale.', title: 'Size of the U.S. announcement vs. severity of the PRC response' });
addExportBar($('ledger-x'), { csv: () => csvTargets(targets), csvLabel: 'Copy targets as CSV' });
addExportBar($('ledger-x'), { csv: () => csvActions(acts), csvLabel: 'Copy actions as CSV' });
render();
addEventListener('hashchange', () => { Object.assign(S, DEFAULTS()); readHash(); render(); });
