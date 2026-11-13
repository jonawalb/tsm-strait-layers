// Cumulative-incidents strip under the map, plus the time slider and play button that drive S.t.
import { el } from '../../../shared/js/mapkit.js';

const DAY = 864e5;
const toDay = iso => Math.round(Date.parse(iso + 'T00:00:00Z') / DAY);
const toIso = d => new Date(d * DAY).toISOString().slice(0, 10);
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const fmtLong = iso => new Date(iso + 'T00:00:00Z').toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' });

/**
 * svg: the strip; slider/out/play/allBtn: controls. onTime(iso|'') is called as the reader scrubs or plays.
 * update(list, t) redraws for the list filtered by everything except the time slider.
 */
export function createTimeline({ svg, slider, out, play, allBtn, onTime }) {
  let d0 = 0, d1 = 0, timer = 0, pts = [];
  let W = 1000; const H = 64, PADX = 8, TOP = 8, BOT = 18;

  const sx = d => PADX + (d1 > d0 ? (d - d0) / (d1 - d0) : 1) * (W - 2 * PADX);

  function setRange(allDates) {
    const days = allDates.map(toDay).filter(Number.isFinite);
    if (!days.length) { d0 = d1 = 0; slider.disabled = play.disabled = allBtn.disabled = true; return; }
    d0 = Math.min(...days) - 3; d1 = Math.max(...days) + 3;
    slider.min = d0; slider.max = d1; slider.step = 1;
    slider.disabled = play.disabled = allBtn.disabled = false;
  }

  function setT(t) {
    const v = t ? toDay(t) : d1;
    slider.value = v;
    const label = t ? fmtLong(t) : 'All dates';
    out.textContent = label;
    slider.setAttribute('aria-valuetext', label);
  }

  let last = null;
  function update(list, t) {
    last = [list, t];
    W = Math.max(280, Math.round(svg.clientWidth || 1000));
    setT(t);
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.replaceChildren();
    if (d1 <= d0) {
      el('text', { x: W / 2, y: H / 2 + 4, 'text-anchor': 'middle', class: 'tl-empty' }, svg, 'No incidents to plot yet');
      return;
    }
    const days = list.map(r => toDay(r.claimed_date)).filter(Number.isFinite).sort((a, b) => a - b);
    const n = days.length, ymax = Math.max(1, n);
    const sy = c => TOP + (1 - c / ymax) * (H - TOP - BOT);
    // Step line of the running total.
    pts = [[d0, 0]];
    days.forEach((d, i) => pts.push([d, i], [d, i + 1]));
    pts.push([d1, n]);
    const line = pts.map(([d, c], i) => `${i ? 'L' : 'M'}${sx(d).toFixed(1)} ${sy(c).toFixed(1)}`).join('');
    const tv = t ? toDay(t) : d1;
    el('path', { d: `${line}L${sx(d1)} ${sy(0)}L${sx(d0)} ${sy(0)}Z`, class: 'tl-area' }, svg);
    el('path', { d: line, class: 'tl-line' }, svg);
    if (t) el('rect', { x: sx(tv), y: TOP, width: Math.max(0, sx(d1) - sx(tv)), height: H - TOP - BOT, class: 'tl-future' }, svg);
    for (const d of days) el('line', { x1: sx(d), x2: sx(d), y1: H - BOT, y2: H - BOT + 5, class: 'tl-tick' }, svg);
    el('line', { x1: sx(tv), x2: sx(tv), y1: TOP - 4, y2: H - BOT, class: 'tl-now' }, svg);
    el('line', { x1: PADX, x2: W - PADX, y1: H - BOT, y2: H - BOT, class: 'tl-base' }, svg);
    el('text', { x: PADX, y: H - 3, class: 'tl-lab' }, svg, toIso(d0 + 3));
    el('text', { x: W - PADX, y: H - 3, class: 'tl-lab', 'text-anchor': 'end' }, svg, toIso(d1 - 3));
    const shown = days.filter(d => d <= tv).length;
    el('text', { x: PADX, y: TOP + 6, class: 'tl-lab' }, svg, `${shown} of ${n} incident${n === 1 ? '' : 's'} by this date`);
    svg.setAttribute('aria-label', `Cumulative incidents: ${shown} of ${n} reported by ${t ? fmtLong(t) : 'the latest date'}.`);
  }

  function stop() {
    clearInterval(timer); timer = 0;
    play.setAttribute('aria-pressed', 'false'); play.textContent = 'Play';
  }
  function start() {
    if (d1 <= d0) return;
    let d = +slider.value >= d1 ? d0 : +slider.value;
    play.setAttribute('aria-pressed', 'true'); play.textContent = 'Pause';
    // Reduced motion: fewer, larger steps, so the map changes in a handful of jumps instead of a sweep.
    const frames = reduced() ? 12 : 120;
    const step = Math.max(1, Math.round((d1 - d0) / frames));
    timer = setInterval(() => {
      d = Math.min(d1, d + step);
      if (d >= d1) { stop(); onTime(''); return; }
      onTime(toIso(d));
    }, reduced() ? 700 : 60);
  }

  addEventListener('resize', () => { if (last) update(...last); });
  play.addEventListener('click', () => (timer ? stop() : start()));
  slider.addEventListener('input', () => { stop(); const v = +slider.value; onTime(v >= d1 ? '' : toIso(v)); });
  allBtn.addEventListener('click', () => { stop(); onTime(''); });
  svg.addEventListener('click', e => {
    if (d1 <= d0) return;
    const r = svg.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width * W;
    const d = Math.round(d0 + (x - PADX) / (W - 2 * PADX) * (d1 - d0));
    stop(); onTime(d >= d1 ? '' : toIso(Math.max(d0, d)));
  });

  return { setRange, update, stop };
}
