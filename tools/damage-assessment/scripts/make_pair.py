#!/usr/bin/env python3
"""Make an aligned before/after Sentinel-2 L2A image pair for one incident and print its JSON block.

Run it the way sentinel_imagery/get_sentinel.py is run (Mac mini; anonymous Element84 Earth Search STAC + AWS COGs):

  uv run -q --with pystac-client --with rasterio --with numpy --with pillow --with pyproj \\
     scripts/make_pair.py LAT LON --before YYYY-MM-DD --after YYYY-MM-DD --km 2 --id site-2026-001

  --before   the before image is the scene closest to this date, ON OR BEFORE it (never after)
  --after    the after image is the scene closest to this date, ON OR AFTER it (never before)
  --km       half-width of the square crop in km (default 2)
  --days     how far to look back / forward from each date (default 30)
  --max-cloud  scene cloud limit in percent (default 40); scenes over it are skipped
  --out-dir  where the PNGs go (default data/img in this tool folder)

It uses the same catalogue and asset as get_sentinel.py (its ES endpoint, read from that file; the "visual"
true-color COG) but reads both scenes onto one fixed grid: the UTM zone of the point, 10 m pixels, bounds snapped
to 10 m. get_sentinel.py crops each scene in its own tile projection, so two separate runs can be offset. Both PNGs therefore have the same size and the same
ground footprint, pixel for pixel, even if the scenes come from different tiles or satellites.

Each PNG carries the scene date (top left), a scale bar and the credit "Contains modified Copernicus Sentinel
data YEAR" (bottom right), drawn in the same place on both. No centre marker.

Warnings go to stderr: scene cloud cover, cloud and shadow inside the crop (from the scene classification band),
missing data at a tile edge, a long gap between image and date. The scene id printed is always the STAC item id of
the scene that was read. If no scene qualifies, the script stops and prints no JSON.
"""
from __future__ import annotations

import argparse
import datetime as dt
import json
import math
import os
import re
import sys
from pathlib import Path

import numpy as np
import pystac_client
import rasterio
from PIL import Image, ImageDraw, ImageFont
from pyproj import Transformer
from rasterio.enums import Resampling
from rasterio.transform import from_origin
from rasterio.vrt import WarpedVRT

TOOL = Path(__file__).resolve().parent.parent
GET_SENTINEL = Path(os.environ.get("GET_SENTINEL", "/Users/tsm/tsm-mm-chat/sentinel_imagery/get_sentinel.py"))
SENSOR = "Sentinel-2 L2A"
PIX = 10.0                       # metres per pixel on the output grid (Sentinel-2 visual bands)
ID_RE = re.compile(r"^[a-z0-9][a-z0-9-]{2,63}$")   # same pattern as data/schema.json
# Scene classification (SCL) classes counted as "not a clear view": 3 cloud shadow, 8/9 cloud, 10 thin cirrus.
SCL_CLOUD = (3, 8, 9, 10)
WARN_SCENE_CLOUD = 20.0          # percent, whole scene
WARN_CROP_CLOUD = 5.0            # percent of the crop
WARN_GAP_DAYS = 10


def warn(msg):
    print(f"WARNING: {msg}", file=sys.stderr)


def sentinel_endpoint():
    """The STAC endpoint get_sentinel.py uses. Read from its source text: that script calls main() at import time,
    so importing it would run it."""
    if not GET_SENTINEL.exists():
        sys.exit(f"get_sentinel.py not found at {GET_SENTINEL}. Set GET_SENTINEL=/path/to/get_sentinel.py.")
    m = re.search(r'^ES\s*=\s*"([^"]+)"', GET_SENTINEL.read_text(), re.M)
    return m.group(1) if m else "https://earth-search.aws.element84.com/v1"


def scene_time(item):
    return dt.datetime.fromisoformat(item.properties["datetime"].replace("Z", "+00:00"))


def find_scene(endpoint, lat, lon, date, days, max_cloud, side):
    """Closest scene to `date` on the allowed side of it ('before': on or before, 'after': on or after)."""
    d = 0.02
    if side == "before":
        rng = f"{date - dt.timedelta(days=days)}T00:00:00Z/{date}T23:59:59Z"
    else:
        rng = f"{date}T00:00:00Z/{date + dt.timedelta(days=days)}T23:59:59Z"
    cat = pystac_client.Client.open(endpoint)
    items = list(cat.search(collections=["sentinel-2-l2a"], bbox=[lon - d, lat - d, lon + d, lat + d],
                            datetime=rng, max_items=300).items())
    # The search box is small but tiles overlap; keep scenes whose footprint holds the point.
    items = [i for i in items if covers(i, lat, lon)]
    seen = len(items)
    ok = [i for i in items if i.properties.get("eo:cloud_cover", 100) <= max_cloud]
    if not ok:
        return None, seen
    target = dt.datetime.combine(date, dt.time(12), dt.timezone.utc)
    ok.sort(key=lambda i: (abs(scene_time(i) - target), i.properties.get("eo:cloud_cover", 100)))
    return ok[0], seen


def covers(item, lat, lon):
    b = item.bbox
    return b is None or (b[0] <= lon <= b[2] and b[1] <= lat <= b[3])


def utm_epsg(lat, lon):
    zone = int((lon + 180) // 6) + 1
    return (32600 if lat >= 0 else 32700) + min(zone, 60)


def grid(lat, lon, km):
    """Fixed output grid: UTM zone of the point, 10 m pixels, square bounds snapped to 10 m."""
    epsg = utm_epsg(lat, lon)
    x, y = Transformer.from_crs(4326, epsg, always_xy=True).transform(lon, lat)
    half = round(km * 1000 / PIX) * PIX
    x0 = math.floor((x - half) / PIX) * PIX
    y1 = math.ceil((y + half) / PIX) * PIX
    n = int(round(2 * half / PIX))
    return epsg, from_origin(x0, y1, PIX, PIX), n


def read_on_grid(href, epsg, transform, n, bands, resampling):
    with rasterio.open(href) as src:
        with WarpedVRT(src, crs=f"EPSG:{epsg}", transform=transform, width=n, height=n,
                       resampling=resampling, nodata=0) as vrt:
            return vrt.read(bands)


def label(img, item, km):
    W, H = img.size
    d = ImageDraw.Draw(img)
    try:
        f = ImageFont.truetype("/System/Library/Fonts/Helvetica.ttc", max(14, W // 55))
    except Exception:
        f = ImageFont.load_default()
    when = item.properties["datetime"][:10]
    kw = dict(fill="white", font=f, stroke_width=2, stroke_fill="black")
    d.text((14, 10), f"{SENSOR} {when}", **kw)
    bar_km = 0.5 if km <= 1.5 else 1 if km <= 6 else 5 if km <= 30 else 10
    bl = int(bar_km * W / (2 * km)); y0 = H - 28
    d.rectangle([14, y0, 14 + bl, y0 + 5], fill="white", outline="black")
    d.text((14, y0 - 22), f"{bar_km:g} km", **kw)
    d.text((W - 14, H - 26), f"Contains modified Copernicus Sentinel data {when[:4]}", anchor="ra", **kw)


def make_image(item, epsg, transform, n, km, out, side):
    rgb = read_on_grid(item.assets["visual"].href, epsg, transform, n, [1, 2, 3], Resampling.nearest)
    empty = float(np.mean(np.all(rgb == 0, axis=0)) * 100)
    if empty > 1:
        warn(f"{side}: {empty:.0f}% of the crop has no data (tile edge or swath gap). Try another date or a smaller --km.")
    crop_cloud = None
    if "scl" in item.assets:
        try:
            scl = read_on_grid(item.assets["scl"].href, epsg, transform, n, [1], Resampling.nearest)[0]
            valid = scl > 0
            if valid.any():
                crop_cloud = float(np.isin(scl[valid], SCL_CLOUD).mean() * 100)
        except Exception as e:  # the cloud check is advisory; the image is still real
            warn(f"{side}: could not read the scene classification band ({e}); crop cloud not checked.")
    img = Image.fromarray(np.moveaxis(rgb, 0, -1).astype("uint8"))
    scale = max(1, math.ceil(1000 / n))
    if scale > 1:
        img = img.resize((n * scale, n * scale), Image.NEAREST)
    label(img, item, km)
    out.parent.mkdir(parents=True, exist_ok=True)
    img.save(out)
    return crop_cloud, img.size


def image_url(path):
    try:
        return path.resolve().relative_to(TOOL).as_posix()
    except ValueError:
        return None


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("lat", type=float); ap.add_argument("lon", type=float)
    ap.add_argument("--before", required=True, type=dt.date.fromisoformat)
    ap.add_argument("--after", required=True, type=dt.date.fromisoformat)
    ap.add_argument("--km", type=float, default=2.0)
    ap.add_argument("--days", type=int, default=30)
    ap.add_argument("--max-cloud", type=float, default=40.0)
    ap.add_argument("--id", required=True)
    ap.add_argument("--out-dir", type=Path, default=TOOL / "data" / "img")
    a = ap.parse_args()

    if not ID_RE.match(a.id):
        sys.exit(f"--id {a.id!r} must match {ID_RE.pattern} (the schema's id pattern).")
    if not (-90 <= a.lat <= 90 and -180 <= a.lon <= 180):
        sys.exit("LAT LON out of range.")
    if not 0.2 <= a.km <= 25:
        sys.exit("--km must be between 0.2 and 25.")
    today = dt.date.today()
    if a.after > today or a.before > today:
        sys.exit("Dates must not be in the future: records are made after the fact only.")
    if a.before > a.after:
        sys.exit("--before must be on or before --after.")

    endpoint = sentinel_endpoint()
    epsg, transform, n = grid(a.lat, a.lon, a.km)
    block, notes = {}, []
    for side, date in (("before", a.before), ("after", a.after)):
        item, seen = find_scene(endpoint, a.lat, a.lon, date, a.days, a.max_cloud, side)
        if item is None:
            where = "on or before" if side == "before" else "on or after"
            sys.exit(f"No Sentinel-2 L2A scene {where} {date} within {a.days} days under {a.max_cloud:g}% cloud "
                     f"({seen} scenes seen). Raise --max-cloud or --days. No JSON printed.")
        cc = float(item.properties.get("eo:cloud_cover", float("nan")))
        sdate = scene_time(item).date()
        gap = abs((sdate - date).days)
        if cc > WARN_SCENE_CLOUD:
            warn(f"{side}: scene {item.id} reports {cc:.0f}% cloud cover. Look at the image before grading.")
        if gap > WARN_GAP_DAYS:
            warn(f"{side}: nearest usable scene is {gap} days from {date}. Change in that gap may not be the strike.")
        out = a.out_dir / f"{a.id}_{side}.png"
        crop_cloud, size = make_image(item, epsg, transform, n, a.km, out, side)
        if crop_cloud is not None and crop_cloud > WARN_CROP_CLOUD:
            warn(f"{side}: about {crop_cloud:.0f}% of the crop is cloud or cloud shadow (scene classification).")
        url = image_url(out)
        if url is None:
            notes.append(f"{side}: written to {out}; copy it to data/img/ before using the record.")
            url = f"data/img/{out.name}"
        block[side] = {"date": sdate.isoformat(), "scene_id": item.id, "image_url": url, "sensor": SENSOR}
        crop_txt = "n/a" if crop_cloud is None else f"{crop_cloud:.1f}%"
        print(f"{side}: {item.id} | {item.properties['datetime'][:16]}Z | {item.properties.get('platform', '?')} | "
              f"scene cloud {cc:.1f}% | crop cloud {crop_txt} | {size[0]}x{size[1]}px -> {out}", file=sys.stderr)

    print(f"grid: EPSG:{epsg}, {n}x{n} pixels of {PIX:g} m, half-width {a.km:g} km", file=sys.stderr)
    for note in notes:
        print(f"NOTE: {note}", file=sys.stderr)
    # stdout carries only the JSON, ready to paste into a record.
    print(json.dumps(block, indent=2))


if __name__ == "__main__":
    main()
