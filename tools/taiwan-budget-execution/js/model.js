// Taiwan Defense Budget Tracker: data access, derived series and formatting.
// All amounts in the data files are NT$ 億 (100 million). 10 億 = NT$1 billion.
import { YEARS } from '../data/years.js';
import { LINES } from '../data/lines.js';
import { ACTIONS } from '../data/actions.js';
import { EXEC, FINDINGS } from '../data/execution.js';
import { SOURCES } from '../data/sources.js';
import { AS_OF, FX } from '../data/meta.js';

export { YEARS, LINES, ACTIONS, EXEC, FINDINGS, SOURCES, AS_OF, FX };
export const SRC = Object.fromEntries(SOURCES.map(s => [s.id, s]));
export const byId = Object.fromEntries(LINES.map(l => [l.id, l]));

export const KINDS = [
  { id: 'annual', label: 'Annual MND budget' },
  { id: 'special_act', label: 'Special acts' },
  { id: 'special_budget', label: 'Special budgets' },
  { id: 'supplementary', label: 'Supplementary' },
  { id: 'program', label: 'Programs' },
];
export const STATUSES = [
  { id: 'proposed', label: 'Proposed' }, { id: 'pending', label: 'Pending in LY' },
  { id: 'enacted', label: 'Enacted' }, { id: 'cut', label: 'Cut' }, { id: 'frozen', label: 'Frozen' },
  { id: 'executing', label: 'Executing' }, { id: 'closed', label: 'Closed' }, { id: 'rejected', label: 'Not passed' },
];
export const ATYPES = [
  { id: 'proposal', label: 'Proposal' }, { id: 'cut', label: 'Cut' }, { id: 'freeze', label: 'Freeze' },
  { id: 'unfreeze', label: 'Unfreeze' }, { id: 'third_reading', label: 'Third reading' },
  { id: 'promulgated', label: 'Promulgated' }, { id: 'other', label: 'Other' },
];
export const STATUS_LABEL = Object.fromEntries(STATUSES.map(s => [s.id, s.label]));
export const KIND_LABEL = Object.fromEntries(KINDS.map(k => [k.id, k.label]));
export const ATYPE_LABEL = Object.fromEntries(ATYPES.map(k => [k.id, k.label]));

const fxBy = Object.fromEntries(FX.map(f => [f.year, f]));
/** NT$ per US$ for a fiscal year: that year's central-bank annual average, else the latest published rate. */
export function fxFor(fy) {
  if (fxBy[fy]) return fxBy[fy];
  const last = FX[FX.length - 1];
  return last;
}

/** Format an amount in 億 as NT$ bn (or US$ bn at the fiscal year's rate). null → "not found". */
export function money(v, { cur = 'ntd', fy = null, short = false } = {}) {
  if (v == null) return 'not found';
  const bn = v / 10;
  if (cur === 'usd') {
    const r = fxFor(fy);
    const u = bn / r.rate;
    return `US$${u >= 10 ? u.toFixed(1) : u.toFixed(2)}${short ? 'B' : 'bn'}`;
  }
  const d = bn >= 10 ? 1 : 2;
  return `NT$${bn.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d })}${short ? 'B' : 'bn'}`;
}
export const pct = v => (v == null ? 'not found' : `${(+v).toFixed(1)}%`);
/** Percent exactly as the source printed it (e.g. GDP shares like 3.32%). */
export const pctRaw = v => (v == null ? 'not found' : `${v}%`);

const MON = ['Jan.', 'Feb.', 'March', 'April', 'May', 'June', 'July', 'Aug.', 'Sept.', 'Oct.', 'Nov.', 'Dec.'];
export function fmtD(s) {
  if (!s) return '';
  const [y, m, d] = s.split('-').map(Number);
  if (!m) return String(y);
  if (!d) return `${MON[m - 1]} ${y}`;
  return `${MON[m - 1]} ${d}, ${y}`;
}

const val = f => (f && f.v != null ? f.v : null);
export { val };

/** Per fiscal year: proposed and enacted stacks (regular / special / supplementary) and what is missing. */
export function yearStacks() {
  return YEARS.map(y => {
    const P = { reg: val(y.ey.mnd), spec: 0, supp: 0, missing: [] };
    const E = { reg: val(y.ly.mnd), spec: 0, supp: 0, missing: [], pending: [] };
    if (P.reg == null) P.missing.push('annual MND budget (proposal)');
    if (E.reg == null) (y.ly.pending ? E.pending : E.missing).push('annual MND budget');
    const lines = [];
    for (const l of LINES) {
      if (!l.inBars) continue;
      const t = (l.tranches || []).find(t => t.fy === y.fy);
      if (!t) continue;
      const k = l.kind === 'supplementary' ? 'supp' : 'spec';
      lines.push({ line: l, t, k });
      if (t.sched) P.sched = E.sched = true;
      if (t.p != null) P[k] += t.p; else P.missing.push(`${l.short || l.name} (proposal)`);
      if (t.e != null) E[k] += t.e;
      else if (t.pending) E.pending.push(l.short || l.name);
      else E.missing.push(l.short || l.name);
    }
    const tot = s => (s.reg || 0) + s.spec + s.supp;
    return { fy: y.fy, y, P, E, lines, pTot: tot(P), eTot: tot(E) };
  });
}

/** Execution shown in the ledger: built per line (latest year paid-out rate). */
export const execFor = line => line.exec || null;

export const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return 'source'; } };
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** Small superscript-style source link(s) for a figure or a list of source ids. */
export function srcLinks(ids) {
  const list = [...new Set((Array.isArray(ids) ? ids : [ids]).filter(Boolean))];
  return list.map(id => {
    const s = SRC[id];
    if (!s) return '';
    const n = SOURCES.indexOf(s) + 1;
    return `<a class="sref${s.kind === 'secondary' ? ' sec2' : ''}" href="${esc(s.url)}" target="_blank" rel="noopener" title="${esc(s.title)} (${esc(host(s.url))}, retrieved ${esc(s.retrieved)})">[${n}]</a>`;
  }).join('');
}
