// Data model: grade scale, regions, loading, public/internal tiers, filters and export.
// Same rules for every actor: nothing here branches on who acted.

export const GRADES = [
  { id: 'no_visible_damage', label: 'No visible damage', short: 'None seen', cls: 'g-none',
    def: 'No change visible between the before and after images at this resolution.',
    change: 'A sharper image, or a ground source, showing damage the satellite could not resolve.' },
  { id: 'possible_damage', label: 'Possible damage', short: 'Possible', cls: 'g-possible',
    def: 'Change is present, but its cause is unclear: it could be damage, construction, shadow, burn scars or seasonal change.',
    change: 'A later clear image, a sharper image or a ground source that explains the change.' },
  { id: 'damaged', label: 'Damaged', short: 'Damaged', cls: 'g-damaged',
    def: 'Visible structural change to part of the site: a roof, wall, tank or part of a footprint is missing or altered.',
    change: 'Evidence that the change predates the claimed date, or that most of the footprint is gone.' },
  { id: 'destroyed', label: 'Destroyed', short: 'Destroyed', cls: 'g-destroyed',
    def: 'The footprint is largely gone or collapsed in the after image.',
    change: 'A later image showing the structure standing, or evidence of misidentified imagery.' },
  { id: 'inconclusive', label: 'Inconclusive', short: 'Inconclusive', cls: 'g-inconclusive',
    def: 'Cloud, haze, resolution or the lack of a clean after image prevents a call.',
    change: 'A clear after image of the same area.' },
];
export const GRADE = Object.fromEntries(GRADES.map(g => [g.id, g]));

/** Glyph paths in a -6..6 box. Shape and label carry the grade, so color is never the only signal. */
const SHAPES = {
  no_visible_damage: 'M4.6 0A4.6 4.6 0 1 1 -4.6 0A4.6 4.6 0 1 1 4.6 0Z',
  possible_damage: 'M0 -5.2L5 4H-5Z',
  damaged: 'M-4.3 -4.3H4.3V4.3H-4.3Z',
  destroyed: 'M-5 -3L-3 -5L0 -2L3 -5L5 -3L2 0L5 3L3 5L0 2L-3 5L-5 3L-2 0Z',
  inconclusive: 'M0 -5.4L5.4 0L0 5.4L-5.4 0Z',
};
export const shapePath = id => SHAPES[id] || SHAPES.inconclusive;
export const glyph = (id, size = 14) =>
  `<svg class="glyph ${GRADE[id]?.cls || 'g-inconclusive'}" width="${size}" height="${size}" viewBox="-6 -6 12 12" aria-hidden="true" focusable="false"><path d="${shapePath(id)}"/></svg>`;

export const CONFIDENCE = { low: 'Low confidence', medium: 'Medium confidence', high: 'High confidence' };
export const VERIFICATION = { verified: 'Verified', pending: 'Pending review', unverified: 'Unverified', retracted: 'Retracted' };
export const CATEGORY = {
  residential: 'Residential', commercial: 'Commercial', industrial: 'Industrial', energy: 'Energy', transport: 'Transport',
  port: 'Port', airfield: 'Airfield', communications: 'Communications', water: 'Water', agricultural: 'Agricultural',
  medical: 'Medical', education: 'Education', religious: 'Religious', cultural: 'Cultural', government: 'Government',
  military: 'Military', mixed: 'Mixed use', unknown: 'Unknown', 'synthetic-test': 'Synthetic test',
};

// Region presets: [lon0, lon1, lat0, lat1]. Summary regions are checked in this order; the first box that
// holds an incident wins, so the Taiwan Strait comes before East Asia.
// noAuto presets are map views only; a record joins that summary region only when it sets `region` itself.
export const REGIONS = [
  { id: 'world', name: 'World', box: [-180, 180, -58, 80] },
  { id: 'taiwan-strait', name: 'Taiwan Strait', box: [116, 124.5, 21, 27.5] },
  { id: 'south-china-sea', name: 'South China Sea', box: [104, 122, 2, 24] },
  { id: 'east-asia', name: 'East Asia', box: [100, 150, 15, 50] },
  { id: 'iran', name: 'Iran', box: [43.5, 63.5, 24.5, 40], noAuto: true },   // box spills into Iraq and the Gulf: map preset only
  { id: 'middle-east', name: 'Middle East', box: [30, 63.4, 10, 42] },
  { id: 'south-asia', name: 'South Asia', box: [60, 98, 5, 38] },
  { id: 'eastern-europe', name: 'Eastern Europe', box: [20, 50, 42, 58] },
  { id: 'europe', name: 'Europe', box: [-12, 45, 34, 72] },
  { id: 'africa', name: 'Africa', box: [-18, 55, -36, 38] },
  { id: 'latin-america', name: 'Latin America', box: [-120, -30, -56, 33] },
];
export const REGION = Object.fromEntries(REGIONS.map(r => [r.id, r]));
const inBox = ([lon0, lon1, lat0, lat1], lon, lat) => lon >= lon0 && lon <= lon1 && lat >= lat0 && lat <= lat1;
export function regionOf(rec) {
  if (rec.region && REGION[rec.region] && rec.region !== 'world') return rec.region;
  return REGIONS.find(r => r.id !== 'world' && !r.noAuto && inBox(r.box, rec.lon, rec.lat))?.id || 'other';
}
export const regionName = id => REGION[id]?.name || 'Outside the named regions';

const params = new URLSearchParams(location.search);
export const MODE = { internal: params.get('view') === 'internal', demo: params.get('demo') === '1' };

export async function loadData() {
  const url = new URL(MODE.demo ? '../data/demo.json' : '../data/incidents.json', import.meta.url);
  const r = await fetch(url, { cache: 'no-cache' });
  if (!r.ok) throw new Error(`${url.pathname}: HTTP ${r.status}`);
  const data = await r.json();
  if (!Array.isArray(data.incidents)) throw new Error('data file has no incidents list');
  // A real data file never carries synthetic records; a demo file carries nothing else.
  data.incidents = data.incidents.filter(x => MODE.demo ? x.synthetic === true : x.synthetic !== true);
  return data;
}

const publicItems = a => (Array.isArray(a) ? a : []).filter(x => x && x.tier !== 'internal');
const publishers = srcs => new Set(srcs.map(s => String(s.publisher || '').trim().toLowerCase()).filter(Boolean)).size;
export const isPublishable = rec =>
  rec.tier !== 'internal' && rec.verification === 'verified' && publishers(publicItems(rec.sources)) >= 2;

/** The record as this view may show it, or null. Public: verified, two independent sources, internal parts removed,
 * sensitive sites rounded to 0.1 degree and drawn as an area with imagery withheld. */
export function viewRecord(rec, internal = MODE.internal) {
  const base = { ...rec, before: { ...(rec.before || {}) }, after: { ...(rec.after || {}) } };
  if (internal) return { ...base, _area: false, _region: regionOf(rec), _publishable: isPublishable(rec) };
  if (!isPublishable(rec)) return null;
  const out = { ...base, sources: publicItems(rec.sources), nearby_civilian_objects: publicItems(rec.nearby_civilian_objects),
    revisions: (rec.revisions || []).map(({ date, change }) => ({ date, change })) };
  delete out.analyst; delete out.notes; delete out.tier;
  out._area = false;
  if (rec.sensitive) {
    out.lat = Math.round(rec.lat * 10) / 10; out.lon = Math.round(rec.lon * 10) / 10;
    out._area = true;
    out._withheld = true;
    out.before.image_url = null; out.after.image_url = null;
    out.nearby_civilian_objects = [];
  }
  out._region = regionOf(out);
  return out;
}

export function filterList(list, f) {
  return list.filter(r =>
    (!f.from || r.claimed_date >= f.from) && (!f.to || r.claimed_date <= f.to) && (!f.t || r.claimed_date <= f.t)
    && (f.actor === 'all' || r.actor_reported === f.actor) && (f.cat === 'all' || r.target_category === f.cat)
    && (f.verif === 'all' || r.verification === f.verif) && f.grades.has(r.grade));
}

export const uniq = (list, key) => [...new Set(list.map(r => r[key]).filter(Boolean))].sort();

// ---- Export ----
const clean = r => Object.fromEntries(Object.entries(r).filter(([k]) => !k.startsWith('_')));
const CSV_COLS = ['id', 'title', 'lat', 'lon', 'location_precision', 'claimed_date', 'actor_reported', 'actor_verified',
  'target_category', 'stated_target', 'observed_result', 'grade', 'confidence', 'verification', 'before_date',
  'before_scene_id', 'before_image_url', 'after_date', 'after_scene_id', 'after_image_url', 'source_count',
  'source_urls', 'geolocation_basis', 'region', 'synthetic'];
function csvCell(v) {
  if (v == null) return '';
  let s = String(v);
  if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = "'" + s;   // keep spreadsheets from running formulas
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
export function toCSV(list) {
  const rows = list.map(r => ({
    ...r, location_precision: r._area ? 'rounded to 0.1 degree (sensitive site)' : 'as recorded',
    before_date: r.before?.date, before_scene_id: r.before?.scene_id, before_image_url: r.before?.image_url,
    after_date: r.after?.date, after_scene_id: r.after?.scene_id, after_image_url: r.after?.image_url,
    source_count: (r.sources || []).length, source_urls: (r.sources || []).map(s => s.url).join(' ; '),
    region: r._region, synthetic: r.synthetic ? 'yes' : '',
  }));
  return [CSV_COLS.join(','), ...rows.map(r => CSV_COLS.map(c => csvCell(r[c])).join(','))].join('\r\n') + '\r\n';
}
export function toJSON(list, meta) {
  return JSON.stringify({ ...meta, incidents: list.map(clean) }, null, 2) + '\n';
}
export function download(name, text, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/** http(s) URLs, or paths relative to the tool folder. Anything else (javascript:, data:) is dropped. */
export function safeUrl(u) {
  if (!u || typeof u !== 'string') return '';
  if (/^https?:\/\//i.test(u)) return u;
  if (/^[a-z][a-z0-9+.-]*:/i.test(u) || u.startsWith('//') || u.startsWith('/') || u.split('/').includes('..')) return '';
  return u;
}
export const fmtDate = d => d || 'date not recorded';
