// Execution: share of each year's money paid out, from DGBAS final accounts (dot chart + table + findings).
import { el } from '../../../shared/js/mapkit.js';
import { EXEC, FINDINGS, money, pct, esc, srcLinks } from './model.js';

// Each series reads one rate field from the rows of one scope.
const SERIES = [
  { scope: 'mnd_general', field: 'paid', label: 'Annual MND budget, paid in year', short: 'MND, paid', cls: 'reg' },
  { scope: 'mnd_general', field: 'committed', label: 'Annual MND budget, committed (incl. carry-over)', short: 'MND, committed', cls: 'reg hollow' },
  { scope: 'other', field: 'paid', label: 'General equipment line, paid in year', short: 'Gen. equipment', cls: 'spec3' },
  { scope: 'seaair_special', field: 'paid', label: 'Sea-air special budget, paid of available', short: 'Sea-air', cls: 'spec2' },
  { scope: 'f16v_special', field: 'paid', label: 'F-16V special budget, paid of available', short: 'F-16V', cls: 'spec1' },
];

export function createExec(svg, table, findingsEl, getCur) {
  const box = svg.parentElement;
  const fys = [...new Set(EXEC.map(r => r.fy))].sort();
  const pts = s => EXEC.filter(r => r.scope === s.scope && r[s.field] != null).sort((a, b) => a.fy - b.fy);
  const present = SERIES.filter(s => pts(s).length);

  function draw() {
    svg.textContent = '';
    const W = Math.max(320, box.clientWidth), narrow = W < 620;
    const L = 40, R = 10, B = 24;
    svg.setAttribute('viewBox', `0 0 ${W} 400`);
    // Legend first (wrapped into rows), so the plot starts below however many rows it needs
    let lx = L, ly = 12;
    present.forEach(s => {
      const lg = el('g', { class: 'e-leg' }, svg);
      const t = el('text', { x: lx + 13, y: ly + 4 }, lg, narrow ? s.short : s.label);
      const w = 13 + t.getComputedTextLength() + 16;
      if (lx + w > W - R && lx > L) { lx = L; ly += 18; t.setAttribute('x', lx + 13); t.setAttribute('y', ly + 4); }
      el('circle', { cx: lx + 5, cy: ly, r: 4.5, class: `e-dot ${s.cls}` }, lg);
      lx += w;
    });
    const T = ly + 22, H = T + (narrow ? 200 : 210) + B;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('height', H);
    const Y = v => T + (1 - v / 100) * (H - T - B);
    const X = fy => L + (fys.indexOf(fy) + 0.5) / fys.length * (W - L - R);
    const g = el('g', { class: 'tsm-axis' }, svg);
    for (let v = 0; v <= 100; v += 20) {
      el('line', { x1: L, x2: W - R, y1: Y(v), y2: Y(v), class: v === 100 ? 'full' : '' }, g);
      el('text', { x: L - 5, y: Y(v) + 4, 'text-anchor': 'end' }, g, `${v}%`);
    }
    fys.forEach(fy => el('text', { x: X(fy), y: H - 6, 'text-anchor': 'middle' }, g, narrow ? `'${String(fy).slice(2)}` : `FY${fy}`));
    present.forEach(s => {
      const p = pts(s);
      if (p.length > 1) el('path', { class: `e-line ${s.cls}`, d: p.map((r, i) => `${i ? 'L' : 'M'}${X(r.fy)} ${Y(r[s.field])}`).join('') }, svg);
      p.forEach(r => {
        const c = el('circle', { cx: X(r.fy), cy: Y(r[s.field]), r: 5, class: `e-dot ${s.cls}` }, svg);
        el('title', {}, c, `${s.label}, FY${r.fy}: ${pct(r[s.field])}`);
      });
    });
    // Label the F-16V low point, the series' most striking value
    const f = EXEC.find(r => r.scope === 'f16v_special' && r.fy === 2024);
    if (f && f.paid != null) el('text', { class: 'e-ann', x: X(2024) - 9, y: Y(f.paid) + 4, 'text-anchor': 'end' }, svg, `F-16V ${pct(f.paid)}`);
  }

  function renderTable() {
    const cur = getCur();
    const body = table.querySelector('tbody');
    const all = [...EXEC].sort((a, b) => b.fy - a.fy || a.scope.localeCompare(b.scope));
    body.innerHTML = all.map(r => `<tr>
      <td>${r.fy}</td><td>${esc(r.label)}</td>
      <td class="r num" data-l="Available">${money(r.budget, { cur, fy: r.fy })}</td>
      <td class="r num" data-l="Paid">${money(r.actual, { cur, fy: r.fy })}</td>
      <td class="r num" data-l="Carried over">${money(r.carry, { cur, fy: r.fy })}</td>
      <td class="r num" data-l="Paid in year"><b>${pct(r.paid)}</b></td>
      <td class="r num" data-l="Committed">${r.committed != null ? pct(r.committed) : '—'}${r.lyRate ? `<small>LY Budget Center: ${pct(r.lyRate.v)} ${srcLinks(r.lyRate.s)}</small>` : ''}</td>
      <td>${srcLinks(r.s)}${r.page ? `<small>${esc(String(r.page).replace('PDF ', ''))}</small>` : ''}</td></tr>`).join('');
    findingsEl.innerHTML = FINDINGS.length ? `<li class="fh"><b>Findings on programs</b> <small>Legislative Yuan Budget Center (quoting the National Audit Office where noted) and press where marked</small></li>` +
      [...FINDINGS].sort((a, b) => b.fy - a.fy).map(f => `<li><span class="d">FY${f.fy} · ${esc(f.program)}</span>${esc(f.text)} ${srcLinks(f.s)}${f.page ? ` <small>p. ${esc(f.page)}</small>` : ''}</li>`).join('') : '';
  }

  new ResizeObserver(draw).observe(box);
  renderTable();
  return { update: renderTable };
}
