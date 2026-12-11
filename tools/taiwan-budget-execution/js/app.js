// Taiwan Defense Budget Tracker: state, wiring, headline numbers, method panel.
import { YEARS, LINES, ACTIONS, EXEC, SOURCES, SRC, AS_OF, FX, KINDS, STATUSES, ATYPES, byId, money, pct, pctRaw, fmtD, esc, srcLinks, host, val } from './model.js';
import { METHOD, GAPS, CITE, HEADLINE_FY } from '../data/meta.js';
import { createBars } from './bars.js';
import { visibleLines, buildChips, syncChips, renderLedger, renderDetail } from './ledger.js';
import { createExec } from './execution.js';
import { renderActions } from './actions.js';
import { addExportBar } from '../../../shared/js/export.js';
import { countUp } from '../../../shared/js/motion.js';

const DEFAULTS = () => ({ cur: 'ntd', kind: null, status: null, sort: 'start', atype: null, sel: LINES[0] ? LINES[0].id : null, fy: null });
const S = DEFAULTS();

function readHash() {
  const q = new URLSearchParams(location.hash.slice(1));
  if (q.get('cur') === 'usd') S.cur = 'usd';
  if (KINDS.some(k => k.id === q.get('k'))) S.kind = q.get('k');
  if (STATUSES.some(k => k.id === q.get('st'))) S.status = q.get('st');
  if (ATYPES.some(k => k.id === q.get('a'))) S.atype = q.get('a');
  if (['start', 'amount', 'exec'].includes(q.get('sort'))) S.sort = q.get('sort');
  if (byId[q.get('l')]) S.sel = q.get('l');
  if (YEARS.some(y => String(y.fy) === q.get('y'))) S.fy = +q.get('y');
}
function writeHash() {
  const q = new URLSearchParams();
  if (S.cur !== 'ntd') q.set('cur', S.cur);
  if (S.kind) q.set('k', S.kind);
  if (S.status) q.set('st', S.status);
  if (S.atype) q.set('a', S.atype);
  if (S.sort !== 'start') q.set('sort', S.sort);
  if (S.sel) q.set('l', S.sel);
  if (S.fy) q.set('y', S.fy);
  history.replaceState(null, '', '#' + q.toString());
}
readHash();

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = id => document.getElementById(id);

// ---- Headline ----
function headline(stacks) {
  const d = stacks.find(s => s.fy === HEADLINE_FY) || stacks[stacks.length - 1];
  const y = d.y;
  const enactedAll = !d.E.pending.length && !d.E.missing.length;
  $('big-eyebrow').textContent = `FY${d.fy} defense, ${enactedAll ? 'enacted' : 'enacted so far'} · as of ${fmtD(AS_OF)}`;
  const big = $('big-total');
  const fmt = n => money(n, { cur: S.cur, fy: d.fy });
  if (reduce || S.cur !== 'ntd') big.textContent = fmt(d.eTot); else countUp(big, d.eTot, { from: 0, ms: 700, fmt });
  const parts = [['annual MND budget', d.E.reg], ['special budgets', d.E.spec], ['supplementary', d.E.supp]].filter(p => p[1]);
  $('big-sub').innerHTML = `${parts.map(p => `${p[0]} ${money(p[1], { cur: S.cur, fy: d.fy })}`).join(' + ')}.` +
    (d.E.pending.length ? ` Still before the Legislative Yuan: ${esc(d.E.pending.join(', '))}.` : '') +
    ` Cabinet proposal: ${money(d.pTot, { cur: S.cur, fy: d.fy })}.`;

  const tiles = [];
  const next = stacks.find(s => s.fy === d.fy + 1);
  if (next && next.pTot) tiles.push(`<div><dt>FY${next.fy} request</dt><dd class="num">${money(next.pTot, { cur: S.cur, fy: next.fy })}</dd><small>Cabinet proposal${next.E.reg == null ? ', not yet enacted' : ''}. <button type="button" data-fy="${next.fy}">Show year</button></small></div>`);
  const cutY = [...YEARS].reverse().find(yy => val(yy.ly.cut) != null && val(yy.ly.cut) > 0);
  if (cutY) tiles.push(`<div><dt>Cut by the LY, FY${cutY.fy}</dt><dd class="num">${money(cutY.ly.cut.v, { cur: S.cur, fy: cutY.fy })}</dd><small>${val(cutY.ly.frozen) ? `Plus ${money(cutY.ly.frozen.v, { cur: S.cur, fy: cutY.fy })} frozen. ` : ''}Annual MND budget. ${srcLinks([cutY.ly.cut.s, cutY.ly.frozen && cutY.ly.frozen.s])}</small></div>`);
  const f16 = [...EXEC].filter(r => r.scope === 'f16v_special' && r.paid != null).sort((a, b) => b.fy - a.fy)[0];
  if (f16) tiles.push(`<div><dt>F-16V money unspent</dt><dd class="num">${money(f16.carry, { cur: S.cur, fy: f16.fy })}</dd><small>Carried into FY${f16.fy + 1}: only ${pct(f16.paid)} of the money available in FY${f16.fy} was paid out. <button type="button" data-line="f16v_budget">Show</button> ${srcLinks(f16.s)}</small></div>`);
  const g = [...YEARS].reverse().find(yy => val(yy.gdp) != null && yy.fy <= d.fy + 1);
  if (g) tiles.push(`<div><dt>Share of GDP, FY${g.fy}</dt><dd class="num">${pctRaw(g.gdp.v)}</dd><small>${esc(g.gdp.def || '')} ${srcLinks(g.gdp.s)}</small></div>`);
  $('tiles').innerHTML = tiles.join('');
  $('tiles').querySelectorAll('[data-line]').forEach(b => b.onclick = () => { S.kind = null; S.status = null; render(); select(b.dataset.line, true); document.querySelector(`#ledger tr[data-id="${b.dataset.line}"]`)?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' }); });
  $('tiles').querySelectorAll('[data-fy]').forEach(b => b.onclick = () => { S.fy = +b.dataset.fy; bars.select(S.fy); writeHash(); $('barsbox').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' }); });
}

// ---- Wiring ----
const bars = createBars($('bars'), $('tip'), $('bars-read'), { onSelect: fy => { S.fy = fy; writeHash(); } });
const exec = createExec($('exec'), $('exect'), $('findings'), () => S.cur);

const kindCounts = Object.fromEntries(KINDS.map(k => [k.id, LINES.filter(l => l.kind === k.id).length]));
const stCounts = Object.fromEntries(STATUSES.map(k => [k.id, LINES.filter(l => l.status === k.id).length]));
const aCounts = Object.fromEntries(ATYPES.map(k => [k.id, ACTIONS.filter(a => a.type === k.id).length]));
buildChips($('kinds'), KINDS, 'kind', S, render, kindCounts);
buildChips($('statuses'), STATUSES, 'status', S, render, stCounts);
buildChips($('atypes'), ATYPES, 'atype', S, render, aCounts);
$('sort').onchange = e => { S.sort = e.target.value; render(); };

function select(id, scroll) {
  S.sel = id;
  document.querySelectorAll('#ledger tr[data-id]').forEach(tr => tr.setAttribute('aria-selected', String(tr.dataset.id === id)));
  renderDetail($('detail'), byId[id], S, i => select(i, true));
  writeHash();
  if (scroll && matchMedia('(max-width: 1020px)').matches) $('panel').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
}

function render() {
  const list = visibleLines(S);
  renderLedger(document.querySelector('#ledger tbody'), list, S, id => select(id, true));
  $('ledger-sub').textContent = `${list.length} of ${LINES.length} lines. Proposed: the cabinet's request (or an act's ceiling, or a program's total). Enacted: what the Legislative Yuan passed. Paid in year: share paid out in the latest closed year, from DGBAS final accounts.`;
  syncChips($('kinds'), S.kind); syncChips($('statuses'), S.status); syncChips($('atypes'), S.atype);
  $('sort').value = S.sort;
  document.querySelectorAll('[data-cur]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.cur === S.cur)));
  renderDetail($('detail'), byId[S.sel], S, i => select(i, true));
  renderActions($('actions'), S, select);
  exec.update();
  writeHash();
}

document.querySelectorAll('[data-cur]').forEach(b => b.onclick = () => {
  S.cur = b.dataset.cur; bars.setCur(S.cur); headline(bars.data); render();
});
$('copy-link').onclick = async e => {
  const b = e.currentTarget;
  try { await navigator.clipboard.writeText(location.href); b.textContent = 'Link copied'; }
  catch { b.textContent = 'Copy the address bar'; }
  setTimeout(() => { b.textContent = 'Copy link to this view'; }, 1800);
};

// ---- Method & sources ----
function method() {
  $('method-body').innerHTML = METHOD.map(p => `<p>${p}</p>`).join('') +
    `<p><b>Exchange rates.</b> US$ figures convert each fiscal year's NT$ amount at the Central Bank of the Republic of China (Taiwan) annual average rate: ${FX.map(f => `${f.year} NT$${f.rate}${f.partial ? ' (' + esc(f.label) + ')' : ''}`).join('; ')}. ${srcLinks(FX.map(f => f.s))}</p>`;
  $('cite').innerHTML = CITE;
  $('srcsum').textContent = `Every document cited (${SOURCES.length}; ${SOURCES.filter(s => s.kind === 'secondary').length} press items, used as corroboration)`;
  $('srclist').innerHTML = SOURCES.map(s => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title)}</a> <small>${esc(host(s.url))} · ${s.kind === 'secondary' ? 'press (corroboration)' : 'official'} · retrieved ${esc(s.retrieved)}</small></li>`).join('');
  $('gaps').innerHTML = GAPS.map(g => `<li>${g}</li>`).join('');
}

headline(bars.data);
bars.setCur(S.cur);
if (S.fy) bars.select(S.fy);
render();
method();

const NOTE = `Data: TSM Taiwan Defense Budget Tracker (DGBAS, Legislative Yuan, MND, Executive Yuan), as of ${fmtD(AS_OF)}`;
addExportBar($('barsbox'), { where: 'after', target: () => $('bars'), note: NOTE,
  title: () => `Taiwan defense budget, proposed vs. enacted (${S.cur === 'usd' ? 'US$' : 'NT$'})` });
addExportBar($('execbox'), { where: 'after', target: () => $('exec'), note: NOTE, title: 'Taiwan defense budget: share paid out each year (DGBAS final accounts)' });

addEventListener('hashchange', () => { Object.assign(S, DEFAULTS()); readHash(); bars.setCur(S.cur); if (S.fy) bars.select(S.fy); headline(bars.data); render(); });
