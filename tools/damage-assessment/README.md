# Strike Damage Assessment

A static page that shows what before-and-after satellite images show at the sites of reported military strikes, graded on one five-step scale that applies to every country. It is a human-rights record: it documents effects after the fact so harm can be counted and examined. It does not support targeting and holds no live or forward-looking data.

## Files

| Path | What it is |
|---|---|
| `index.html`, `*.css` | Page shell and styles |
| `js/model.js` | Grade scale, regions, public/internal rules, filters, CSV/JSON export |
| `js/app.js` and the other `js/*.js` | Page wiring, map, filters, timeline, incident panel with image slider, totals |
| `js/methods.js` | Method section: how images are read, grades, verification, safeguards, targeting explainer, credits, sources |
| `data/incidents.json` | Real records (none until sourced and verified) |
| `data/demo.json`, `data/demo-img/` | Synthetic test records and drawings, shown only with `?demo=1` |
| `data/schema.json` | Record schema |
| `data/sources.js` | Sources for the Method section |
| `data/img/` | Sentinel-2 image pairs made with `scripts/make_pair.py` |
| `scripts/validate.py`, `scripts/add_incident.py`, `scripts/make_pair.py` | Data tools |
| `FACTCHECK.md` | Each claim on the page, its source and status |

## Run locally

From the repo root:

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000/tools/damage-assessment/`. Add `?demo=1` for the synthetic records, `?view=internal` for the internal view (records not yet public, analyst notes, exact locations of sensitive sites). The internal view is a convenience on a local machine, not access control: anything in a published data file can be read by anyone.

## Add an incident

1. Collect at least two independent sources (different publishers) that report a strike at the place and date. Record how you located the site.
2. Make the image pair (next section) and look at both images before grading.
3. Add the record, either with flags or from a JSON file:

   ```bash
   python3 scripts/add_incident.py --help
   python3 scripts/add_incident.py --from-json record.json
   ```

   `add_incident.py` checks the whole file with `validate.py` and writes nothing if any check fails.
4. Check the data:

   ```bash
   python3 scripts/validate.py                      # incidents.json and demo.json
   python3 scripts/validate.py data/incidents.json --public-copy /tmp/public.json
   ```

   `validate.py` enforces the schema plus the rules a schema cannot: unique ids, two independent public sources for any verified record, no future dates, before date <= claimed date <= after date, no forward-looking or targeting fields, synthetic records only in the demo file. `--public-copy` writes a copy with internal records and fields removed and sensitive locations rounded; publish that copy, never a file with internal material in it.

## Make an image pair

`scripts/make_pair.py` fetches Sentinel-2 L2A scenes from Element 84 Earth Search (no account) and writes two aligned PNGs. It needs the same packages as `sentinel_imagery/get_sentinel.py` on the Mac mini and reads that script's catalogue endpoint:

```bash
uv run -q --with pystac-client --with rasterio --with numpy --with pillow --with pyproj \
  scripts/make_pair.py LAT LON --before YYYY-MM-DD --after YYYY-MM-DD --km 2 --id site-2026-001
```

- The before scene is the closest one on or before `--before`; the after scene is the closest one on or after `--after`. Both are searched within `--days` (default 30) and under `--max-cloud` (default 40%).
- Both images go onto one grid (UTM zone of the point, 10 m pixels, snapped bounds), so they match pixel for pixel. They are written to `data/img/ID_before.png` and `ID_after.png` unless you pass `--out-dir`.
- Each image carries its date, a scale bar and "Contains modified Copernicus Sentinel data YEAR". There is no centre marker.
- Warnings go to stderr: scene cloud over 20%, cloud or shadow over 5% of the crop (from the scene classification band), missing data at a tile edge, and a gap of more than 10 days between a scene and its date. Read them, and look at the images.
- stdout is a JSON object with `before` and `after` blocks (date, scene_id, image_url, sensor `Sentinel-2 L2A`) to paste into the record. The scene id is the STAC item id of the scene that was read. If no scene qualifies, the script stops and prints no JSON.
- If `get_sentinel.py` is not at `/Users/tsm/tsm-mm-chat/sentinel_imagery/get_sentinel.py`, set `GET_SENTINEL=/path/to/get_sentinel.py`.

Do not commit test images. Use `--out-dir /tmp/...` for trials.

## Analyst skill (outside the repo)

On the TSM Mac mini, the Claude skill at `/Users/tsm/.claude/skills/imagery-damage-assessment/SKILL.md` sets out the full workflow (pick the pair, look first, screen with `change_detect.py`, grade, write the evidence record) and the same safeguards. It lives outside this repo and is not published with the site.

## Rules

- Same criteria for every actor. No code path depends on who acted.
- Public only when verified with two independent sources.
- After the fact only. No planned or predicted strikes, aim points or notes on what a site is worth striking.
- Sensitive sites are shown as rounded areas with images withheld. People are not shown.
- Images show effects, not intent, actor or civilian status.
- Every external fact on the page has a source someone opened; see `FACTCHECK.md`.
