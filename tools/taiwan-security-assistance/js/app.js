// U.S. Security Assistance to Taiwan: state, URL hash, stat strip and wiring.
import { addExportBar } from '../../../shared/js/export.js';
import { countUp } from '../../../shared/js/motion.js';
import { ROWS, FYS, PROGRAMS, PROG_KEYS, STAGE_ROW_LABEL, AS_OF, byId, funnel, visible, fmtM, fmtD } from './model.js';
import { createFunnel } from './funnel.js';
import { createTimeline } from './timeline.js';
import { renderTable, renderDetail, csvRows } from './ledger.js';

const DEFAULTS = () => ({ view: 'fy', repl: false, stage: 'all', prog: 'all', fy: 'all', q: '', sel: 'pda23', pick: null });
const S = DEFAULTS();
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = id => document.getElementById(id);

// ---- URL hash: #v=all&repl=1&st=ann&p=pda&fy=2024&r=pda24
function readHash() {
  const q = new URLSearchParams(location.hash.slice(1));
  if (q.get('v') === 'all') S.view = 'all';
  if (q.get('repl') === '1') S.repl = true;
  if (['auth', 'app', 'ann', 'del'].includes(q.get('st'))) S.stage = q.get('st');
  if (PROG_KEYS.includes(q.get('p'))) S.prog = q.get('p');
  if (FYS.includes(Number(q.get('fy')))) S.fy = Number(q.get('fy'));
  if (byId[q.get('r')]) S.sel = q.get('r');
}
function writeHash() {
  const q = new URLSearchParams();
  if (S.view !== 'fy') q.set('v', S.view);
  if (S.repl) q.set('repl', '1');
  if (S.stage !== 'all') q.set('st', S.stage);
  if (S.prog !== 'all') q.set('p', S.prog);
  if (S.fy !== 'all') q.set('fy', S.fy);
  if (S.sel) q.set('r', S.sel);
  history.replaceState(null, '', q.toString() ? '#' + q : location.pathname + location.search);
}

// ---- Stat strip (cumulative FY2023 to date); numbers count up once, on first load
let counted = false;
function stats() {
  const F = funnel({ repl: S.repl }).all;
  const Fr = funnel({ repl: true }).all;
  const repl = Fr.app.total - funnel({ repl: false }).all.app.total;
  const pct = v => `${Math.round(v / F.auth.total * 100)}%`;
  const annBy = F.ann.by;
  const nPda = ROWS.filter(r => r.prog === 'pda' && r.stage === 'ann' && r.m && r.f.length).length;
  $('tiles').innerHTML = `
    <div class="t-auth"><dt>Authorized</dt><dd class="num" data-v="${F.auth.total}">${fmtM(F.auth.total)}</dd>
      <small>Ceilings in law for FY${FYS[0]}–FY${FYS[FYS.length - 1]}: FMF grants $2B a year, drawdowns $1B a year, TSCI $300M (FY2025) and $1B (FY2026). Loans not counted.</small></div>
    <div class="t-app"><dt>Appropriated for Taiwan</dt><dd class="num" data-v="${F.app.total}">${fmtM(F.app.total)}</dd>
      <small>${pct(F.app.total)} of the ceilings: FMF and TSCI money designated for Taiwan${S.repl ? `, plus ${fmtM(repl)} to replace U.S. stocks` : `. Another ${fmtM(repl)} refills U.S. stocks sent to Taiwan`} (<button type="button" data-go="repl">${S.repl ? 'leave it out' : 'count it'}</button>).</small></div>
    <div class="t-ann"><dt>Announced or obligated</dt><dd class="num" data-v="${F.ann.total}">${fmtM(F.ann.total)}</dd>
      <small>${pct(F.ann.total)} of the ceilings: ${nPda} drawdowns (${fmtM(annBy.pda || 0)}), ${fmtM(annBy.fmf || 0)} FMF and ${fmtM(annBy.tsci || 0)} TSCI obligated. Senators said in Dec. 2026 that none of the FY2026 money had been obligated. <button type="button" data-go="ann">Show them</button></small></div>
    <div class="t-del"><dt>Delivered</dt><dd>${F.del.reported ? fmtM(F.del.total) : 'Not reported'}</dd>
      <small>DoD's Inspector General confirms drawdown deliveries since Nov. 2023, but no agency reports a value or share delivered. <button type="button" data-go="del">Show the reports</button></small></div>`;
  if (!counted) $('tiles').querySelectorAll('dd[data-v]').forEach(d => countUp(d, Number(d.dataset.v), { from: 0, ms: 700, fmt: fmtM }));
  counted = true;
  $('tiles').querySelectorAll('[data-go]').forEach(b => b.onclick = () => {
    const g = b.dataset.go;
    if (g === 'repl') { S.repl = !S.repl; render(); return; }
    if (g === 'ann') apply({ stage: 'ann', prog: 'all', fy: 'all', sel: 'pda23' }, 'ledger-h');
    if (g === 'del') apply({ stage: 'del', prog: 'all', fy: 'all', sel: 'ig24' }, 'ledger-h');
  });
}

const funnelChart = createFunnel($('funnel'), $('fn-tip'), {
  onPick: ({ fy, stage, prog, id }) => apply({ fy, stage, prog, sel: id, pick: { fy, stage, prog } }, 'ledger-h'),
});
const tl = createTimeline($('timeline'), $('tl-tip'), { onSelect: id => select(id, true) });

function buildFilters() {
  const stg = [['all', 'All stages'], ['auth', 'Authorization'], ['app', 'Appropriation'], ['ann', 'Executive action'], ['del', 'Delivery report']];
  $('f-stage').innerHTML = stg.map(([k, l]) => `<button type="button" data-k="${k}">${l}<small>${k === 'all' ? ROWS.length : ROWS.filter(r => r.stage === k).length} rows</small></button>`).join('');
  $('f-stage').querySelectorAll('button').forEach(b => b.onclick = () => apply({ stage: b.dataset.k, pick: null }));
  $('f-prog').innerHTML = [['all', 'All programs', 'var(--ink)'], ...PROG_KEYS.map(k => [k, PROGRAMS[k].label, PROGRAMS[k].color])]
    .map(([k, l, c]) => `<button type="button" data-k="${k}" style="border-left-color:${c}">${l}</button>`).join('');
  $('f-prog').querySelectorAll('button').forEach(b => b.onclick = () => apply({ prog: b.dataset.k, pick: null }));
  $('f-fy').innerHTML = '<option value="all">All years</option>' + FYS.map(y => `<option value="${y}">FY${y}</option>`).join('');
  $('f-fy').onchange = () => apply({ fy: $('f-fy').value === 'all' ? 'all' : Number($('f-fy').value), pick: null });
  $('f-q').oninput = () => apply({ q: $('f-q').value });
  $('repl').onchange = () => { S.repl = $('repl').checked; render(); };
  document.querySelectorAll('[data-view]').forEach(b => b.onclick = () => { S.view = b.dataset.view; render(); });
  $('reset').onclick = () => { Object.assign(S, DEFAULTS()); $('f-q').value = ''; render(); };
}

function syncFilters(list) {
  $('f-stage').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.k === S.stage)));
  $('f-prog').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.k === S.prog)));
  $('f-fy').value = String(S.fy);
  $('repl').checked = S.repl;
  document.querySelectorAll('[data-view]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.view === S.view)));
  const parts = [S.stage !== 'all' && STAGE_ROW_LABEL[S.stage].toLowerCase(), S.prog !== 'all' && PROGRAMS[S.prog].label, S.fy !== 'all' && `FY${S.fy}`, S.q && `"${S.q}"`].filter(Boolean);
  $('filter-read').textContent = `Showing ${list.length} of ${ROWS.length} rows${parts.length ? ': ' + parts.join(', ') : ''}.`;
}

let list = [];
function render() {
  list = visible(S);
  stats();
  funnelChart.update(funnel({ repl: S.repl }), S.view, S.pick);
  tl.update(ROWS, S.sel);
  renderTable($('ledger-body'), list, S.sel, id => select(id, false));
  renderDetail($('detail'), S.sel ? byId[S.sel] : null);
  syncFilters(list);
  writeHash();
}

function select(id, fromChart) {
  S.sel = id;
  tl.update(ROWS, S.sel);
  renderDetail($('detail'), byId[id]);
  document.querySelectorAll('#ledger-body tr').forEach(tr => tr.classList.toggle('on', tr.dataset.id === id));
  writeHash();
  if (fromChart && matchMedia('(max-width: 1020px)').matches) $('detail').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'nearest' });
}

function apply(set, scrollTo) {
  Object.assign(S, set);
  render();
  if (scrollTo) $(scrollTo).scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
}

readHash();
buildFilters();
$('asof').textContent = fmtD(AS_OF);
$('copy-link').onclick = async e => {
  const b = e.currentTarget;
  try { await navigator.clipboard.writeText(location.href); b.textContent = 'Link copied'; } catch { b.textContent = 'Copy the address bar'; }
  setTimeout(() => { b.textContent = 'Copy link to this view'; }, 1800);
};
const NOTE = `Data: TSM, U.S. Security Assistance to Taiwan ledger (public laws, Federal Register, CRS), as of ${fmtD(AS_OF)}`;
addExportBar($('fnbox'), { target: () => $('funnel'), note: NOTE, title: 'U.S. security assistance to Taiwan: authorized, appropriated, announced, delivered' });
addExportBar($('tlbox'), { target: () => $('timeline'), note: NOTE, title: 'U.S. security assistance to Taiwan: timeline of laws and executive actions' });
addExportBar($('ledger-wrap'), { where: 'after', csv: () => csvRows(list), csvLabel: 'Copy ledger as CSV' });
render();
addEventListener('hashchange', () => { Object.assign(S, DEFAULTS()); readHash(); render(); });
