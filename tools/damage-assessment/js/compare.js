// Coordinate compare: STAC search (Element 84 Earth Search) + TiTiler crops of Sentinel-2 TCI, all in the browser.
const STAC = 'https://earth-search.aws.element84.com/v1/search';
const TITILER = 'https://titiler.xyz/cog/bbox';
const N = 640;
const $ = id => document.getElementById(id);
let scenes = [], bImg = null, aImg = null, bbox = null, view = 'swipe', lastStat = null;

function boxFor(lat, lon, km) {
  const dLat = km / 110.574, dLon = km / (111.32 * Math.cos(lat * Math.PI / 180));
  return [lon - dLon, lat - dLat, lon + dLon, lat + dLat];
}
async function search(range, cc) {
  const body = { collections: ['sentinel-2-l2a'], bbox: [bbox[0], bbox[1], bbox[2], bbox[3]], limit: 40,
    datetime: `${range[0]}T00:00:00Z/${range[1]}T23:59:59Z`, query: { 'eo:cloud_cover': { lt: cc } } };
  const r = await fetch(STAC, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error('Scene search failed (' + r.status + ')');
  const j = await r.json();
  // A box can straddle tiles; keep scenes whose footprint contains the whole box.
  return j.features.filter(f => { const b = f.bbox; return b[0] <= bbox[0] && b[1] <= bbox[1] && b[2] >= bbox[2] && b[3] >= bbox[3]; })
    .map(f => ({ id: f.id, date: f.properties.datetime.slice(0, 10), cloud: f.properties['eo:cloud_cover'], href: f.assets.visual.href }))
    .sort((x, y) => x.date.localeCompare(y.date));
}
function fill(sel, list) {
  sel.innerHTML = list.map((s, i) => `<option value="${i}">${s.date} · ${s.cloud.toFixed(0)}% cloud · ${s.id}</option>`).join('');
}
function crop(s) {
  return new Promise((res, rej) => {
    const im = new Image(); im.crossOrigin = 'anonymous';
    im.onload = () => res(im); im.onerror = () => rej(new Error('Image fetch failed for ' + s.id));
    im.src = `${TITILER}/${bbox.join(',')}/${N}x${N}.png?url=${encodeURIComponent(s.href)}`;
  });
}
$('f').addEventListener('submit', async e => {
  e.preventDefault();
  const lat = +$('lat').value, lon = +$('lon').value;
  bbox = boxFor(lat, lon, +$('km').value);
  const cc = +$('cc').value; $('msg').textContent = 'Searching…'; $('pick').hidden = true; $('out').hidden = true;
  try {
    const [b, a] = [await search([$('b0').value, $('b1').value], cc), await search([$('a0').value, $('a1').value], cc)];
    if (!b.length || !a.length) { $('msg').textContent = `No scene under ${cc}% cloud covering the box: ${b.length} before, ${a.length} after. Widen the dates or raise max cloud.`; return; }
    scenes = { b, a }; fill($('bs'), b); fill($('as'), a);
    // default: latest before, earliest after
    $('bs').value = b.length - 1; $('as').value = 0;
    $('msg').textContent = `${b.length} before and ${a.length} after scenes found.`; $('pick').hidden = false;
  } catch (err) { $('msg').textContent = err.message; }
});
$('go').addEventListener('click', async () => {
  $('msg').textContent = 'Loading images…';
  try {
    const bs = scenes.b[+$('bs').value], as = scenes.a[+$('as').value];
    [bImg, aImg] = await Promise.all([crop(bs), crop(as)]);
    for (const id of ['cb', 'ca', 'cd']) { $(id).width = N; $(id).height = N; }
    $('cb').getContext('2d').drawImage(bImg, 0, 0, N, N); $('ca').getContext('2d').drawImage(aImg, 0, 0, N, N);
    $('out').hidden = false; $('msg').textContent = ''; $('meta').textContent =
      `Before ${bs.date} (${bs.id}, ${bs.cloud.toFixed(0)}% cloud) · After ${as.date} (${as.id}, ${as.cloud.toFixed(0)}% cloud) · box ${bbox.map(x => x.toFixed(4)).join(', ')} (W,S,E,N)`;
    window._sel = { bs, as }; diff(); setView(view);
  } catch (err) { $('msg').textContent = err.message; }
});
function lum(img) {
  const c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'); x.drawImage(img, 0, 0, N, N);
  const d = x.getImageData(0, 0, N, N).data, out = new Float32Array(N * N);
  for (let i = 0; i < N * N; i++) out[i] = .299 * d[4 * i] + .587 * d[4 * i + 1] + .114 * d[4 * i + 2];
  return { out, valid: d };
}
function blur(a) { // 5x5 box blur to suppress single-pixel noise
  const o = new Float32Array(N * N), r = 2;
  for (let y = r; y < N - r; y++) for (let x = r; x < N - r; x++) {
    let s = 0; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) s += a[(y + j) * N + x + i]; o[y * N + x] = s / 25;
  } return o;
}
function diff() {
  const A = lum(bImg), B = lum(aImg), a = blur(A.out), b = blur(B.out);
  // Normalise global brightness so a hazy or differently lit scene does not flag everything.
  let ma = 0, mb = 0, n = 0; for (let i = 0; i < a.length; i++) if (a[i] || b[i]) { ma += a[i]; mb += b[i]; n++; }
  const k = n && mb ? ma / mb : 1, ctx = $('cd').getContext('2d'), im = ctx.createImageData(N, N), t = +$('th').value; let hit = 0, tot = 0;
  for (let i = 0; i < a.length; i++) {
    const v = Math.abs(a[i] - b[i] * k); if (!a[i] && !b[i]) continue; tot++;
    const on = v > t; if (on) hit++;
    im.data[4 * i] = 255; im.data[4 * i + 1] = 40; im.data[4 * i + 2] = 40; im.data[4 * i + 3] = on ? 190 : 0;
  }
  ctx.putImageData(im, 0, 0); lastStat = (100 * hit / (tot || 1));
  $('stat').textContent = `${lastStat.toFixed(1)}% of pixels over threshold. Over about 15% usually means cloud, haze or season, not damage.`;
}
function setView(v) {
  view = v; document.querySelectorAll('.views button').forEach(b => b.classList.toggle('on', b.dataset.v === v));
  const cb = $('cb'), ca = $('ca'), cd = $('cd'), sw = $('sw');
  cd.style.display = v === 'diff' ? '' : 'none'; sw.style.display = v === 'swipe' ? '' : 'none';
  cb.style.display = v === 'after' ? 'none' : ''; ca.style.display = v === 'before' ? 'none' : '';
  ca.style.clipPath = v === 'swipe' ? `inset(0 0 0 ${sw.value}%)` : 'none';
  if (v === 'diff') { ca.style.display = 'none'; cb.style.display = ''; }
}
document.querySelectorAll('.views button').forEach(b => b.addEventListener('click', () => setView(b.dataset.v)));
$('sw').addEventListener('input', () => setView('swipe'));
$('th').addEventListener('input', () => { $('tho').value = $('th').value; if (bImg) diff(); });
$('rec').addEventListener('click', () => {
  const { bs, as } = window._sel, lat = +$('lat').value, lon = +$('lon').value;
  const rec = { id: `draft-${as.date}-${lat.toFixed(3)}-${lon.toFixed(3)}`, title: 'DRAFT: name the site', lat, lon, claimed_date: as.date,
    grade: 'inconclusive', confidence: 'low', verification: 'unverified', tier: 'internal', sensitive: true,
    before: { date: bs.date, scene_id: bs.id, sensor: 'Sentinel-2 L2A' }, after: { date: as.date, scene_id: as.id, sensor: 'Sentinel-2 L2A' },
    sources: [], observed_result: `Screening only: ${lastStat.toFixed(1)}% of pixels over threshold. Not yet read by an analyst.` };
  dl(new Blob([JSON.stringify(rec, null, 2)], { type: 'application/json' }), rec.id + '.json');
});
$('png').addEventListener('click', () => {
  const c = document.createElement('canvas'); c.width = N * 3; c.height = N + 28; const x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(bImg, 0, 28, N, N); x.drawImage(aImg, N, 28, N, N); x.drawImage($('cb'), 2 * N, 28); x.drawImage($('cd'), 2 * N, 28);
  x.fillStyle = '#000'; x.font = '16px sans-serif'; const { bs, as } = window._sel;
  x.fillText('Before ' + bs.date, 6, 20); x.fillText('After ' + as.date, N + 6, 20); x.fillText('Change overlay (screening). Contains modified Copernicus Sentinel data', 2 * N + 6, 20);
  c.toBlob(b => dl(b, 'compare.png'));
});
function dl(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); }
// URL params prefill: ?lat=&lon=&km=&b0=&b1=&a0=&a1=
const q = new URLSearchParams(location.search); for (const k of ['lat', 'lon', 'km', 'b0', 'b1', 'a0', 'a1', 'cc']) if (q.get(k)) $(k).value = q.get(k);
if (!q.get('b0')) { $('b0').value = '2025-06-05'; $('b1').value = '2025-06-12'; $('a0').value = '2025-06-27'; $('a1').value = '2025-06-30'; }
if (q.get('auto')) { $('f').requestSubmit(); const t = setInterval(() => { if (!$('pick').hidden) { clearInterval(t); $('go').click(); } }, 300); }
