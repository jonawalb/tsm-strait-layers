// Data model: JSO strait crossings 2021-2026, strait gates, months, benchmark series (JASDF scrambles,
// JCG Senkaku presence, Taiwan MND counts), events and reporting-practice breaks.
import { JSO } from '../data/passages.js';
import { SCRAMBLES, JCG } from '../data/benchmarks.js';
import { EVENTS, BREAKS } from '../data/events.js';
import { ACTIVITY } from '../data/activity.js';
import { TSM } from '../../../shared/data/tsm.js';

export { JSO, EVENTS, BREAKS, ACTIVITY, SCRAMBLES, JCG };
export const CLS = JSO.classes;
const DIRB = { N: 0, NE: 45, E: 90, SE: 135, S: 180, SW: 225, W: 270, NW: 315 };
export const DIR_WORD = { N: 'north', NE: 'northeast', E: 'east', SE: 'southeast', S: 'south', SW: 'southwest', W: 'west', NW: 'northwest' };

/**
 * Strait gates. `at` is a drawing point in the channel; `out` is the bearing toward the far side
 * (Pacific, Sea of Japan or Sea of Okhotsk). Positions are schematic, for drawing arrows only.
 */
export const STRAITS = [
  { key: 'miyako', name: 'Miyako Strait', short: 'Miyako', note: 'between Okinawa and Miyako Island', at: [126.45, 25.5], out: 135, outTo: 'Pacific', inTo: 'East China Sea', color: 'var(--c1)', lab: [22, -18] },
  { key: 'yonaguni_taiwan', name: 'Yonaguni–Taiwan', short: 'Yonaguni–Taiwan', note: 'between Yonaguni Island and Taiwan', at: [122.45, 24.55], out: 180, outTo: 'Pacific', inTo: 'East China Sea', color: 'var(--c2)', lab: [4, -44], anchor: 'middle' },
  { key: 'yonaguni_iriomote', name: 'Yonaguni–Iriomote', short: 'Yonaguni–Iriomote', note: 'between Yonaguni and Iriomote islands', at: [123.4, 24.38], out: 180, outTo: 'Pacific', inTo: 'East China Sea', color: 'var(--c5)', lab: [16, 30] },
  { key: 'amami_yokoate', name: 'Amami–Yokoate', short: 'Amami', note: 'between Amami Oshima and Yokoate Island', at: [129.15, 28.6], out: 45, outTo: 'Pacific', inTo: 'East China Sea', color: 'var(--c3)', lab: [-14, 20], anchor: 'end' },
  { key: 'osumi', name: 'Osumi Strait', short: 'Osumi', note: 'south of Kyushu', at: [130.8, 30.85], out: 90, outTo: 'Pacific', inTo: 'East China Sea', color: 'var(--c4)', lab: [0, 34], anchor: 'middle' },
  { key: 'tsushima', name: 'Tsushima Strait', short: 'Tsushima', note: 'between Kyushu and the Korean Peninsula', at: [129.55, 34.05], out: 45, outTo: 'Sea of Japan', inTo: 'East China Sea', color: 'var(--c6)', lab: [-16, 10], anchor: 'end' },
  { key: 'tsugaru', name: 'Tsugaru Strait', short: 'Tsugaru', note: 'between Honshu and Hokkaido', at: [140.55, 41.45], out: 90, outTo: 'Pacific', inTo: 'Sea of Japan', color: 'var(--c7)', lab: [16, -12] },
  { key: 'soya', name: 'Soya Strait', short: 'Soya', note: 'between Hokkaido and Sakhalin', at: [141.95, 45.65], out: 90, outTo: 'Sea of Okhotsk', inTo: 'Sea of Japan', color: 'var(--c8)', lab: [16, -10] },
  { key: 'izu', name: 'Izu Islands gaps', short: 'Izu gaps', note: 'between Sumisu and Torishima, or Mikurajima and Hachijojima', at: [140.05, 32.0], out: 90, outTo: 'open Pacific', inTo: 'Philippine Sea', color: 'var(--muted)', lab: [-16, 30], anchor: 'end' },
];
export const STRAIT = Object.fromEntries(STRAITS.map(s => [s.key, s]));

/** Is a crossing heading out (toward `outTo`) through its strait? */
export const isOut = r => Math.cos((DIRB[r.dir] - STRAIT[r.strait].out) * Math.PI / 180) > 0;

export const ROLES = [
  { key: 'carrier', label: 'Carriers' }, { key: 'destroyer', label: 'Destroyers' }, { key: 'frigate', label: 'Frigates' },
  { key: 'amphib', label: 'Landing ships' }, { key: 'intel', label: 'Intelligence and survey' }, { key: 'support', label: 'Support ships' },
];

const carrierName = h => JSO.carrierNames[h];
export const shipLabel = ([c, h]) => {
  const k = CLS[c];
  if (c === 'FJ') return 'Fujian (carrier)';
  if (c === 'CV') return h ? `${carrierName(h) || 'carrier'} (${h})` : 'Kuznetsov-class carrier';
  return h ? `${k[0]} ${h}` : `${k[0]} ${k[1]}`;
};
export const shipLong = ([c, h]) => {
  const k = CLS[c];
  if (c === 'FJ') return 'Carrier Fujian';
  if (c === 'CV') return h ? `Kuznetsov-class carrier ${carrierName(h)}, hull ${h}` : 'Kuznetsov-class carrier (no hull number in the release text)';
  return h ? `${k[0]}-class ${k[1]}, hull ${h}` : `${k[0]}-class ${k[1]} (no hull number in the release text)`;
};
/** Ship list text that folds class-only ships into counts ("2 × Jiangkai II frigate"). */
export function shipsText(ships) {
  const out = [], tally = new Map();
  ships.forEach(s => { if (s[1] || s[0] === 'FJ') out.push(shipLabel(s)); else tally.set(s[0], (tally.get(s[0]) || 0) + 1); });
  tally.forEach((n, c) => out.push(`${n > 1 ? n + ' × ' : ''}${shipLabel([c, ''])}`));
  return out.join(', ');
}
export const hullKey = ([c, h]) => (c === 'FJ' ? 'FJ' : h ? `${c}:${h}` : null);

export const ROWS = JSO.rows.map(([date, strait, dir, ships, rel, note, flags, en], i) => ({
  i, date, strait, dir, ships, rel, note, flags: flags || '', en: en || '', ym: date.slice(0, 7),
  roles: new Set(ships.map(s => CLS[s[0]][2])), out: null, known: ships.some(s => s[1]),
}));
ROWS.forEach(r => { r.out = isOut(r); });
export const relUrl = id => `https://www.mod.go.jp/js/pdf/${id.slice(1, 5)}/${id}.pdf`;
export const relDate = id => id.slice(1, 9).replace(/(\d{4})(\d\d)(\d\d)/, '$1-$2-$3');

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MON_L = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const monthName = (ym, long) => `${(long ? MON_L : MON)[+ym.slice(5, 7) - 1]} ${ym.slice(0, 4)}`;
export const nice = d => `${MON[+d.slice(5, 7) - 1]} ${+d.slice(8, 10)}, ${d.slice(0, 4)}`;
export const niceShort = d => `${MON[+d.slice(5, 7) - 1]} ${+d.slice(8, 10)}`;

/** Month keys Jan 2021 .. Dec 2026. */
export const MONTHS = (() => {
  const out = [];
  for (let y = 2021; y <= 2026; y++) for (let m = 1; m <= 12; m++) out.push(`${y}-${String(m).padStart(2, '0')}`);
  return out;
})();
export const mi = ym => MONTHS.indexOf(ym);
export const LAST_DAY = JSO.last; // JSO releases read through this date

/** Range presets. */
export const PRESETS = [
  { key: 'all', label: '2021–26', a: '2021-01', b: '2026-12' },
  { key: 'recent', label: '2025–26', a: '2025-01', b: '2026-12' },
  { key: 'takaichi', label: 'Takaichi window', a: '2025-09', b: '2026-02' },
];

export const inWin = (r, w) => r.ym >= MONTHS[w.a] && r.ym <= MONTHS[w.b];
export const winLabel = w => (w.a === w.b ? monthName(MONTHS[w.a], true) : `${monthName(MONTHS[w.a])} to ${monthName(MONTHS[w.b])}`);

/** MND daily counts by month: aircraft and PLAN ship sums and reporting days, plus JCRP days. */
const MND = (() => {
  const by = {};
  TSM.daily.forEach(r => {
    const o = (by[r[0].slice(0, 7)] ??= { a: 0, an: 0, s: 0, sn: 0, jcrp: [] });
    if (r[1] != null) { o.a += r[1]; o.an++; }
    if (r[3] != null) { o.s += r[3]; o.sn++; }
    if (r[5].includes('J')) o.jcrp.push(r[0]);
  });
  return by;
})();
export const MND_AS_OF = TSM.asOf;

const daysIn = ym => new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5, 7), 0)).getUTCDate();

/** JSO ship-passages per month under the current strait and ship-type filters. */
export function jsoMonthly(S) {
  return MONTHS.map(ym => {
    const by = {};
    let total = 0;
    ROWS.forEach(r => {
      if (r.ym !== ym || !visible(r, S)) return;
      const n = r.ships.filter(s => S.roles.has(CLS[s[0]][2])).length;
      by[r.strait] = (by[r.strait] || 0) + n; total += n;
    });
    return { ym, by, v: total, partial: ym === LAST_DAY.slice(0, 7) ? `releases through ${niceShort(LAST_DAY)}` : '' };
  });
}

/** Monthly series on the shared month axis. get(ym) returns {v, partial, extra} or null (no data). */
export const SERIES = [
  { key: 'jso', title: 'Japan JSO: PLA Navy ship-passages through Japan\'s straits', short: 'JSO ship-passages', unit: 'ship-passages a month', color: 'var(--c1)' },
  { key: 'scr', title: 'JASDF scrambles against Chinese aircraft', short: 'JASDF scrambles vs China', unit: 'scrambles a month', color: 'var(--c3)',
    get: ym => { const m = SCRAMBLES.months[ym]; return m ? { v: m[1], partial: '', extra: `All scrambles ${m[0]}; against Russia ${m[2]}` } : null; } },
  { key: 'jcg', title: 'Japan Coast Guard: China Coast Guard ships in the Senkaku contiguous zone', short: 'CCG ship-days near Senkakus', unit: 'ship-days a month', color: 'var(--ccg)',
    get: ym => { const m = JCG[ym]; return m ? { v: m[1], partial: m[4] ? `through ${niceShort(m[4])}` : '', extra: `Present on ${m[0]} days; inside the territorial sea on ${m[2]} day${m[2] === 1 ? '' : 's'}` } : null; } },
  { key: 'air', title: 'Taiwan MND: PLA aircraft around Taiwan', short: 'PLA aircraft near Taiwan', unit: 'aircraft a day, monthly mean', color: 'var(--prc)',
    get: ym => { const m = MND[ym]; return m && m.an ? { v: m.a / m.an, partial: m.an < daysIn(ym) * .8 ? `${m.an} reporting days` : '', extra: `${m.a} aircraft over ${m.an} reporting days` } : null; } },
  { key: 'pln', title: 'Taiwan MND: PLA Navy ships around Taiwan', short: 'PLA Navy ships near Taiwan', unit: 'ships a day, monthly mean', color: 'var(--c6)',
    get: ym => { const m = MND[ym]; return m && m.sn ? { v: m.s / m.sn, partial: m.sn < daysIn(ym) * .8 ? `${m.sn} reporting days` : '', extra: `${m.sn} reporting days` } : null; } },
];
export const SERIES_BY = Object.fromEntries(SERIES.map(s => [s.key, s]));

/** All series values for the current filters: {key: [{ym, v, partial, extra, by?} | null]}. */
export function seriesValues(S) {
  const out = { jso: jsoMonthly(S) };
  SERIES.forEach(s => { if (s.get) out[s.key] = MONTHS.map(ym => { const x = s.get(ym); return x ? { ym, ...x } : null; }); });
  return out;
}
export const fmtV = (v, key) => (v == null ? 'no data' : key === 'air' || key === 'pln' ? v.toFixed(1) : String(Math.round(v)));

/** Every appearance of each identified hull, in date order (class-only ships are not tracked). */
export const HULLS = (() => {
  const m = new Map();
  ROWS.forEach(r => r.ships.forEach(s => {
    const k = hullKey(s);
    if (!k) return;
    if (!m.has(k)) m.set(k, { key: k, ship: s, rows: [] });
    m.get(k).rows.push(r.i);
  }));
  return m;
})();

/** Filter predicate shared by map, chart, panel and table. */
export function visible(r, S) {
  if (!S.straits.has(r.strait)) return false;
  if (![...r.roles].some(x => S.roles.has(x))) return false;
  return true;
}
