// Strike Damage Assessment: page wiring. Loads the data, applies the tier rules (model.viewRecord),
// and keeps the map, filters, time slider, list, detail, totals and URL hash in step.
import { MODE, GRADES, GRADE, REGION, CATEGORY, VERIFICATION, loadData, viewRecord, filterList, toCSV, toJSON, download,
  glyph, esc, regionName } from './model.js';
import { createMap } from './map.js';
import { buildFilters, buildRegions, isFiltered } from './filters.js';
import { createTimeline } from './timeline.js';
import { defaultState, readHash, writeHash } from './hash.js';

const $ = id => document.getElementById(id);
const S = readHash(defaultState());
let base = [], shown = [], meta = {}, regionVb = null, hashT = 0;
let detailMod = null, statsMod = null;

// Sibling modules are built separately; the page still works if one is missing or throws on load.
const tryImport = async p => { try { return await import(p); } catch (e) { console.warn(`[damage-assessment] ${p} not loaded:`, e.message); return null; } };

banners();
legend();

const map = createMap($('map'), {
  onSelect: id => select(id, { scroll: true }),
  onView: v => {
    const same = regionVb && v.region === S.region && v.vb.every((x, i) => Math.abs(x - regionVb[i]) < 0.5);
    S.vb = same ? null : v.vb;
    queueHash();
  },
});
setRegion(S.region, S.vb);

const tl = createTimeline({ svg: $('timeline'), slider: $('tslider'), out: $('tout'), play: $('play'), allBtn: $('tall'),
  onTime: t => { S.t = t; render(); } });

buildRegions($('regions'), S, id => { S.region = id; setRegion(id); render(); });
$('zoom-in').addEventListener('click', () => map.zoomIn());
$('zoom-out').addEventListener('click', () => map.zoomOut());
$('zoom-reset').addEventListener('click', () => map.reset());
$('detail-close').addEventListener('click', () => select(null));
document.addEventListener('keydown', e => { if (e.key === 'Escape' && S.sel && !e.target.closest?.('input,select')) select(null); });
$('csv').addEventListener('click', () => download(fileName('csv'), toCSV(shown), 'text/csv;charset=utf-8'));
$('json').addEventListener('click', () => download(fileName('json'), toJSON(shown, exportMeta()), 'application/json'));
$('copy-link').addEventListener('click', copyLink);

init();

async function init() {
  [detailMod, statsMod] = await Promise.all([tryImport('./detail.js'), tryImport('./stats.js')]);
  tryImport('./methods.js').then(m => {
    if (!m?.renderMethods) return;
    try { m.renderMethods($('methods')); } catch (e) { console.warn('[damage-assessment] renderMethods failed:', e); }
  });
  try {
    const data = await loadData();
    meta = { version: data.version, updated: data.updated };
    base = data.incidents.map(r => viewRecord(r, MODE.internal)).filter(Boolean);
  } catch (e) {
    console.error(e);
    base = [];
    $('empty-map').hidden = false;
    $('empty-map').innerHTML = `<div><h2>The incident file did not load</h2><p>${esc(e.message)}. Reload the page to try again.</p></div>`;
    meta.error = true;
  }
  tl.setRange(base.map(r => r.claimed_date));
  buildFilters($("filters"), base, S, render);
  render();
  if (S.sel) select(S.sel, { scroll: false, keepView: !!S.vb });
}

// ---- Rendering ----
const inRegion = r => {
  if (S.region === 'world') return true;
  const [lon0, lon1, lat0, lat1] = REGION[S.region].box;
  return r.lon >= lon0 && r.lon <= lon1 && r.lat >= lat0 && r.lat <= lat1;
};

function render() {
  const untimed = filterList(base, { ...S, t: '' }).filter(inRegion);
  shown = S.t ? untimed.filter(r => r.claimed_date <= S.t) : untimed;
  shown.sort((a, b) => (b.claimed_date || '').localeCompare(a.claimed_date || ''));
  map.setIncidents(shown, S.sel);
  tl.update(untimed, S.t);
  renderList();
  renderEmpty();
  renderStats();
  $('csv').disabled = $('json').disabled = !shown.length;
  queueHash();
}

function renderList() {
  const n = shown.length, total = base.length;
  $('list-count').textContent = total ? `${n} of ${total} incident${total === 1 ? '' : 's'}` : 'Incidents';
  const ul = $('list');
  if (!total) {
    ul.innerHTML = `<li class="inc-empty">${meta.error ? 'No data loaded.' : 'No published incidents yet.'}</li>`;
    return;
  }
  if (!n) {
    ul.innerHTML = `<li class="inc-empty">No incidents match these filters${S.region !== 'world' ? ` in ${esc(REGION[S.region].name)}` : ''}. <button type="button" class="linkbtn" id="list-reset">Clear filters and region</button></li>`;
    $('list-reset').addEventListener('click', resetAll);
    return;
  }
  ul.innerHTML = shown.map(r => {
    const g = GRADE[r.grade] || GRADE.inconclusive;
    const internalBits = MODE.internal
      ? `<span class="pill v-${esc(r.verification)}">${esc(VERIFICATION[r.verification] || r.verification)}</span>`
        + (r.tier === 'internal' ? '<span class="pill">Internal only</span>' : '')
        + (r._publishable ? '<span class="pill pub">Publishable</span>' : '<span class="pill">Not public</span>')
      : '';
    return `<li><button type="button" class="inc ${g.cls}" data-id="${esc(r.id)}" aria-current="${r.id === S.sel}">
      ${glyph(r.grade, 16)}
      <span class="inc-main"><b>${esc(r.title)}</b>
        <span class="inc-meta">${esc(r.claimed_date)} · ${esc(r.actor_reported)} · ${esc(CATEGORY[r.target_category] || r.target_category)}</span>
        <span class="inc-tags"><span class="gl">${esc(g.label)}</span>${r._area ? '<span class="pill">Area shown</span>' : ''}${r.synthetic ? '<span class="pill syn">Synthetic</span>' : ''}${internalBits}</span>
      </span></button></li>`;
  }).join('');
  ul.querySelectorAll('.inc').forEach(b => b.addEventListener('click', () => select(b.dataset.id, { scroll: true, focusMap: true })));
}

function renderEmpty() {
  const box = $('empty-map');
  if (meta.error) return;
  if (!base.length) {
    box.hidden = false;
    box.innerHTML = `<div><h2>No published incidents yet</h2>
      <p>An incident appears here only after review: it must be verified and backed by at least two independent sources. No record has passed that review yet, so the map is empty on purpose.</p>
      <p>${MODE.internal ? 'The internal view shows every record in the data file, including unreviewed ones. The file has none.' : 'When records are published, the map, filters, totals and downloads fill in here.'}</p>
      ${MODE.demo ? '' : `<p><a href="?demo=1${MODE.internal ? '&amp;view=internal' : ''}">See how the page works with synthetic test data</a></p>`}</div>`;
  } else if (!shown.length) {
    box.hidden = false;
    box.innerHTML = `<div class="small"><p>No incidents match these filters${S.region !== 'world' ? ` in ${esc(REGION[S.region].name)}` : ''}.</p><button type="button" class="btn sm" id="empty-reset">Clear filters and region</button></div>`;
    $('empty-reset').addEventListener('click', resetAll);
  } else box.hidden = true;
}

function renderStats() {
  const el = $('stats');
  if (statsMod?.renderStats) {
    try { statsMod.renderStats(el, shown, { filtered: base.length > 0 }); return; } catch (e) { console.warn('[damage-assessment] renderStats failed:', e); }
  }
  const by = GRADES.map(g => `${g.label}: ${shown.filter(r => r.grade === g.id).length}`).join(' · ');
  el.innerHTML = `<p class="fine">${shown.length} incident${shown.length === 1 ? '' : 's'} shown. ${by}.</p>`;
}

// ---- Selection and detail ----
function select(id, { scroll = false, focusMap = false, keepView = false } = {}) {
  S.sel = id || null;
  const card = $('detail-card'), body = $('detail');
  map.setIncidents(shown, S.sel);
  document.querySelectorAll('#list .inc').forEach(b => b.setAttribute('aria-current', b.dataset.id === S.sel));
  queueHash();
  if (!S.sel) { card.hidden = true; body.replaceChildren(); return; }
  const rec = base.find(r => r.id === S.sel);
  card.hidden = false;
  if (!rec) {
    body.innerHTML = `<p>This link points to an incident that is not in this view. It may not be published yet, or it may have been withdrawn.</p>`;
    headLabel('Incident not found');
  } else {
    headLabel('Incident record');
    if (!keepView && (focusMap || !shown.includes(rec))) map.focusOn(rec);
    if (!shown.includes(rec)) body.dataset.hidden = '1'; else delete body.dataset.hidden;
    let done = false;
    if (detailMod?.renderDetail) {
      try { detailMod.renderDetail(body, rec, { internal: MODE.internal }); done = true; }
      catch (e) { console.warn('[damage-assessment] renderDetail failed:', e); }
    }
    if (!done) body.innerHTML = fallbackDetail(rec);
    if (!shown.includes(rec)) body.insertAdjacentHTML('afterbegin', '<p class="fine hidden-note">The current filters hide this incident on the map and in the list.</p>');
  }
  if (scroll) {
    const smooth = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    card.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'nearest' });
    card.setAttribute('tabindex', '-1');
    card.focus({ preventScroll: true });
  }
}

function headLabel(t) { const h = document.querySelector('#detail-card .detail-head .eyebrow'); if (h) h.textContent = t; }

function fallbackDetail(r) {
  const g = GRADE[r.grade] || GRADE.inconclusive;
  return `<h3 class="fd-title">${esc(r.title)}</h3>
    <p class="fd-grade">${glyph(r.grade, 18)} <b>${esc(g.label)}</b>. ${esc(g.def)}</p>
    <dl class="readout">
      <dt>Claimed date</dt><dd>${esc(r.claimed_date)}</dd>
      <dt>Reported actor</dt><dd>${esc(r.actor_reported)}</dd>
      <dt>Before image</dt><dd>${esc(r.before?.date || 'none')}</dd>
      <dt>After image</dt><dd>${esc(r.after?.date || 'none')}</dd>
      <dt>Region</dt><dd>${esc(regionName(r._region))}</dd>
    </dl>
    <p>${esc(r.observed_result)}</p>`;
}

// ---- Region, hash, export ----
function setRegion(id, vb = null) {
  map.setRegion(id);
  regionVb = map.getView().vb;
  S.vb = null;
  if (vb) { map.setRegion(id, map.viewFrom(vb)); }
  document.querySelectorAll('#regions button').forEach(b => b.setAttribute('aria-pressed', b.dataset.r === id));
}

function resetAll() {
  Object.assign(S, { from: '', to: '', t: '', actor: 'all', cat: 'all', verif: 'all', grades: new Set(GRADES.map(g => g.id)) });
  if (S.region !== 'world') { S.region = 'world'; setRegion('world'); }
  buildFilters($('filters'), base, S, render);
  render();
}

function queueHash() { clearTimeout(hashT); hashT = setTimeout(() => writeHash(S), 150); }

function exportMeta() {
  return { ...meta, exported: new Date().toISOString().slice(0, 10), page: location.href.split('#')[0],
    view: MODE.internal ? 'internal' : 'public', synthetic: MODE.demo,
    note: MODE.demo ? 'SYNTHETIC TEST DATA. Nothing here happened.' : undefined,
    filters: isFiltered(S) ? { region: S.region, from: S.from || null, to: S.to || null, through: S.t || null, actor: S.actor,
      category: S.cat, verification: S.verif, grades: [...S.grades] } : 'none' };
}
const fileName = ext => `damage-assessment${MODE.demo ? '-SYNTHETIC' : ''}${MODE.internal ? '-internal' : ''}-${new Date().toISOString().slice(0, 10)}.${ext}`;

async function copyLink() {
  writeHash(S);
  const b = $('copy-link');
  try { await navigator.clipboard.writeText(location.href); b.textContent = 'Link copied'; }
  catch { b.textContent = 'Copy from the address bar'; }
  setTimeout(() => { b.textContent = 'Copy link'; }, 1800);
}

// ---- Static page parts ----
function banners() {
  const box = $('banners'); let h = '';
  if (MODE.demo) h += `<div class="banner syn" role="alert"><b>SYNTHETIC TEST DATA.</b> These three records are made up, placed at fictional points in open ocean, with drawn test images and example.org sources. Nothing shown here happened. <a href="${location.pathname}${MODE.internal ? '?view=internal' : ''}">Leave test mode</a></div>`;
  if (MODE.internal) h += `<div class="banner int" role="note"><b>Internal view.</b> Shows unreviewed and internal-only records, internal sources, notes and exact locations of sensitive sites. Do not share screenshots or exports from this view.</div>`;
  box.innerHTML = h;
}

function legend() {
  $('legend').innerHTML = `<p class="eyebrow">Grade</p><ul>${GRADES.map(g => `<li>${glyph(g.id, 13)}<span>${esc(g.label)}</span></li>`).join('')}
    <li><svg class="glyph area-key" width="13" height="13" viewBox="-6 -6 12 12" aria-hidden="true"><rect x="-5.5" y="-5.5" width="11" height="11"/></svg><span>Rounded area (sensitive site)</span></li></ul>`;
  $('grade-key').innerHTML = GRADES.map(g => `<li>${glyph(g.id, 16)}<span><b>${esc(g.label)}.</b> ${esc(g.def)} <i>What would change the grade:</i> ${esc(g.change)}</span></li>`).join('');
}
