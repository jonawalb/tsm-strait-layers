// Totals for the incidents in view: by grade, grade by actor, cumulative count over time, and by region.
import { GRADES, glyph, esc, regionName } from './model.js';

const count = (list, f) => list.reduce((m, r) => { const k = f(r); m.set(k, (m.get(k) || 0) + 1); return m; }, new Map());

function byGrade(list) {
  const c = count(list, r => r.grade), max = Math.max(1, ...c.values());
  return `<table class="bars" aria-label="Incidents by grade"><tbody>${GRADES.map(g => {
    const n = c.get(g.id) || 0;
    return `<tr><th scope="row">${glyph(g.id, 12)} ${esc(g.label)}</th>
      <td><span class="bar ${g.cls}" style="width:${(n / max * 100).toFixed(1)}%"></span></td><td class="num">${n}</td></tr>`;
  }).join('')}</tbody></table>`;
}

function byActor(list) {
  const actors = [...count(list, r => r.actor_reported || 'Not reported').entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  if (!actors.length) return '';
  return `<div class="tablewrap"><table class="xtab"><caption class="fine">Grade by reported actor. Same scale for every actor.</caption>
    <thead><tr><th scope="col">Actor, reported</th>${GRADES.map(g => `<th scope="col" class="num" title="${esc(g.label)}">${glyph(g.id, 11)}<span class="tsm-vh"> ${esc(g.label)}</span></th>`).join('')}<th scope="col" class="num">All</th></tr></thead>
    <tbody>${actors.map(([a, n]) => `<tr><th scope="row">${esc(a)}</th>${GRADES.map(g =>
      `<td class="num">${list.filter(r => (r.actor_reported || 'Not reported') === a && r.grade === g.id).length || '·'}</td>`).join('')}<td class="num">${n}</td></tr>`).join('')}</tbody>
  </table></div>`;
}

function timeline(list) {
  const dates = list.map(r => r.claimed_date).filter(Boolean).sort();
  if (!dates.length) return '';
  const t = d => Date.parse(d + 'T00:00:00Z');
  const t0 = t(dates[0]), t1 = Math.max(t(dates[dates.length - 1]), t0 + 864e5);
  const W = 320, H = 110, L = 28, R = 8, T = 8, B = 20, n = dates.length;
  const x = d => L + (t(d) - t0) / (t1 - t0) * (W - L - R), y = k => H - B - k / n * (H - T - B);
  let d = `M${L} ${y(0)}`;
  dates.forEach((dt, i) => { d += `H${x(dt).toFixed(1)}V${y(i + 1).toFixed(1)}`; });
  d += `H${W - R}`;
  return `<svg class="cum" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(`Cumulative incidents in view: ${n} from ${dates[0]} to ${dates[n - 1]}`)}">
    <line class="ax" x1="${L}" y1="${H - B}" x2="${W - R}" y2="${H - B}"/><line class="ax" x1="${L}" y1="${T}" x2="${L}" y2="${H - B}"/>
    <path class="cum-line" d="${d}"/>
    <text class="tick" x="${L - 4}" y="${y(n) + 4}" text-anchor="end">${n}</text><text class="tick" x="${L - 4}" y="${H - B + 4}" text-anchor="end">0</text>
    <text class="tick" x="${L}" y="${H - 5}">${dates[0]}</text><text class="tick" x="${W - R}" y="${H - 5}" text-anchor="end">${dates[n - 1]}</text>
  </svg>`;
}

function byRegion(list) {
  const c = [...count(list, r => r._region).entries()].sort((a, b) => b[1] - a[1]);
  if (!c.length) return '';
  return `<div class="tablewrap"><table><thead><tr><th scope="col">Region</th><th scope="col" class="num">Incidents</th><th scope="col" class="num">Damaged or destroyed</th><th scope="col">Imagery dates</th></tr></thead>
    <tbody>${c.map(([id, n]) => {
      const rs = list.filter(r => r._region === id);
      const hit = rs.filter(r => r.grade === 'damaged' || r.grade === 'destroyed').length;
      const ds = rs.flatMap(r => [r.before?.date, r.after?.date]).filter(Boolean).sort();
      return `<tr><th scope="row">${esc(regionName(id))}</th><td class="num">${n}</td><td class="num">${hit}</td><td class="num">${esc(ds[0] || '')}${ds.length > 1 ? ' to ' + esc(ds[ds.length - 1]) : ''}</td></tr>`;
    }).join('')}</tbody></table></div>`;
}

export function renderAggregates(host, list) {
  if (!list.length) { host.innerHTML = '<p class="fine">No incidents in view, so no totals.</p>'; return; }
  host.innerHTML = `<h3>By grade</h3>${byGrade(list)}<h3>By actor</h3>${byActor(list)}
    <h3>Cumulative, by claimed date</h3>${timeline(list)}<h3>By region</h3>${byRegion(list)}`;
}
