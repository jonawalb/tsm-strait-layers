// PRC Countersanctions Ledger: labels, formatting, per-target rollup and filters.
import { ACTIONS, EVENTS, EXCLUDED, RETRIEVED } from '../data/ledger.js';

export { ACTIONS, EVENTS, EXCLUDED, RETRIEVED };

export const BODY = {
  'MFA': { short: 'MFA', label: 'Foreign Ministry (MFA)', color: 'var(--prc)' },
  'MOFCOM-UEL': { short: 'UEL', label: 'Commerce: Unreliable Entity List', color: 'var(--c2)' },
  'MOFCOM-ECL': { short: 'Export ctrl', label: 'Commerce: export-control list', color: 'var(--c6)' },
  'TAO': { short: 'TAO', label: 'Taiwan Affairs Office', color: 'var(--c5)' },
};
export const BODY_KEYS = Object.keys(BODY);

export const CAT = {
  arms: 'Defense firms and executives',
  political: 'Foreign officials, legislators, institutions',
  taiwan: 'Taiwan defense entities',
  tao: 'Taiwan "diehards" (TAO)',
};
export const CAT_KEYS = Object.keys(CAT);

export const LINK = {
  named: { label: 'Trigger named', long: 'The official text, or the question it answers, names the triggering event.' },
  recent: { label: 'Inferred: "recently announced"', long: 'The text cites a sale or aid "recently announced" without a date. TSM links the latest U.S. announcement of that kind before the action. This is an inference.' },
  general: { label: 'Trigger not stated', long: 'Taiwan arms sales or Taiwan ties are cited as the ground, but no specific event is named.' },
  none: { label: 'No Taiwan ground stated', long: 'The official notice and Q&A give national security only. Shown because the targets overlap Taiwan-related listings; excluded from the lag statistic.' },
};
export const LINK_KEYS = Object.keys(LINK);

export const MEASURE = {
  unspec: 'Sanctions announced, measures not specified',
  entry: 'Entry or visa ban',
  family: 'Extends to family members',
  permit: 'Work and residence permits cancelled',
  contact: 'Official contact suspended',
  coop: 'Cooperation with PRC bodies banned or limited',
  freeze: 'Assets in China frozen',
  txn: 'Transactions with PRC parties banned',
  trade: 'China-related import and export banned',
  invest: 'New investment in China banned',
  dualuse: 'Dual-use exports from China banned',
  fine: 'Fine: twice the value of Taiwan arms contracts',
};

export const SEV = {
  1: 'Announced, measures not specified',
  2: 'Entry, contact or cooperation bans',
  3: 'Asset freeze or transaction ban',
  4: 'Trade, investment or dual-use export ban',
  5: 'Unreliable Entity List with a fine',
};

export const SEV_SHORT = { 1: 'Announced only', 2: 'Entry or contact bans', 3: 'Asset freeze, transaction ban', 4: 'Trade or export ban', 5: 'UEL listing with fine' };

export const KIND = { fms: 'Arms sale notified to Congress', pda: 'Presidential drawdown', law: 'U.S. law', visit: 'Political visit or transit' };
export const TKIND = { firm: 'Company', exec: 'Executive', org: 'Organization', official: 'Government official', legislator: 'Legislator', person: 'Individual' };

const MONTHS = ['Jan.', 'Feb.', 'March', 'April', 'May', 'June', 'July', 'Aug.', 'Sept.', 'Oct.', 'Nov.', 'Dec.'];
export function fmtD(s) {
  const [y, m, d] = s.split('-').map(Number);
  return `${MONTHS[m - 1]} ${d}, ${y}`;
}
export const fmtM = m => m == null ? 'n/a' : m >= 1000 ? `$${(m / 1000).toFixed(2)}B` : `$${m >= 100 ? Math.round(m) : m}M`;
export const dateT = s => Date.parse(s + 'T00:00:00Z');
export const host = u => new URL(u).hostname.replace(/^www\./, '');

export const evById = Object.fromEntries(EVENTS.map(e => [e.id, e]));
export const actById = Object.fromEntries(ACTIONS.map(a => [a.id, a]));

// Canonical key for a target, so "Lockheed Martin" and "Lockheed Martin Corporation" count once.
export const tkey = name => name.toLowerCase()
  .replace(/[.,]/g, '').replace(/\b(inc|corporation|corp|co|lp|llc|ltd|as|ag)\b/g, '').replace(/\boperations\b/g, 'operation').replace(/[^a-z0-9]+/g, ' ').trim();

/** One row per distinct named target across a list of actions. */
export function rollup(actions) {
  const map = new Map();
  for (const a of actions) for (const t of a.targets) {
    const k = tkey(t.en);
    let r = map.get(k);
    if (!r) map.set(k, r = { key: k, name: t.en, zh: t.zh, kind: t.kind, group: t.group || t.en, role: t.role || '', acts: [], bodies: new Set(), measures: new Set(), sev: 0 });
    if (t.en.length > r.name.length && t.kind !== 'exec') r.name = t.en;
    r.acts.push(a);
    r.bodies.add(a.body);
    a.measures.forEach(m => r.measures.add(m));
    r.sev = Math.max(r.sev, a.sev);
  }
  return [...map.values()].map(r => ({ ...r, n: r.acts.length, first: r.acts[0].date, last: r.acts[r.acts.length - 1].date }))
    .sort((x, y) => y.n - x.n || y.sev - x.sev || x.name.localeCompare(y.name));
}
export const ALL_TARGETS = rollup(ACTIONS);
export const targetByKey = Object.fromEntries(ALL_TARGETS.map(t => [t.key, t]));

export function median(xs) {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b), m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/** Actions passing the panel filters. */
export function visible(S) {
  const q = S.q.trim().toLowerCase();
  return ACTIONS.filter(a =>
    (S.cat === 'all' || a.cat === S.cat) &&
    (S.body === 'all' || a.body === S.body) &&
    (S.link === 'all' || (S.link === 'linked' ? ['named', 'recent'].includes(a.link) : a.link === S.link)) &&
    (!q || [a.instrument, a.en, a.unnamed || '', a.quote, ...a.targets.flatMap(t => [t.en, t.zh, t.group || '', t.role || ''])].join(' ').toLowerCase().includes(q)));
}
