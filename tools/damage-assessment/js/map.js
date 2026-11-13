// SVG incident map for any region: one projection per region preset, pan and zoom through the viewBox.
import { createProjection, el } from '../../../shared/js/mapkit.js';
import { LAND_TAIWAN } from '../../../shared/data/land-taiwan.js';
import { WORLD } from '../data/world.js';
import { REGION, GRADE, shapePath } from './model.js';

const VW = 1000, VH = 620;              // fixed viewBox aspect; each region box is fitted into it
const MAX_ZOOM = 80;

// Country rings and label points, once.
const RINGS = [], LABELS = [];
for (const f of WORLD.features) {
  const g = f.geometry; if (!g) continue;
  const polys = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
  let lon0 = 180, lon1 = -180;
  for (const p of polys) for (const r of p) { RINGS.push(r); for (const [x] of r) { lon0 = Math.min(lon0, x); lon1 = Math.max(lon1, x); } }
  const pr = f.properties || {};
  if (pr.name && pr.lx != null && !pr.small) LABELS.push({ name: pr.name, ll: [pr.lx, pr.ly], span: Math.min(lon1 - lon0, 60) });
}

export function createMap(svg, { onSelect, onView }) {
  svg.setAttribute('viewBox', `0 0 ${VW} ${VH}`);
  svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
  const root = el('g', {}, svg);
  const layers = {};
  for (const k of ['sea', 'grat', 'land', 'labels', 'marks', 'sel']) layers[k] = el('g', { class: 'm-' + k }, root);
  let proj = null, base = null, vb = null, region = 'world', items = [], selected = null, raf = 0;

  function setRegion(id, view = null) {
    region = REGION[id] ? id : 'world';
    const [lon0, lon1, lat0, lat1] = REGION[region].box;
    proj = createProjection({ lon0, lon1, lat0, lat1, width: VW });
    // Fit the region's projected box into the fixed viewBox.
    const s = Math.max(proj.W / VW, proj.H / VH);
    base = { w: VW * s, h: VH * s }; base.x = (proj.W - base.w) / 2; base.y = (proj.H - base.h) / 2;
    vb = view ? clampView(view) : { ...base };
    drawStatic();
    apply();
  }

  function drawStatic() {
    for (const k of ['sea', 'grat', 'land']) layers[k].replaceChildren();
    const [a, b] = [proj.project([-180, 85]), proj.project([180, -85])];
    el('rect', { x: a[0], y: a[1], width: b[0] - a[0], height: b[1] - a[1], class: 'tsm-sea' }, layers.sea);
    const span = REGION[region].box[1] - REGION[region].box[0];
    const step = span > 200 ? 30 : span > 40 ? 10 : span > 12 ? 5 : 1;
    for (let lon = -180; lon <= 180; lon += step) el('path', { d: proj.line([[lon, -85], [lon, 85]]), class: 'grat' }, layers.grat);
    for (let lat = -80; lat <= 80; lat += step) el('path', { d: proj.line([[-180, lat], [180, lat]]), class: 'grat' }, layers.grat);
    el('path', { d: proj.path(RINGS), class: 'tsm-land', 'fill-rule': 'evenodd' }, layers.land);
    // The 10 m Taiwan layer is cut at 115-125E / 20-28N; clip just inside that box so the cut edges get no coastline.
    const [c0, c1] = [proj.project([115.03, 27.97]), proj.project([124.97, 20.03])];
    const clip = el('clipPath', { id: 'da-tw-clip' }, layers.land);
    el('rect', { x: c0[0], y: c0[1], width: c1[0] - c0[0], height: c1[1] - c0[1] }, clip);
    el('path', { d: proj.path(LAND_TAIWAN), class: 'tsm-land detail', 'fill-rule': 'evenodd', 'clip-path': 'url(#da-tw-clip)' }, layers.land);
  }

  const upp = () => vb.w / (svg.clientWidth || VW);        // viewBox units per CSS pixel

  function clampView(v) {
    const w = Math.min(Math.max(v.w, base.w / MAX_ZOOM), base.w * 1.5), h = w * VH / VW;
    const [x0, y0] = proj.project([-200, 85]), [x1, y1] = proj.project([200, -85]);
    const cx = Math.min(Math.max(v.x + v.w / 2, x0), x1), cy = Math.min(Math.max(v.y + v.h / 2, y0), y1);
    return { x: cx - w / 2, y: cy - h / 2, w, h };
  }

  function apply() {
    svg.setAttribute('viewBox', `${vb.x} ${vb.y} ${vb.w} ${vb.h}`);
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => { drawLabels(); drawMarks(); });
    onView?.(getView());
  }

  function drawLabels() {
    layers.labels.replaceChildren();
    const u = upp(), fs = 11 * u;
    const kx = proj.W / ((REGION[region].box[1] - REGION[region].box[0]) || 1);   // units per degree of longitude
    for (const L of LABELS) {
      if (L.span * kx / u < 70) continue;                                        // too small on screen
      const [x, y] = proj.project(L.ll);
      if (x < vb.x || x > vb.x + vb.w || y < vb.y || y > vb.y + vb.h) continue;
      el('text', { x, y, class: 't-country', 'font-size': fs.toFixed(3), 'text-anchor': 'middle' }, layers.labels, L.name);
    }
  }

  function drawMarks() {
    layers.marks.replaceChildren(); layers.sel.replaceChildren();
    const u = upp(), r = 7.5 * u;
    for (const it of items) {
      const g = GRADE[it.grade] || GRADE.inconclusive;
      const [x, y] = proj.project([it.lon, it.lat]);
      const label = `${it.title}. ${g.label}. Claimed date ${it.claimed_date}.${it._area ? ' Location shown as an area of about 0.1 degree.' : ''}`;
      const grp = el('g', { class: `mark ${g.cls}${it._area ? ' area' : ''}${it.id === selected ? ' on' : ''}`, tabindex: 0,
        role: 'button', 'aria-label': label, 'data-id': it.id }, layers.marks);
      el('title', {}, grp, label);
      if (it._area) {
        // Sensitive site in the public view: the 0.1 degree cell around the rounded location, never a point.
        const [ax, ay] = proj.project([it.lon - 0.05, it.lat + 0.05]), [bx, by] = proj.project([it.lon + 0.05, it.lat - 0.05]);
        const w = Math.max(bx - ax, 22 * u), h = Math.max(by - ay, 22 * u);
        el('rect', { x: x - w / 2, y: y - h / 2, width: w, height: h, class: 'cell' }, grp);
        el('path', { d: shapePath(it.grade), transform: `translate(${x} ${y}) scale(${(r * 0.75) / 6})`, class: 'shape' }, grp);
      } else {
        el('circle', { cx: x, cy: y, r: r * 1.5, class: 'hit' }, grp);
        el('path', { d: shapePath(it.grade), transform: `translate(${x} ${y}) scale(${r / 6})`, class: 'shape' }, grp);
      }
      // Short grade label beside the marker, so the grade reads without color or hover. Dropped when crowded.
      if (items.length <= 80) el('text', { x: x + r * 1.5, y: y + r * 0.45, class: 'm-lab', 'font-size': (10.5 * u).toFixed(3) }, grp, g.short);
      if (it.id === selected) el('circle', { cx: x, cy: y, r: r * 2, class: 'sel-ring' }, layers.sel);
    }
  }

  function setIncidents(list, sel) { items = list; selected = sel; drawMarks(); }

  // ---- Interaction ----
  const toVB = (cx, cy) => {
    const rect = svg.getBoundingClientRect();
    // preserveAspectRatio meet: the viewBox may be letterboxed inside the element.
    const s = Math.max(vb.w / rect.width, vb.h / rect.height);
    const ox = (rect.width * s - vb.w) / 2, oy = (rect.height * s - vb.h) / 2;
    return [vb.x + (cx - rect.left) * s - ox, vb.y + (cy - rect.top) * s - oy];
  };
  function zoomAt(f, px, py) {
    const [mx, my] = px == null ? [vb.x + vb.w / 2, vb.y + vb.h / 2] : toVB(px, py);
    const w = vb.w / f, h = vb.h / f;
    vb = clampView({ x: mx - (mx - vb.x) / f, y: my - (my - vb.y) / f, w, h });
    apply();
  }
  function panBy(dxPx, dyPx) {
    const s = Math.max(vb.w / svg.clientWidth, vb.h / svg.clientHeight);
    vb = clampView({ ...vb, x: vb.x - dxPx * s, y: vb.y - dyPx * s }); apply();
  }

  const pts = new Map();
  let drag = null, moved = false, pinch0 = null;
  svg.addEventListener('pointerdown', e => {
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    moved = false;
    drag = { x: e.clientX, y: e.clientY };
    if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch0 = Math.hypot(a[0] - b[0], a[1] - b[1]); }
  });
  svg.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId)) return;
    const prev = pts.get(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size === 2 && pinch0) {
      const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      zoomAt(d / pinch0, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); pinch0 = d; moved = true; return;
    }
    if (!drag) return;
    if (!moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 4) return;
    if (!moved) { moved = true; svg.setPointerCapture?.(e.pointerId); svg.classList.add('dragging'); }
    panBy(e.clientX - prev[0], e.clientY - prev[1]);
  });
  const end = e => { pts.delete(e.pointerId); if (pts.size < 2) pinch0 = null; if (!pts.size) { drag = null; svg.classList.remove('dragging'); } };
  svg.addEventListener('pointerup', end); svg.addEventListener('pointercancel', end);
  svg.addEventListener('wheel', e => {
    if (!(e.ctrlKey || e.metaKey)) return;   // plain scrolling scrolls the page
    e.preventDefault();
    zoomAt(Math.exp(-e.deltaY * 0.01), e.clientX, e.clientY);
  }, { passive: false });
  svg.addEventListener('click', e => {
    if (moved) return;
    const m = e.target.closest('.mark'); if (m) onSelect(m.dataset.id);
  });
  svg.addEventListener('keydown', e => {
    const m = e.target.closest?.('.mark');
    if (m && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onSelect(m.dataset.id); return; }
    const step = 60;
    const k = { ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] }[e.key];
    if (k) { e.preventDefault(); panBy(...k); }
    else if (e.key === '+' || e.key === '=') { e.preventDefault(); zoomAt(1.5); }
    else if (e.key === '-' || e.key === '_') { e.preventDefault(); zoomAt(1 / 1.5); }
    else if (e.key === '0') { e.preventDefault(); reset(); }
  });
  addEventListener('resize', () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { drawLabels(); drawMarks(); }); });

  function reset() { vb = { ...base }; apply(); }
  function focusOn(it) {
    if (!it) return;
    const [x, y] = proj.project([it.lon, it.lat]);
    if (x >= vb.x && x <= vb.x + vb.w && y >= vb.y && y <= vb.y + vb.h) return;   // already in view
    vb = clampView({ ...vb, x: x - vb.w / 2, y: y - vb.h / 2 }); apply();
  }
  function getView() { return { region, vb: [vb.x, vb.y, vb.w, vb.h].map(v => +v.toFixed(1)) }; }
  function lonLatAt(cx, cy) { return proj.unproject(...toVB(cx, cy)); }

  return { setRegion, setIncidents, zoomIn: () => zoomAt(1.6), zoomOut: () => zoomAt(1 / 1.6), reset, focusOn, getView, lonLatAt,
    viewFrom: a => (Array.isArray(a) && a.length === 4 && a.every(Number.isFinite) ? { x: a[0], y: a[1], w: a[2], h: a[3] } : null) };
}
