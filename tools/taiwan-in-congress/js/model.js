// Taiwan in Congress: data access, filters and derived numbers.
import { BILLS, MEMBERS, META } from '../data/bills.js';
import { LAWS } from '../data/laws.js';

export { BILLS, MEMBERS, META, LAWS };
export const CONGRESSES = [116, 117, 118, 119];
export const YEARS = { 116: '2019–20', 117: '2021–22', 118: '2023–24', 119: '2025–26' };
export const STAGES = ['Introduced', 'Committee action', 'Passed a chamber', 'Passed both', 'Law or agreed to'];
export const TAGS = META.tags.map(t => ({ k: t.k, label: t.label }));
export const TAG_LABEL = Object.fromEntries(META.tags.map(t => [t.k, t.label]));
export const byId = Object.fromEntries(BILLS.map(b => [b.id, b]));
export const PARTY = { D: 'Democrat', R: 'Republican', I: 'Independent' };

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export { esc };

const MON = ['Jan.', 'Feb.', 'March', 'April', 'May', 'June', 'July', 'Aug.', 'Sept.', 'Oct.', 'Nov.', 'Dec.'];
export function fmtD(d) {
  if (!d) return '';
  const [y, m, dd] = d.split('-').map(Number);
  return dd ? `${MON[m - 1]} ${dd}, ${y}` : `${MON[m - 1]} ${y}`;
}

/** Active cosponsors (withdrawn ones excluded). */
export const activeCos = b => b.cos.filter(c => !c[4]);
/** Bipartisan = the sponsor and active cosponsors together include at least one Democrat and one Republican.
 *  Independents count for neither side. */
export function bipartisan(b) {
  if (!b.sp) return false;
  const ps = new Set([b.sp[1], ...activeCos(b).map(c => c[1])]);
  return ps.has('D') && ps.has('R');
}
export const memberName = id => MEMBERS[id]?.n || id;

const hay = new Map(BILLS.map(b => [b.id, [b.label, b.label.replace(/\s|\./g, ''), b.title, b.official, ...b.portion, b.summary,
  b.sp ? memberName(b.sp[0]) : '', b.fam].join(' ').toLowerCase()]));

export const DEFAULTS = () => ({ c: new Set(), ch: '', k: '', st: -1, p: '', tag: '', fold: false, pkg: false, tagd: false, q: '', sort: 'new', mem: '', sel: '' });

export function inScope(b, S) {
  return b.tier === 'focus' || (b.tier === 'package' && S.pkg) || (b.tier === 'tagged' && S.tagd);
}

/** Bills passing every filter. */
export function visible(S) {
  const q = S.q.trim().toLowerCase();
  const terms = q ? q.split(/\s+/) : [];
  const L = BILLS.filter(b => inScope(b, S)
    && (!S.c.size || S.c.has(b.c))
    && (!S.ch || b.ch === S.ch)
    && (!S.k || (S.k === 'bill') === (b.kind === 'bill'))
    && (S.st < 0 || (b.stage >= S.st && !(S.st === 3 && b.kind === 'simple')))
    && (!S.p || (b.sp && b.sp[1] === S.p))
    && (!S.tag || b.tags.includes(S.tag))
    && (!S.fold || b.fold.length)
    && (!S.mem || (b.sp && b.sp[0] === S.mem) || b.cos.some(c => c[0] === S.mem && !c[4]))
    && terms.every(t => hay.get(b.id).includes(t)));
  const by = {
    new: (a, b) => b.intro.localeCompare(a.intro) || b.n - a.n,
    old: (a, b) => a.intro.localeCompare(b.intro) || a.n - b.n,
    stage: (a, b) => b.stage - a.stage || (b.fold.length > 0) - (a.fold.length > 0) || b.intro.localeCompare(a.intro),
    cos: (a, b) => activeCos(b).length - activeCos(a).length || b.intro.localeCompare(a.intro),
  }[S.sort] || ((a, b) => 0);
  return L.sort(by);
}

/** Headline numbers for the Taiwan-bill tier. */
export function summary() {
  const F = BILLS.filter(b => b.tier === 'focus');
  const passed = F.filter(b => b.stage >= 2);
  const law = F.filter(b => b.kind === 'bill' && b.stage === 4);
  const folded = F.filter(b => b.fold.length && b.stage < 4);
  const res = F.filter(b => b.kind !== 'bill');
  const about = LAWS.reduce((n, l) => n + l.prov.filter(p => p.about).length, 0);
  const lawsWith = LAWS.filter(l => l.prov.some(p => p.about)).length;
  return { F, n: F.length, bills: F.length - res.length, res: res.length, passed, law, folded, about, lawsWith,
    bip: F.filter(bipartisan).length };
}

/** Funnel counts: per Congress, bills that reached at least each stage, plus those with provisions enacted elsewhere. */
export function funnel(S) {
  return CONGRESSES.map(c => {
    const B = BILLS.filter(b => b.c === c && inScope(b, S));
    return { c, counts: STAGES.map((_, i) => B.filter(b => b.stage >= i && !(i === 3 && b.kind === 'simple')).length), fold: B.filter(b => b.fold.length && b.stage < 4).length };
  });
}

/** Top sponsors / cosponsors among bills in scope (Taiwan bills by default). */
export function leaders(S) {
  const B = BILLS.filter(b => inScope(b, S) && (!S.c.size || S.c.has(b.c)));
  const sp = new Map(), co = new Map();
  for (const b of B) {
    if (b.sp) { const k = b.sp[0]; const r = sp.get(k) || { id: k, n: 0, party: b.sp[1], state: b.sp[2] }; r.n++; sp.set(k, r); }
    for (const c of activeCos(b)) { const r = co.get(c[0]) || { id: c[0], n: 0, party: c[1], state: c[2] }; r.n++; co.set(c[0], r); }
  }
  const top = m => [...m.values()].sort((a, b) => b.n - a.n || memberName(a.id).localeCompare(memberName(b.id))).slice(0, 12);
  return { sp: top(sp), co: top(co), nBills: B.length, nSp: sp.size, nCo: co.size };
}

/** Bipartisan share per Congress (bills with any cross-party cosponsor) and sponsor party split. */
export function bipartisanByCongress(S) {
  return CONGRESSES.map(c => {
    const B = BILLS.filter(b => b.c === c && inScope(b, S));
    const withCos = B.filter(b => activeCos(b).length);
    return { c, n: B.length, withCos: withCos.length, bip: B.filter(bipartisan).length,
      D: B.filter(b => b.sp?.[1] === 'D').length, R: B.filter(b => b.sp?.[1] === 'R').length, I: B.filter(b => b.sp?.[1] === 'I').length };
  });
}

/** Bills whose matched provisions landed in a given public law. */
export const sourcesOf = law => BILLS.filter(b => b.fold.some(f => f.law === law));
/** Other versions of the same bill (same short title, any Congress). */
export const versions = b => (b.fam ? BILLS.filter(x => x.fam === b.fam && x.id !== b.id) : []);
