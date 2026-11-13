// Shareable state in the URL hash: #i=<id>&r=<region>&from=&to=&t=&a=&c=&v=&g=&vb=
// The query string (?demo=1, ?view=internal) is left alone, so a shared link keeps its data set and tier.
import { GRADES, REGION } from './model.js';

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const ALL_GRADES = GRADES.map(g => g.id);

export function defaultState() {
  return { sel: null, region: 'world', from: '', to: '', t: '', actor: 'all', cat: 'all', verif: 'all',
    grades: new Set(ALL_GRADES), vb: null };
}

export function readHash(S) {
  const q = new URLSearchParams(location.hash.slice(1));
  const str = k => (q.get(k) || '').slice(0, 200);
  if (/^[a-z0-9][a-z0-9-]{2,63}$/.test(str('i'))) S.sel = str('i');
  if (REGION[str('r')]) S.region = str('r');
  for (const k of ['from', 'to', 't']) if (ISO.test(str(k))) S[k] = str(k);
  if (q.has('a')) S.actor = str('a') || 'all';
  if (q.has('c')) S.cat = str('c') || 'all';
  if (q.has('v')) S.verif = str('v') || 'all';
  if (q.has('g')) {
    const g = str('g').split(',').filter(x => ALL_GRADES.includes(x));
    S.grades = new Set(g);
  }
  const vb = str('vb').split(',').map(Number);
  if (vb.length === 4 && vb.every(Number.isFinite) && vb[2] > 0 && vb[3] > 0) S.vb = vb;
  return S;
}

export function writeHash(S) {
  const q = new URLSearchParams();
  if (S.sel) q.set('i', S.sel);
  if (S.region !== 'world') q.set('r', S.region);
  for (const k of ['from', 'to', 't']) if (S[k]) q.set(k, S[k]);
  if (S.actor !== 'all') q.set('a', S.actor);
  if (S.cat !== 'all') q.set('c', S.cat);
  if (S.verif !== 'all') q.set('v', S.verif);
  if (S.grades.size !== ALL_GRADES.length) q.set('g', [...S.grades].join(','));
  if (S.vb) q.set('vb', S.vb.join(','));
  const h = q.toString();
  history.replaceState(null, '', location.pathname + location.search + (h ? '#' + h : ''));
}
