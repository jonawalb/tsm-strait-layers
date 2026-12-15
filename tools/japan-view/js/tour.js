// Guided walkthrough. Each step sets a range, month, filters or ship, and explains it. Counts come from the data.
import { ROWS, MONTHS, HULLS, ROLES, STRAITS, BREAKS, nice, monthName, mi, seriesValues, fmtV } from './model.js';

const ALL = { a: '2021-01', b: '2026-12' };

function meanOf(arr, a, b) {
  const xs = arr.slice(mi(a), mi(b) + 1).filter(d => d && !d.partial).map(d => d.v);
  return xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : null;
}

export function steps() {
  const n = ROWS.length, ships = ROWS.reduce((s, r) => s + r.ships.length, 0);
  const by = k => ROWS.filter(r => r.strait === k).length;
  const rels = new Set(ROWS.map(r => r.rel)).size;
  const anon = ROWS.reduce((s, r) => s + r.ships.filter(x => !x[1]).length, 0);
  const miy = by('miyako');
  const yr = y => ROWS.filter(r => r.date.startsWith(y)).reduce((s, r) => s + r.ships.length, 0);
  const full = { straits: new Set(STRAITS.map(s => s.key)), roles: new Set(ROLES.map(r => r.key)) };
  const v = seriesValues(full);
  const f = (k, a, b) => fmtV(meanOf(v[k], a, b), k);
  const dec = ROWS.filter(r => r.ym === '2025-12');
  const jul26 = HULLS.get('RH:103').rows.map(i => ROWS[i]).filter(r => r.date >= '2026-07' && r.date <= '2026-08-31');
  const empty = MONTHS.filter(ym => ym >= '2021-01' && ym <= '2026-11' && !ROWS.some(r => r.ym === ym)).map(ym => monthName(ym));
  return [
    { title: 'What Japan reports', ...ALL,
      body: `Japan's Joint Staff Office (JSO) published ${rels} releases from 2021 to December 15, 2026 that record PLA Navy ships crossing a strait or channel through Japan's islands. They add up to ${n} crossings and ${ships} ship-passages. The top chart counts ship-passages per month; the panels below it put Japan's own scramble and coast guard figures, and Taiwan's daily counts, on the same months.` },
    { title: 'Reporting changed along the way', ...ALL,
      body: `The dashed lines marked R1 to R${BREAKS.length} are changes in how JSO reports, not in what the PLA did. JSO published no release on Chinese navy ships before March 19, 2021, so January and February 2021 read zero. It issued 34 such releases in 2021 and 74 to 86 a year from 2022 to 2025. Hull numbers start in June 2022, so ${anon} ship-passages, almost all earlier, carry a class but no hull. Ship-passages: ${yr('2021')} in 2021, ${yr('2022')} in 2022, ${yr('2023')} in 2023.` },
    { title: 'The Miyako Strait carries most of the traffic', ...ALL, pick: ROWS.filter(r => r.strait === 'miyako').at(-1).i,
      body: `${miy} of the ${n} crossings, ${Math.round(miy / n * 100)} percent, went through the Miyako Strait between Okinawa and Miyako Island. Tsushima (${by('tsushima')}) and Osumi (${by('osumi')}) come next. Arrows on the map point the way ships went; click one to open its latest crossing.` },
    { title: 'Before and after Takaichi\'s remarks', a: '2025-09', b: '2026-02', brk: '2025-11', len: 3,
      body: `Prime Minister Takaichi spoke about a Taiwan contingency in the Diet on November 7, 2025 (marker on the chart). The "What changed" panel compares the three months from November with the three before. JSO ship-passages: ${f('jso', '2025-08', '2025-10')} a month before, ${f('jso', '2025-11', '2026-01')} after. Scrambles against Chinese aircraft: ${f('scr', '2025-08', '2025-10')} and ${f('scr', '2025-11', '2026-01')}. China Coast Guard ship-days near the Senkakus: ${f('jcg', '2025-08', '2025-10')} and ${f('jcg', '2025-11', '2026-01')}. Change the split month or window to test how much the answer depends on the choice.` },
    { title: 'December 2025: a carrier and a radar incident', a: '2025-09', b: '2026-02', m: '2025-12', ep: true, pick: dec.find(r => r.ships.some(s => s[0] === 'CV'))?.i,
      body: `Japan reported ${dec.length} crossings in December 2025, including the carrier Liaoning going out through the Miyako Strait on December 6 and back on the 12th. On December 6, J-15s from Liaoning illuminated JASDF F-15s with radar, and on December 9 Chinese and Russian bombers flew together to off Shikoku. Diamonds on the map mark the carrier positions JSO gave.` },
    { title: 'Summer 2026: sailing with Russia', a: '2026-07', b: '2026-08', hull: 'RH:103', ep: true,
      body: `Renhai destroyer 103, Luyang III destroyer 124 and replenishment ship 903 sailed with a Russian frigate from the Miyako Strait on ${nice(jul26[0].date)}, up Japan's Pacific coast and west through the Soya Strait. The three Chinese ships then left through the Tsushima Strait on ${nice(jul26.at(-1).date)}. Numbered circles trace destroyer 103's crossings.` },
    { title: 'What is missing', ...ALL,
      body: `Japan publishes what its forces detect and chooses to announce. Months with no crossing released: ${empty.join(', ')}. Submarines, ships Japan did not announce and anything before 2021 are not here. JSO publishes no counts of drone or bomber flights, and its press index is incomplete: at least one 2022 release is missing from it. Treat every count as a floor.` },
  ];
}

export function createTour(root, apply) {
  let i = -1, STEPS = [];
  const card = document.createElement('div');
  card.className = 'tour';
  card.hidden = true;
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-label', 'Guided walkthrough');
  root.appendChild(card);
  const esc = s => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  const show = () => {
    const s = STEPS[i];
    apply(s);
    card.innerHTML = `<div class="tour-h"><span>Walkthrough ${i + 1} / ${STEPS.length}</span><button type="button" class="x" aria-label="Close walkthrough">×</button></div>
      <h3>${esc(s.title)}</h3><p>${esc(s.body)}</p>
      <div class="tour-nav"><button type="button" class="btn" ${i === 0 ? 'disabled' : ''} data-d="-1">Back</button>
      <button type="button" class="btn solid" data-d="1">${i === STEPS.length - 1 ? 'Finish' : 'Next'}</button></div>`;
    card.querySelector('.x').onclick = stop;
    card.querySelectorAll('[data-d]').forEach(b => b.onclick = () => {
      const n = i + Number(b.dataset.d);
      if (n >= STEPS.length) stop(); else { i = n; show(); }
    });
    card.querySelector('.solid').focus();
  };
  const start = () => { STEPS = steps(); i = 0; card.hidden = false; show(); };
  const stop = () => { card.hidden = true; i = -1; };
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !card.hidden) stop(); });
  return { start, stop };
}
