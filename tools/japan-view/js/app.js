// Japan's View: state, range and month, URL hash and wiring.
import { ROWS, STRAITS, STRAIT, ROLES, MONTHS, JSO, HULLS, SERIES, PRESETS, EVENTS, inWin, winLabel, visible, monthName, nice, mi, seriesValues } from './model.js';
import { createMap, arrowTip } from './map.js';
import { createChart } from './chart.js';
import { renderReadout, baWindows, LENS } from './readout.js';
import { renderFilters, renderDetail, renderHulls, renderTable, renderEpisodes, renderActivity } from './panel.js';
import { renderEventList } from './events.js';
import { createTour } from './tour.js';

const $ = id => document.getElementById(id);
const DEF = { a: 0, b: MONTHS.length - 1, brk: mi('2025-11'), len: 2, show: ['jso', 'scr', 'jcg', 'air'] };
const S = {
  a: DEF.a, b: DEF.b, m: null, straits: new Set(STRAITS.map(s => s.key)), roles: new Set(ROLES.map(r => r.key)),
  sel: null, hull: null, ep: false, w: null, show: new Set(DEF.show), byStrait: false, brk: DEF.brk, len: DEF.len,
};

// ---- URL hash ----
function writeHash() {
  const q = new URLSearchParams({ r: `${MONTHS[S.a]}_${MONTHS[S.b]}` });
  if (S.m != null) q.set('m', MONTHS[S.m]);
  if (S.straits.size < STRAITS.length) q.set('st', [...S.straits].join(','));
  if (S.roles.size < ROLES.length) q.set('ro', [...S.roles].join(','));
  if (S.sel != null) q.set('c', S.sel);
  if (S.hull) q.set('h', S.hull);
  if (S.ep) q.set('ep', 1);
  if ([...S.show].join() !== DEF.show.join()) q.set('s', [...S.show].join(','));
  if (S.byStrait) q.set('bs', 1);
  if (S.brk !== DEF.brk) q.set('k', MONTHS[S.brk]);
  if (S.len !== DEF.len) q.set('n', S.len);
  history.replaceState(null, '', '#' + q.toString());
}
function readHash() {
  const q = new URLSearchParams(location.hash.slice(1));
  const [ra, rb] = (q.get('r') || '').split('_').map(mi);
  if (ra >= 0 && rb >= ra) { S.a = ra; S.b = rb; }
  const m = mi(q.get('m') || '');
  S.m = m >= S.a && m <= S.b ? m : null;
  if (q.has('st')) { const v = q.get('st').split(',').filter(k => STRAIT[k]); if (v.length) S.straits = new Set(v); }
  if (q.has('ro')) { const v = q.get('ro').split(',').filter(k => ROLES.some(r => r.key === k)); if (v.length) S.roles = new Set(v); }
  const c = Number(q.get('c'));
  if (q.has('c') && Number.isInteger(c) && ROWS[c]) S.sel = c;
  if (HULLS.has(q.get('h') || '')) S.hull = q.get('h');
  S.ep = q.get('ep') === '1';
  if (q.has('s')) { const v = q.get('s').split(',').filter(k => SERIES.some(s => s.key === k)); if (v.length) S.show = new Set(v); }
  S.byStrait = q.get('bs') === '1';
  const k = mi(q.get('k') || '');
  if (k > 0) S.brk = k;
  const n = Number(q.get('n'));
  if (LENS.includes(n)) S.len = n;
}

// ---- Elements ----
const tip = $('map-tip');
const map = createMap($('map'), tip, {
  onPick: key => {
    const list = current().filter(r => r.strait === key.s && r.out === key.out);
    if (list.length) { S.sel = list[list.length - 1].i; render(); }
  },
  onHover: (key, e, anchor) => {
    if (!key) { tip.hidden = true; return; }
    const list = current().filter(r => r.strait === key.s && r.out === key.out);
    map.showTip(arrowTip(key, list), e, anchor);
  },
});
const chart = createChart($('chart'), $('chart-tip'), { onMonth: i => { S.m = i; stopPlay(); render(); } });
const tour = createTour($('stage'), step => {
  S.a = mi(step.a); S.b = mi(step.b); S.m = step.m ? mi(step.m) : null; S.hull = step.hull || null;
  S.straits = new Set(STRAITS.map(s => s.key)); S.roles = new Set(ROLES.map(r => r.key));
  S.ep = !!step.ep; S.sel = step.pick ?? null;
  if (step.brk) { S.brk = mi(step.brk); S.len = step.len || 6; }
  if (step.show) S.show = new Set(step.show);
  render();
});

/** Rows in the window that pass the filters, oldest first. */
function current() { return ROWS.filter(r => inWin(r, S.w) && visible(r, S)); }

function render() {
  S.w = S.m != null ? { a: S.m, b: S.m } : { a: S.a, b: S.b };
  const rows = current();
  if (S.sel != null && !rows.some(r => r.i === S.sel)) S.sel = null;
  const counts = {}, per = {};
  rows.forEach(r => { const c = (counts[r.strait] ??= { o: 0, i: 0 }); c[r.out ? 'o' : 'i']++; });
  ROWS.forEach(r => { if (inWin(r, S.w) && [...r.roles].some(x => S.roles.has(x))) per[r.strait] = (per[r.strait] || 0) + 1; });
  const hullRows = S.hull ? HULLS.get(S.hull).rows.map(i => ROWS[i]) : null;
  const eps = JSO.episodes.filter(ep => ep.s.slice(0, 7) <= MONTHS[S.w.b] && ep.e.slice(0, 7) >= MONTHS[S.w.a]);
  map.update({ counts, sel: S.sel != null ? ROWS[S.sel] : null, hullRows, episodes: eps, showEp: S.ep });

  const vals = seriesValues(S);
  const ba = baWindows(S.brk, S.len);
  chart.update({ a: S.a, b: S.b, m: S.m, vals, show: S.show, byStrait: S.byStrait, ...ba });
  renderReadout($('readout'), S, vals, on);
  renderEventList($('event-list'), S);

  $('win').textContent = winLabel(S.w);
  $('count').textContent = rows.length;
  $('ships').textContent = rows.reduce((a, r) => a + r.ships.length, 0);
  $('hulls').textContent = new Set(rows.flatMap(r => r.ships.filter(s => s[1]).map(s => s[0] + s[1]))).size;
  const sl = $('slider');
  sl.min = S.a; sl.max = S.b; sl.value = S.m ?? S.b;
  sl.setAttribute('aria-valuetext', S.m != null ? monthName(MONTHS[S.m], true) : 'Whole range');
  $('whole').setAttribute('aria-pressed', String(S.m == null));
  $('ticks').innerHTML = MONTHS.slice(S.a, S.b + 1).map((ym, k) => (ym.endsWith('-01') || k === 0) ? `<span style="left:${S.b > S.a ? k / (S.b - S.a) * 100 : 0}%">${ym.slice(0, 4)}</span>` : '').join('');
  document.querySelectorAll('[data-preset]').forEach(b => { const p = PRESETS.find(x => x.key === b.dataset.preset); b.setAttribute('aria-pressed', String(mi(p.a) === S.a && mi(p.b) === S.b)); });
  $('from').value = S.a; $('to').value = S.b;
  document.querySelectorAll('[data-series]').forEach(b => b.setAttribute('aria-pressed', String(S.show.has(b.dataset.series))));
  $('by-strait').checked = S.byStrait;
  renderFilters($('filters'), S, per, on);
  const list = rows.map(r => r.i);
  renderDetail($('detail'), S, list, on);
  renderHulls($('hullbox'), S, rows, on);
  renderTable($('rows'), $('table-note'), S, list, on);
  renderEpisodes($('eps'), S, eps);
  renderActivity($('activity'), S);
  $('ep-toggle').checked = S.ep;
  writeHash();
}

const on = {
  strait: (k, only) => {
    if (only) S.straits = new Set([k]);
    else if (S.straits.has(k)) { if (S.straits.size > 1) S.straits.delete(k); } else S.straits.add(k);
    render();
  },
  role: k => { if (S.roles.has(k)) { if (S.roles.size > 1) S.roles.delete(k); } else S.roles.add(k); render(); },
  pick: (i, jump) => {
    if (i == null) return;
    S.sel = i;
    const r = ROWS[i];
    if (jump && !inWin(r, S.w)) { const k = mi(r.ym); if (k < S.a || k > S.b) { S.a = 0; S.b = MONTHS.length - 1; } S.m = k; }
    if (jump && !visible(r, S)) { S.straits.add(r.strait); r.roles.forEach(x => S.roles.add(x)); }
    render();
  },
  hull: k => { S.hull = S.hull === k ? null : k; render(); },
  brk: k => { S.brk = k; render(); },
  len: n => { S.len = n; render(); },
  month: i => { S.m = i; render(); },
};

// ---- Controls ----
const opt = MONTHS.map((ym, i) => `<option value="${i}">${monthName(ym)}</option>`).join('');
$('from').innerHTML = opt; $('to').innerHTML = opt;
$('from').onchange = e => { S.a = Math.min(Number(e.target.value), S.b); if (S.m != null && S.m < S.a) S.m = null; stopPlay(); render(); };
$('to').onchange = e => { S.b = Math.max(Number(e.target.value), S.a); if (S.m != null && S.m > S.b) S.m = null; stopPlay(); render(); };
$('presets').innerHTML = PRESETS.map(p => `<button type="button" class="btn sm" data-preset="${p.key}" aria-pressed="false" title="${monthName(p.a, true)} to ${monthName(p.b, true)}">${p.label}</button>`).join('');
document.querySelectorAll('[data-preset]').forEach(b => b.onclick = () => {
  const p = PRESETS.find(x => x.key === b.dataset.preset);
  S.a = mi(p.a); S.b = mi(p.b); S.m = null; stopPlay(); render();
});
$('slider').addEventListener('input', e => { S.m = Number(e.target.value); stopPlay(); render(); });
$('whole').onclick = () => { S.m = null; stopPlay(); render(); };
$('series').innerHTML = SERIES.map(s => `<button type="button" class="chip-btn" data-series="${s.key}" aria-pressed="true" style="--sc:${s.color}"><i class="sw"></i>${s.short}</button>`).join('');
document.querySelectorAll('[data-series]').forEach(b => b.onclick = () => {
  const k = b.dataset.series;
  if (S.show.has(k)) { if (S.show.size > 1) S.show.delete(k); } else S.show.add(k);
  S.show = new Set(SERIES.map(s => s.key).filter(x => S.show.has(x)));
  render();
});
$('by-strait').addEventListener('change', e => { S.byStrait = e.target.checked; if (S.byStrait) S.show.add('jso'); S.show = new Set(SERIES.map(s => s.key).filter(x => S.show.has(x))); render(); });
$('ep-toggle').addEventListener('change', e => { S.ep = e.target.checked; render(); });

let timer = null;
const playBtn = $('play');
function stopPlay() { clearInterval(timer); timer = null; playBtn.setAttribute('aria-pressed', 'false'); playBtn.innerHTML = '<span aria-hidden="true">▶</span> Play'; }
playBtn.onclick = () => {
  if (timer) { stopPlay(); return; }
  if (S.m == null || S.m >= S.b) S.m = S.a;
  playBtn.setAttribute('aria-pressed', 'true');
  playBtn.innerHTML = '<span aria-hidden="true">❚❚</span> Pause';
  render();
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  timer = setInterval(() => { if (S.m >= S.b) { stopPlay(); return; } S.m++; render(); }, reduce ? 1800 : 900);
};
$('start-tour').onclick = () => { stopPlay(); tour.start(); };
$('copy-link').onclick = async () => {
  try { await navigator.clipboard.writeText(location.href); $('copy-link').textContent = 'Link copied'; } catch { $('copy-link').textContent = 'Copy from the address bar'; }
  setTimeout(() => { $('copy-link').textContent = 'Copy link'; }, 1800);
};
$('asof').textContent = `JSO releases read through ${nice(JSO.last)}. ${EVENTS.length} events marked.`;

readHash();
render();
window.addEventListener('hashchange', () => { readHash(); render(); });
