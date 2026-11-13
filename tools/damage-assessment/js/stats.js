// Summary statistics for the records currently shown: counts by grade, actor, category and region,
// plus cumulative incidents over time. Counts what the list holds; it is not a measure of total harm.

import { GRADES, GRADE, glyph, CATEGORY, regionOf, regionName, esc } from './model.js';

let uid = 0;

function tally(list, keyFn) {
  const m = new Map();
  for (const r of list) { const k = keyFn(r); m.set(k, (m.get(k) || 0) + 1); }
  return [...m.entries()].sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0])));
}

/** Horizontal bars: label, optional glyph, bar length and the number. The number is always printed. */
function bars(rows, max, labelFn, glyphFn) {
  return `<ul class="da-bars">${rows.map(([k, n]) => {
    const w = max && n ? Math.max(2, (n / max) * 100) : 0;
    return `<li><span class="da-bl">${glyphFn ? glyphFn(k) : ''}${esc(labelFn(k))}</span>
      <span class="da-bt" aria-hidden="true"><span class="da-bf${glyphFn ? ` ${esc(GRADE[k]?.cls || '')}` : ''}" style="width:${w.toFixed(1)}%"></span></span>
      <span class="da-bn num">${n}</span></li>`;
  }).join('')}</ul>`;
}

function section(id, title, body, note = '') {
  return `<section class="da-ssec" aria-labelledby="${id}"><h3 id="${id}">${esc(title)}</h3>${note}${body}</section>`;
}

/** Cumulative count by claimed date, drawn as a step line. Returns markup. */
function cumulative(list, id) {
  const dates = list.map(r => r.claimed_date).filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d || '')).sort();
  if (!dates.length) return '<p class="fine">No dated records.</p>';
  const W = 320, H = 150, L = 34, R = 10, T = 10, B = 26;
  const t = d => Date.parse(d + 'T00:00:00Z');
  const t0 = t(dates[0]), t1 = t(dates[dates.length - 1]);
  const span = Math.max(t1 - t0, 864e5);
  const pad = t1 === t0 ? 864e5 * 15 : 0;              // a single date still gets a visible run
  const x = d => L + ((t(d) - t0 + pad) / (span + 2 * pad)) * (W - L - R);
  const n = dates.length;
  const y = c => T + (1 - c / n) * (H - T - B);
  const pts = [[L, y(0)]];
  dates.forEach((d, i) => { const xx = x(d); pts.push([xx, y(i)], [xx, y(i + 1)]); });
  pts.push([W - R, y(n)]);
  const path = 'M' + pts.map(p => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('L');
  const area = `${path}L${W - R} ${y(0).toFixed(1)}L${L} ${y(0).toFixed(1)}Z`;
  const ticks = n <= 4 ? [...new Set([0, ...Array.from({ length: n }, (_, i) => i + 1)])] : [0, Math.round(n / 2), n];
  const yt = ticks.map(c => `<line class="da-grid" x1="${L}" x2="${W - R}" y1="${y(c).toFixed(1)}" y2="${y(c).toFixed(1)}"/>
    <text class="da-ax" x="${L - 5}" y="${(y(c) + 3.5).toFixed(1)}" text-anchor="end">${c}</text>`).join('');
  const first = dates[0], last = dates[n - 1];
  const xt = `<text class="da-ax" x="${L}" y="${H - 8}">${esc(first)}</text>`
    + (last !== first ? `<text class="da-ax" x="${W - R}" y="${H - 8}" text-anchor="end">${esc(last)}</text>` : '');
  const summary = `${n} incident${n === 1 ? '' : 's'} from ${first}${last !== first ? ` to ${last}` : ''}.`;
  return `<svg class="da-cum" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="${id}-ct ${id}-cd" preserveAspectRatio="xMidYMid meet">
      <title id="${id}-ct">Cumulative incidents by claimed date</title><desc id="${id}-cd">${esc(summary)}</desc>
      ${yt}<line class="da-axl" x1="${L}" x2="${W - R}" y1="${y(0).toFixed(1)}" y2="${y(0).toFixed(1)}"/>
      <path class="da-cuma" d="${area}"/><path class="da-cuml" d="${path}"/>
      ${dates.map((d, i) => `<circle class="da-cumd" cx="${x(d).toFixed(1)}" cy="${y(i + 1).toFixed(1)}" r="2.6"/>`).join('')}
      ${xt}</svg><p class="fine">${esc(summary)} Each step is one incident on its claimed date.</p>`;
}

/** Fill `el` with summary statistics for `list` (records already passed through model.viewRecord). */
export function renderStats(el, list, opts = {}) {
  if (!el) return;
  const recs = Array.isArray(list) ? list.filter(Boolean) : [];
  const id = `da-s${++uid}`;
  const unpublished = recs.filter(r => r.verification !== 'verified' || r._publishable === false).length;
  const note = unpublished
    ? `<p class="da-snote">This internal view includes ${unpublished} record${unpublished === 1 ? '' : 's'} not yet published. Public counts reflect published, verified records only and are not a measure of total harm.</p>`
    : '<p class="da-snote">Counts reflect published, verified records only and are not a measure of total harm.</p>';
  const synth = recs.some(r => r.synthetic) ? '<p class="da-synth" role="note"><b>Synthetic test data.</b> These counts describe made-up records.</p>' : '';

  if (!recs.length) {
    el.innerHTML = opts.filtered
      ? `<div class="da-stats"><div class="da-empty"><b>No incidents match these filters</b>
      <span>Clear the filters or widen the date range to see counts.</span></div>${note}</div>`
      : `<div class="da-stats"><div class="da-empty"><b>No published incidents yet</b>
      <span>Records appear here after review: verified, with two independent sources.</span></div>${note}</div>`;
    return;
  }

  // Grades: every grade is listed, including zeros, so the scale is always visible.
  const byGrade = new Map(tally(recs, r => r.grade));
  const gradeRows = GRADES.map(g => [g.id, byGrade.get(g.id) || 0]);
  const gMax = Math.max(...gradeRows.map(r => r[1]));
  const actors = tally(recs, r => r.actor_reported || 'Not reported');
  const cats = tally(recs, r => r.target_category || 'unknown');
  const regions = tally(recs, r => r._region || regionOf(r));
  const max = rows => Math.max(0, ...rows.map(r => r[1]));

  const regionList = `<ul class="da-reg">${regions.map(([rid, n]) => {
    const rs = recs.filter(r => (r._region || regionOf(r)) === rid);
    const gs = tally(rs, r => r.grade).map(([g, c]) => `<span class="da-rg">${glyph(g, 12)}${esc(GRADE[g]?.short || g)} <span class="num">${c}</span></span>`).join('');
    const ds = rs.map(r => r.claimed_date).filter(Boolean).sort();
    const range = ds.length ? (ds[0] === ds[ds.length - 1] ? ds[0] : `${ds[0]} to ${ds[ds.length - 1]}`) : 'no dates';
    return `<li><p><b>${esc(regionName(rid))}</b> <span class="num">${n}</span> <span class="da-muted">incident${n === 1 ? '' : 's'}, ${esc(range)}</span></p><p class="da-rgs">${gs}</p></li>`;
  }).join('')}</ul>`;

  el.innerHTML = `<div class="da-stats">
    ${synth}
    <p class="da-stot"><span class="num">${recs.length}</span> incident${recs.length === 1 ? '' : 's'} in view</p>
    ${note}
    ${section(`${id}-g`, 'By damage grade', bars(gradeRows, gMax, k => GRADE[k]?.label || k, k => glyph(k, 13)))}
    ${section(`${id}-a`, 'By actor, as reported by sources', bars(actors, max(actors), k => k),
      '<p class="fine">Who sources say acted. Not inferred from imagery.</p>')}
    ${section(`${id}-c`, 'By target category', bars(cats, max(cats), k => CATEGORY[k] || k))}
    ${section(`${id}-t`, 'Incidents over time', cumulative(recs, id))}
    ${section(`${id}-r`, 'By region', regionList)}
  </div>`;
}
