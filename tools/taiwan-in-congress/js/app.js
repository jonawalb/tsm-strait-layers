// Taiwan in Congress: state, wiring, headline numbers and the shareable URL hash.
import { BILLS, META, LAWS, CONGRESSES, YEARS, STAGES, TAGS, PARTY, DEFAULTS, visible, summary, funnel, fmtD, esc, byId,
  activeCos, memberName, MEMBERS, inScope } from './model.js';
import { createFunnel } from './funnel.js';
import { rowHTML, renderDetail, renderSponsors, renderVotes, renderLaws } from './views.js';
import { addExportBar } from '../../../shared/js/export.js';
import { countUp } from '../../../shared/js/motion.js';

const S = DEFAULTS();
const PAGE = 25;
let shown = PAGE, list = [];
const $ = id => document.getElementById(id);
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---- hash ------------------------------------------------------------------------------------------
function writeHash() {
  const q = new URLSearchParams();
  if (S.c.size) q.set('c', [...S.c].sort().join(','));
  if (S.ch) q.set('ch', S.ch);
  if (S.k) q.set('k', S.k);
  if (S.st >= 0) q.set('st', S.st);
  if (S.p) q.set('p', S.p);
  if (S.tag) q.set('tag', S.tag);
  if (S.fold) q.set('fold', '1');
  if (S.pkg) q.set('pkg', '1');
  if (S.tagd) q.set('subj', '1');
  if (S.q) q.set('q', S.q);
  if (S.sort !== 'new') q.set('sort', S.sort);
  if (S.mem) q.set('m', S.mem);
  if (S.sel) q.set('b', S.sel);
  history.replaceState(null, '', q.toString() ? '#' + q.toString() : location.pathname + location.search);
}
function readHash() {
  const q = new URLSearchParams(location.hash.slice(1));
  (q.get('c') || '').split(',').map(Number).filter(c => CONGRESSES.includes(c)).forEach(c => S.c.add(c));
  if (['H', 'S'].includes(q.get('ch'))) S.ch = q.get('ch');
  if (['bill', 'res'].includes(q.get('k'))) S.k = q.get('k');
  const st = Number(q.get('st')); if (q.has('st') && st >= 0 && st <= 4) S.st = st;
  if (PARTY[q.get('p')]) S.p = q.get('p');
  if (TAGS.some(t => t.k === q.get('tag'))) S.tag = q.get('tag');
  S.fold = q.get('fold') === '1'; S.pkg = q.get('pkg') === '1'; S.tagd = q.get('subj') === '1';
  S.q = (q.get('q') || '').slice(0, 80);
  if (['new', 'old', 'stage', 'cos'].includes(q.get('sort'))) S.sort = q.get('sort');
  if (MEMBERS[q.get('m')]) S.mem = q.get('m');
  const b = byId[q.get('b')];
  if (b) { S.sel = b.id; if (b.tier === 'package') S.pkg = true; if (b.tier === 'tagged') S.tagd = true; }
}

// ---- headline ---------------------------------------------------------------------------------------
function headline() {
  const sm = summary();
  $('asof').textContent = fmtD(META.asOf);
  countUp($('big-n'), sm.n, { from: 0, ms: reduce ? 0 : 700 });
  $('big-sub').textContent = `${sm.bills} bills and ${sm.res} resolutions with Taiwan in the title, 116th to 119th Congresses. ${Math.round(100 * sm.bip / sm.n)}% had both Democratic and Republican backers.`;
  const lawN = sm.law.map(b => b.label).join(', ');
  $('tiles').innerHTML = `
    <div><dt>Passed at least one chamber</dt><dd class="num">${sm.passed.length}</dd>
      <small>${sm.passed.filter(b => b.kind === 'bill').length} bills and ${sm.passed.filter(b => b.kind !== 'bill').length} resolutions. <button type="button" data-go="passed">Show them</button></small></div>
    <div><dt>Became law on its own</dt><dd class="num">${sm.law.length}</dd>
      <small>${esc(lawN)}. <button type="button" data-go="law">Show</button></small></div>
    <div><dt>Provisions enacted in another law</dt><dd class="num">${sm.folded.length}</dd>
      <small>Bills whose section text reappears in a later NDAA, omnibus or act. <button type="button" data-go="fold">Show</button></small></div>
    <div><dt>Taiwan sections in enacted law</dt><dd class="num">${sm.about}</dd>
      <small>Provisions about Taiwan across ${sm.lawsWith} public laws since 2019. <button type="button" data-go="laws">See them</button></small></div>`;
  $('tiles').querySelectorAll('[data-go]').forEach(b => b.onclick = () => {
    const g = b.dataset.go;
    if (g === 'laws') { $('laws').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' }); return; }
    reset(false);
    if (g === 'passed') { S.st = 2; S.sort = 'stage'; }
    if (g === 'law') { S.st = 4; S.k = 'bill'; S.sort = 'stage'; }
    if (g === 'fold') { S.fold = true; S.sort = 'stage'; }
    S.sel = ''; render(true);
    $('ledger-top').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
  });
}

// ---- filters ----------------------------------------------------------------------------------------
function chips(host, items, isOn, onTap) {
  host.innerHTML = items.map(([v, label]) => `<button type="button" class="chip" data-v="${esc(v)}" aria-pressed="${isOn(v)}">${label}</button>`).join('');
  host.querySelectorAll('button').forEach(b => b.onclick = () => { onTap(b.dataset.v); S.sel = ''; render(true); });
}
function syncFilters() {
  chips($('f-c'), CONGRESSES.map(c => [c, `${c}th <small>${YEARS[c]}</small>`]), v => S.c.has(+v), v => { S.c.has(+v) ? S.c.delete(+v) : S.c.add(+v); });
  chips($('f-ch'), [['H', 'House'], ['S', 'Senate']], v => S.ch === v, v => { S.ch = S.ch === v ? '' : v; });
  chips($('f-k'), [['bill', 'Bills'], ['res', 'Resolutions']], v => S.k === v, v => { S.k = S.k === v ? '' : v; });
  chips($('f-st'), [[1, 'Committee+'], [2, 'Passed a chamber+'], [3, 'Passed both+'], [4, 'Law or agreed to']], v => S.st === +v, v => { S.st = S.st === +v ? -1 : +v; });
  chips($('f-p'), [['D', '<i class="pd p-D"></i>Democrat'], ['R', '<i class="pd p-R"></i>Republican'], ['I', '<i class="pd p-I"></i>Independent']], v => S.p === v, v => { S.p = S.p === v ? '' : v; });
  chips($('f-tag'), TAGS.map(t => [t.k, esc(t.label)]), v => S.tag === v, v => { S.tag = S.tag === v ? '' : v; });
  $('f-fold').checked = S.fold; $('f-pkg').checked = S.pkg; $('f-tagd').checked = S.tagd;
  $('q').value !== S.q && ($('q').value = S.q);
  $('sort').value = S.sort;
  const fm = $('f-member');
  fm.hidden = !S.mem;
  fm.innerHTML = S.mem ? `<span>Member: <b>${esc(memberName(S.mem))}</b> (sponsor or cosponsor)</span> <button type="button" class="btn" id="mem-x">Clear</button>` : '';
  if (S.mem) $('mem-x').onclick = () => { S.mem = ''; render(true); };
}
function reset(draw = true) {
  const d = DEFAULTS();
  Object.assign(S, d, { sel: S.sel });
  shown = PAGE;
  if (draw) render(true);
}

// ---- ledger -----------------------------------------------------------------------------------------
function drawLedger() {
  const host = $('ledger');
  host.innerHTML = list.slice(0, shown).map(b => rowHTML(b, S.sel)).join('') || '<p class="fine pad">No bills match. <button type="button" class="linkish" id="none-x">Clear filters</button></p>';
  if ($('none-x')) $('none-x').onclick = () => reset();
  host.querySelectorAll('.lg-btn').forEach(b => b.onclick = () => select(b.dataset.id, true));
  $('more').hidden = shown >= list.length;
  $('more').textContent = `Show ${Math.min(PAGE, list.length - shown)} more of ${list.length - shown}`;
  const scope = ['Taiwan bills', S.pkg && 'packages', S.tagd && 'CRS-subject bills'].filter(Boolean).join(', ');
  $('lg-read').textContent = `${list.length} of ${BILLS.filter(b => inScope(b, S)).length} (${scope}). Select a row for its record.`;
}
function select(id, fromList) {
  S.sel = id;
  const b = byId[id];
  renderDetail($('detail'), b, { onMember: m => { S.mem = m; S.sel = ''; render(true); $('ledger-top').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' }); }, onOpen: open });
  document.querySelectorAll('.lg-row').forEach(r => { r.classList.toggle('sel', r.dataset.id === id); r.querySelector('.lg-btn').setAttribute('aria-pressed', String(r.dataset.id === id)); });
  writeHash();
  if (fromList && matchMedia('(max-width: 1020px)').matches) $('detail').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
}
/** Open a bill from anywhere: widen scope if needed, make sure it is listed, select it. */
function open(id) {
  const b = byId[id]; if (!b) return;
  if (b.tier === 'package') S.pkg = true;
  if (b.tier === 'tagged') S.tagd = true;
  render(false);
  if (!list.includes(b)) { reset(false); if (b.tier === 'package') S.pkg = true; if (b.tier === 'tagged') S.tagd = true; render(false); }
  const i = list.indexOf(b);
  if (i >= shown) { shown = i + 1; drawLedger(); }
  select(id, false);
  $('ledger-top').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
}

let fn;
function render(resetPage) {
  if (resetPage) shown = PAGE;
  list = visible(S);
  if (!S.sel || !list.some(b => b.id === S.sel)) S.sel = list.length ? list[0].id : '';
  syncFilters();
  drawLedger();
  select(S.sel, false);
  fn.update(funnel(S), S.c.size === 1 && S.st >= 0 ? { c: [...S.c][0], s: S.fold ? 5 : S.st } : null);
  renderSponsors(S, { onMember: m => { S.mem = S.mem === m ? '' : m; S.sel = ''; render(true); $('ledger-top').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' }); } });
  renderVotes(S, { onOpen: open });
  writeHash();
}

// ---- method text ------------------------------------------------------------------------------------
function methodText() {
  $('m-scanned').textContent = META.nScanned.toLocaleString('en-US');
  if (META.nLawRecords) $('m-laws').textContent = `${META.nLawRecords.toLocaleString('en-US')}`;
  $('m-asof').textContent = fmtD(META.asOf);
  $('m-tags').innerHTML = META.tags.map(t => `<b>${esc(t.label)}</b> <code>${esc(t.rx.replace(/\\b/g, ''))}</code>`).join('; ') + '.';
  $('m-sumonly').textContent = `${META.summaryOnly.length} bills whose latest CRS summary mentions Taiwan but whose titles and subjects do not were left out by rule (for example the No Capital Gains Allowance for American Adversaries Act, which defines China as excluding Taiwan).`;
  const pkg = Object.entries(META.packageOverride).map(([k, v]) => `${byId[k]?.label || k} (${k.split('/')[0]}th): ${v}`).join(' ');
  $('sources').innerHTML = [
    `<li>U.S. Government Publishing Office, <a href="https://www.govinfo.gov/bulkdata/BILLSTATUS" target="_blank" rel="noopener">BILLSTATUS bulk data</a>, 116th–119th Congresses, all bill and resolution types (files updated through Dec. 7, 2026). Public domain. Titles, sponsors, cosponsors, committees, actions, CRS subjects and summaries, related bills.</li>`,
    `<li>GovInfo enrolled bill text for every public law of the 116th–119th Congresses (<code>BILLS-&lt;congress&gt;&lt;type&gt;&lt;number&gt;enr</code>), read Dec. 8, 2026, and the latest published text of each Taiwan bill. Public domain.</li>`,
    `<li>Office of the Clerk, U.S. House, <a href="https://clerk.house.gov/Votes" target="_blank" rel="noopener">roll call vote files</a>, for party totals and nay votes. Senate roll call 230 of the 118th Congress, 2nd session, from the Senate's record via the Congress.gov data service.</li>`,
    `<li>Congress.gov, the record behind every row link. Bills are linked as <code>congress.gov/bill/&lt;n&gt;th-congress/&lt;type&gt;/&lt;number&gt;</code>.</li>`,
    `<li>Package rule exception: ${esc(pkg)}</li>`,
    `<li>Build scripts: <code>tools/taiwan-in-congress/scripts/</code> (extract_billstatus.py, scan_law_text.py, match_folded.py, build_data.py). Data notes: data/SOURCES.md.</li>`,
  ].join('');
  const today = new Date().toISOString().slice(0, 10);
  $('cite').innerHTML = `Taiwan Security Monitor, "Taiwan in Congress: Taiwan Bills and Resolutions, 116th–119th Congresses," George Mason University, data as of ${esc(fmtD(META.asOf))}, accessed ${esc(fmtD(today))}, ${esc(location.origin + location.pathname)}. Cite individual bills to their congress.gov record.`;
}

// ---- wiring -----------------------------------------------------------------------------------------
readHash();
fn = createFunnel($('funnel'), {
  onPick: (c, s) => {
    S.c = new Set([c]);
    if (s === 5) { S.fold = true; S.st = -1; } else { S.fold = false; S.st = s === 0 ? -1 : s; }
    S.sel = ''; render(true);
    $('ledger-top').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  },
});
let qT;
$('q').addEventListener('input', () => { clearTimeout(qT); qT = setTimeout(() => { S.q = $('q').value; S.sel = ''; render(true); }, 160); });
$('sort').onchange = () => { S.sort = $('sort').value; render(true); };
$('f-fold').onchange = () => { S.fold = $('f-fold').checked; S.sel = ''; render(true); };
$('f-pkg').onchange = () => { S.pkg = $('f-pkg').checked; render(true); };
$('f-tagd').onchange = () => { S.tagd = $('f-tagd').checked; render(true); };
$('reset').onclick = () => reset();
$('more').onclick = () => { shown += PAGE; drawLedger(); };
$('laws-about').onchange = () => renderLaws($('laws-about').checked, { onOpen: open });
$('copy-link').onclick = async () => {
  writeHash();
  try { await navigator.clipboard.writeText(location.href); $('copy-link').textContent = 'Link copied'; }
  catch { $('copy-link').textContent = 'Copy failed: use the address bar'; }
  setTimeout(() => { $('copy-link').textContent = 'Copy link to this view'; }, 1800);
};
addExportBar($('fn-export'), {
  target: () => $('funnel'), title: 'Taiwan bills and resolutions by Congress and furthest stage, 2019–2026',
  note: 'Data: GovInfo BILLSTATUS; Taiwan Security Monitor, Taiwan in Congress',
  csv: () => [['congress', ...STAGES, 'provisions enacted elsewhere'], ...funnel(S).map(r => [r.c, ...r.counts, r.fold])],
});
addExportBar($('lg-export'), {
  csvLabel: 'Copy list as CSV',
  csv: () => [['bill', 'congress', 'introduced', 'title', 'sponsor', 'party', 'state', 'cosponsors', 'status', 'public_law', 'provisions_enacted_in', 'topics', 'url'],
    ...list.map(b => [b.label, b.c, b.intro, b.title, b.sp ? memberName(b.sp[0]) : '', b.sp?.[1] || '', b.sp?.[2] || '', activeCos(b).length, b.status, b.pl,
      b.fold.map(f => 'P.L. ' + f.law).join('; '), b.tags.join('; '), b.url])],
});
window.addEventListener('hashchange', () => { Object.assign(S, DEFAULTS()); readHash(); render(true); });
headline();
methodText();
render(false);
renderLaws(true, { onOpen: open });
