// Incident detail panel: grade, before/after swipe slider, limits, claimed vs observed, evidence and history.
// Takes a record already passed through model.viewRecord. Shows what the record says; infers nothing from pixels.

import { GRADE, glyph, CONFIDENCE, VERIFICATION, CATEGORY, regionName, safeUrl, esc, fmtDate } from './model.js';

const TOOL_ROOT = new URL('../', import.meta.url);
const REDUCED = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
let uid = 0;

/** Image URL resolved against the tool folder, so the module works from any page. Empty if unsafe or missing. */
function imgSrc(u) {
  const s = safeUrl(u);
  if (!s) return '';
  try { return new URL(s, TOOL_ROOT).href; } catch { return ''; }
}

const isSentinel = s => /sentinel/i.test(String(s?.sensor || '')) || /^S2[AB]?[_-]/i.test(String(s?.scene_id || ''));
const isLandsat = s => /landsat/i.test(String(s?.sensor || '')) || /^L[CE]0\d_/i.test(String(s?.scene_id || ''));

/** Imagery credit for a before/after pair: Copernicus with the year of each Sentinel scene, USGS for Landsat. */
export function credit(rec) {
  const sides = [rec.before || {}, rec.after || {}];
  const years = [...new Set(sides.filter(isSentinel).map(s => String(s.date || '').slice(0, 4)).filter(Boolean))];
  const parts = [];
  if (sides.some(isSentinel)) parts.push(`Contains modified Copernicus Sentinel data${years.length ? ' ' + years.join(', ') : ''}.`);
  if (sides.some(isLandsat)) parts.push('Landsat imagery courtesy of the U.S. Geological Survey.');
  return parts.join(' ');
}
const km = m => (m >= 1000 ? `${(m / 1000).toFixed(m >= 10000 ? 0 : 1)} km` : `${Math.round(m)} m`);
const internalPill = x => (x && x.tier === 'internal' ? ' <span class="pill da-int-pill">internal</span>' : '');

function header(rec) {
  const g = GRADE[rec.grade] || GRADE.inconclusive;
  const ver = VERIFICATION[rec.verification] || rec.verification || 'Unknown';
  return `
    ${rec.synthetic ? `<p class="da-synth" role="note"><b>Synthetic test record.</b> Nothing here happened. The place, sources and images are made up for testing.</p>` : ''}
    <header class="da-dhead">
      <p class="eyebrow">${esc(CATEGORY[rec.target_category] || rec.target_category || 'Unknown')} · ${esc(regionName(rec._region))}</p>
      <h2 class="da-title">${esc(rec.title)}</h2>
      <p class="da-grade ${esc(g.cls)}">${glyph(g.id, 18)}<b>${esc(g.label)}</b>
        <span class="da-badge" data-c="${esc(rec.confidence)}">${esc(CONFIDENCE[rec.confidence] || 'Confidence not recorded')}</span>
        <span class="da-badge da-ver" data-v="${esc(rec.verification)}">${esc(ver)}</span></p>
      <p class="da-gdef">${esc(g.def)} <span class="da-muted">What would change this grade: ${esc(g.change)}</span></p>
      <dl class="da-facts">
        <div><dt>Claimed date</dt><dd>${esc(fmtDate(rec.claimed_date))}</dd></div>
        <div><dt>Actor, as reported by sources</dt><dd>${esc(rec.actor_reported || 'Not reported')}</dd></div>
        <div><dt>Actor, independently verified</dt><dd>${rec.actor_verified ? esc(rec.actor_verified) : 'Not verified'}</dd></div>
        <div><dt>Location</dt><dd class="num">${esc(Number(rec.lat).toFixed(rec._area ? 1 : 4))}, ${esc(Number(rec.lon).toFixed(rec._area ? 1 : 4))}${rec._area ? ' <span class="da-muted">(sensitive site: rounded to 0.1 degree)</span>' : ''}</dd></div>
      </dl>
      <p class="fine">We record who sources say acted. The imagery cannot show who acted, why, or whether people at the site were civilians.</p>
    </header>`;
}

function layer(scene, side, rec) {
  const src = imgSrc(scene?.image_url);
  const word = side === 'before' ? 'Before' : 'After';
  if (!src) {
    const why = rec._withheld ? 'Imagery withheld for a sensitive site' : `${word} image not available`;
    return `<div class="da-ph" data-side="${side}"><span>${esc(why)}</span></div>`;
  }
  const alt = `${word}: ${scene.sensor || 'image'}, ${fmtDate(scene.date)}`;
  return `<img src="${esc(src)}" alt="${esc(alt)}" data-side="${side}" draggable="false" decoding="async">`;
}

function imagery(rec, id) {
  const b = rec.before || {}, a = rec.after || {};
  const hasB = !!imgSrc(b.image_url), hasA = !!imgSrc(a.image_url);
  const cr = credit(rec);
  const creditLine = cr ? `<p class="da-credit">${esc(cr)}</p>` : '';
  const sensors = [...new Set([b.sensor, a.sensor].filter(Boolean))].join(' / ');
  const dateTag = (w, s) => `<span class="da-tag">${w} · ${esc(fmtDate(s.date))}</span>`;
  let body;
  if (!hasB && !hasA) {
    body = `<div class="da-ph da-ph-solo"><span>${rec._withheld ? 'Imagery withheld for a sensitive site. The public view shows the area only.' : 'Before and after images not available for this record.'}</span>
      <span class="da-muted">Before ${esc(fmtDate(b.date))} · After ${esc(fmtDate(a.date))}</span></div>`;
  } else {
    body = `
      <div class="da-cmp" data-mode="swipe" style="--v:50%">
        <div class="da-frame" id="${id}-sl" role="slider" tabindex="0" aria-valuemin="0" aria-valuemax="100" aria-valuenow="50"
          aria-valuetext="Divider at 50 percent" aria-label="Before and after divider. Left shows before, right shows after.">
          <div class="da-lyr da-bef">${layer(b, 'before', rec)}${dateTag('Before', b)}</div>
          <div class="da-lyr da-aft">${layer(a, 'after', rec)}${dateTag('After', a)}</div>
          <div class="da-bar" aria-hidden="true"><span class="da-knob"></span></div>
        </div>
      </div>
      <div class="da-cmpctl">
        <button type="button" class="btn da-sbs" aria-pressed="false" aria-controls="${id}-sl">Side by side</button>
        <span class="fine">Drag the divider or use the arrow keys. Home and End jump to each image.</span>
      </div>`;
  }
  return `<section class="da-sec" aria-labelledby="${id}-img"><h3 id="${id}-img">Before and after</h3>
    <p class="da-dates num">Before image ${esc(fmtDate(b.date))} · After image ${esc(fmtDate(a.date))}</p>
    ${body}
    ${sensors ? `<p class="fine">Sensor: ${esc(sensors)}</p>` : ''}${creditLine}
    <aside class="da-limits" aria-label="Limits of this imagery">
      <b>Limits of this imagery.</b> Sentinel-2 shows 10 m per pixel, so it misses small or interior damage.
      It is optical: cloud, smoke and haze block the view, and night passes show nothing.
      No visible damage does not mean no damage.
    </aside></section>`;
}

function claimed(rec, id) {
  return `<section class="da-sec" aria-labelledby="${id}-cv"><h3 id="${id}-cv">Claimed vs observed</h3>
    <div class="da-cv">
      <div><p class="da-k">Claimed</p><p>${esc(rec.stated_target || 'No statement recorded.')}</p></div>
      <div><p class="da-k">Observed in imagery</p><p>${esc(rec.observed_result || 'No observation recorded.')}</p></div>
    </div></section>`;
}

function evidence(rec, id, internal) {
  const srcs = rec.sources || [];
  const items = srcs.map(s => {
    const u = safeUrl(s.url);
    const t = u ? `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(s.title)}</a>` : esc(s.title);
    return `<li>${t}${internal ? internalPill(s) : ''}<span class="da-muted">${esc(s.publisher)} · ${esc(fmtDate(s.date))}</span></li>`;
  }).join('');
  return `<section class="da-sec" aria-labelledby="${id}-ev"><h3 id="${id}-ev">Evidence</h3>
    ${items ? `<ol class="da-list">${items}</ol>` : '<p class="fine">No sources listed.</p>'}
    <p class="da-k">Geolocation basis</p><p>${esc(rec.geolocation_basis || 'Not recorded.')}</p></section>`;
}

function scenes(rec, id) {
  const row = (w, s) => `<div><dt>${w}</dt><dd><span class="num">${esc(fmtDate(s.date))}</span> · scene <code>${esc(s.scene_id || 'not recorded')}</code></dd></div>`;
  return `<section class="da-sec" aria-labelledby="${id}-sc"><h3 id="${id}-sc">Scenes</h3>
    <dl class="da-facts">${row('Before', rec.before || {})}${row('After', rec.after || {})}</dl></section>`;
}

function nearby(rec, id, internal) {
  const list = (rec.nearby_civilian_objects || []).slice().sort((x, y) => x.distance_m - y.distance_m);
  const body = list.length
    ? `<ul class="da-list">${list.map(o => `<li><b>${esc(o.name)}</b> <span class="num">${esc(km(o.distance_m))}</span> away${internal ? internalPill(o) : ''}
        <span class="da-muted">${esc(o.type)} · source: ${esc(o.source)} · ${esc(fmtDate(o.date))}</span></li>`).join('')}</ul>`
    : `<p class="fine">${rec._withheld ? 'Withheld for a sensitive site.' : 'None recorded.'}</p>`;
  return `<section class="da-sec" aria-labelledby="${id}-nb"><h3 id="${id}-nb">Nearby civilian objects</h3>${body}
    <p class="fine">Listed from open map data with the source and date shown. Not identified from the imagery.</p></section>`;
}

function revisions(rec, id, internal) {
  const list = rec.revisions || [];
  return `<section class="da-sec" aria-labelledby="${id}-rv"><h3 id="${id}-rv">Revision log</h3>
    ${list.length ? `<ol class="da-list da-rev">${list.map(r => `<li><span class="num">${esc(fmtDate(r.date))}</span> ${esc(r.change)}${internal && r.by ? ` <span class="da-muted">by ${esc(r.by)}</span>` : ''}</li>`).join('')}</ol>` : '<p class="fine">No revisions recorded.</p>'}
    ${rec.reviewed_date ? `<p class="fine">Last reviewed ${esc(rec.reviewed_date)}.</p>` : ''}</section>`;
}

function internalBlock(rec, id) {
  const yes = v => (v ? 'Yes' : 'No');
  return `<section class="da-sec da-internal" aria-labelledby="${id}-in"><h3 id="${id}-in">Internal fields</h3>
    <p class="fine">Shown only in the internal view. The public page never carries these.</p>
    <dl class="da-facts">
      <div><dt>Record ID</dt><dd><code>${esc(rec.id)}</code></dd></div>
      <div><dt>Tier</dt><dd>${esc(rec.tier || 'not set')}</dd></div>
      <div><dt>Publishable now</dt><dd>${yes(rec._publishable)} <span class="da-muted">(verified, two independent public sources, not internal)</span></dd></div>
      <div><dt>Sensitive site</dt><dd>${yes(rec.sensitive)}${rec.sensitive ? ' <span class="da-muted">(public view rounds location and withholds imagery)</span>' : ''}</dd></div>
      <div><dt>Analyst</dt><dd>${esc(rec.analyst || 'Not recorded')}</dd></div>
      <div><dt>Reviewed</dt><dd>${esc(rec.reviewed_date || 'Not recorded')}</dd></div>
      <div><dt>Notes</dt><dd>${esc(rec.notes || 'None')}</dd></div>
    </dl></section>`;
}

/** Fill `el` with the detail view for one record. */
export function renderDetail(el, rec, { internal = false } = {}) {
  if (!el) return;
  if (!rec) {
    el.innerHTML = '<div class="da-detail"><p class="fine">Select an incident to see its record.</p></div>';
    return;
  }
  const id = `da-d${++uid}`;
  el.innerHTML = `<article class="da-detail${internal ? ' da-is-internal' : ''}" aria-labelledby="${id}-t">
    ${header(rec).replace('class="da-title"', `class="da-title" id="${id}-t"`)}
    ${imagery(rec, id)}${claimed(rec, id)}${evidence(rec, id, internal)}${scenes(rec, id)}
    ${nearby(rec, id, internal)}${revisions(rec, id, internal)}${internal ? internalBlock(rec, id) : ''}
  </article>`;
  wireCompare(el);
}

function wireCompare(root) {
  const cmp = root.querySelector('.da-cmp');
  if (!cmp) return;
  const sl = cmp.querySelector('.da-frame');
  const toggle = root.querySelector('.da-sbs');
  let v = 50;
  const set = n => {
    v = Math.max(0, Math.min(100, Math.round(n)));
    cmp.style.setProperty('--v', `${v}%`);
    sl.setAttribute('aria-valuenow', String(v));
    sl.setAttribute('aria-valuetext', v === 0 ? 'After image only' : v === 100 ? 'Before image only' : `Divider at ${v} percent`);
  };
  const fromEvent = ev => {
    const r = sl.getBoundingClientRect();
    if (r.width) set(((ev.clientX - r.left) / r.width) * 100);
  };
  let dragging = false;
  sl.addEventListener('pointerdown', ev => {
    if (cmp.dataset.mode !== 'swipe' || ev.button > 0) return;
    dragging = true; sl.setPointerCapture?.(ev.pointerId); sl.focus({ preventScroll: true }); fromEvent(ev);
    cmp.classList.add('da-drag');
  });
  sl.addEventListener('pointermove', ev => { if (dragging) fromEvent(ev); });
  const stop = () => { dragging = false; cmp.classList.remove('da-drag'); };
  sl.addEventListener('pointerup', stop);
  sl.addEventListener('pointercancel', stop);
  sl.addEventListener('keydown', ev => {
    if (cmp.dataset.mode !== 'swipe') return;
    const step = ev.shiftKey ? 10 : 2;
    const k = { ArrowLeft: v - step, ArrowDown: v - step, ArrowRight: v + step, ArrowUp: v + step,
      PageDown: v - 10, PageUp: v + 10, Home: 0, End: 100 }[ev.key];
    if (k === undefined) return;
    ev.preventDefault(); set(k);
  });
  // A broken image link falls back to the placeholder instead of a broken-image icon.
  cmp.querySelectorAll('img').forEach(img => img.addEventListener('error', () => {
    const ph = document.createElement('div');
    ph.className = 'da-ph';
    ph.innerHTML = `<span>${img.dataset.side === 'before' ? 'Before' : 'After'} image not available</span>`;
    img.replaceWith(ph);
  }, { once: true }));
  toggle?.addEventListener('click', () => {
    const sbs = cmp.dataset.mode !== 'sbs';
    cmp.dataset.mode = sbs ? 'sbs' : 'swipe';
    toggle.setAttribute('aria-pressed', String(sbs));
    // In side-by-side mode the frame is not a slider, so take it out of the tab order and the slider role.
    const aria = ['aria-valuemin', 'aria-valuemax', 'aria-valuenow', 'aria-valuetext'];
    if (sbs) {
      aria.forEach(a => sl.removeAttribute(a));
      sl.setAttribute('role', 'group'); sl.setAttribute('tabindex', '-1'); sl.setAttribute('aria-label', 'Before and after, side by side');
    } else {
      sl.setAttribute('role', 'slider'); sl.setAttribute('tabindex', '0'); sl.setAttribute('aria-valuemin', '0'); sl.setAttribute('aria-valuemax', '100');
      sl.setAttribute('aria-label', 'Before and after divider. Left shows before, right shows after.'); set(v);
    }
    if (!REDUCED) cmp.animate?.([{ opacity: 0.6 }, { opacity: 1 }], { duration: 160 });
  });
  set(50);
}
