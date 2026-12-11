// Derived data for the Taiwan security assistance ledger: funnel sums, filters and formatting.
import { ROWS, FYS, PROGRAMS, STAGES, AS_OF } from '../data/ledger.js';

export { ROWS, FYS, PROGRAMS, STAGES, AS_OF };
export const STAGE_KEYS = ['auth', 'app', 'ann', 'del'];
export const PROG_KEYS = Object.keys(PROGRAMS);
export const byId = Object.fromEntries(ROWS.map(r => [r.id, r]));

/** U.S. fiscal year of a date string (FY runs Oct. 1 to Sept. 30). Partial dates ('2023', '2023-08') use what is known. */
export function fyOf(d) {
  const [y, m] = d.split('-').map(Number);
  if (!m) return y;
  return m >= 10 ? y + 1 : y;
}
ROWS.forEach(r => { r.fy = r.f.length ? r.f[0].fy : fyOf(r.date); });

const MONTHS = ['Jan.', 'Feb.', 'March', 'April', 'May', 'June', 'July', 'Aug.', 'Sept.', 'Oct.', 'Nov.', 'Dec.'];
export function fmtD(d) {
  const [y, m, day] = d.split('-').map(Number);
  if (!m) return String(y);
  if (!day) return `${MONTHS[m - 1]} ${y}`;
  return `${MONTHS[m - 1]} ${day}, ${y}`;
}
/** US$ millions to a short label: $345M, $1.9B, $571.3M. */
export function fmtM(m) {
  if (m == null) return 'n/a';
  if (m === 0) return '$0';
  if (Math.abs(m) >= 1000) return `$${(m / 1000).toFixed(m % 1000 === 0 ? 0 : (m % 100 === 0 ? 1 : 2))}B`;
  return `$${Number.isInteger(m) ? m : m.toFixed(1)}M`;
}
/** Sort key for partial dates: '2023' -> mid-year, '2023-08' -> mid-month. */
export function dateT(d) {
  const [y, m, day] = d.split('-').map(Number);
  return Date.UTC(y, m ? m - 1 : 6, day || (m ? 15 : 1));
}

/** Funnel values: { [fy|'all']: { [stage]: { total, by: {prog: m}, rows: Set } } }.
 *  repl: count stock-replacement money as appropriated. Delivered is null (not reported) when no row reports it. */
export function funnel({ repl = false } = {}) {
  const out = {};
  const keys = [...FYS, 'all'];
  keys.forEach(k => { out[k] = Object.fromEntries(STAGE_KEYS.map(s => [s, { total: 0, by: {}, rows: new Set(), reported: false }])); });
  ROWS.forEach(r => r.f.forEach(e => {
    if (e.s === 'app' && r.prog === 'repl' && !repl) return;
    [e.fy, 'all'].forEach(k => {
      const c = out[k][e.s];
      c.total += e.m; c.by[r.prog] = (c.by[r.prog] || 0) + e.m; c.rows.add(r.id); c.reported = true;
    });
  }));
  return out;
}

export function visible(S) {
  const q = (S.q || '').trim().toLowerCase();
  return ROWS.filter(r => (S.stage === 'all' || r.stage === S.stage)
    && (S.prog === 'all' || r.prog === S.prog)
    && (S.fy === 'all' || r.fy === S.fy || r.f.some(e => e.fy === S.fy))
    && (!q || [r.title, r.cite, r.text, r.status].join(' ').toLowerCase().includes(q)))
    .sort((a, b) => dateT(a.date) - dateT(b.date) || a.id.localeCompare(b.id));
}

export const STAGE_ROW_LABEL = { auth: 'Authorization', app: 'Appropriation', ann: 'Executive action', del: 'Delivery report', ctx: 'Context' };
export const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return 'source'; } };
