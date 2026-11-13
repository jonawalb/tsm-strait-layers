#!/usr/bin/env python3
"""Append one incident record to a data file, after checking the whole file with validate.py.

Standard library only. Nothing is written unless the file with the new record passes every check.

Example (all values below are placeholders; never enter an incident you have not sourced):

    python3 scripts/add_incident.py \\
      --id site-2026-001 --title "Warehouse district, Example Town" \\
      --lat 12.3456 --lon 45.6789 --claimed-date 2026-05-01 \\
      --actor-reported "Not reported" --target-category industrial \\
      --stated-target "Source A said a depot was struck." \\
      --observed-result "Two roofs missing in the after image." \\
      --grade damaged --confidence medium --verification pending \\
      --before-date 2026-04-28 --before-scene-id S2B_... --before-image-url img/site-2026-001_before.png --before-sensor Sentinel-2B \\
      --after-date 2026-05-03 --after-scene-id S2A_... --after-image-url img/site-2026-001_after.png --after-sensor Sentinel-2A \\
      --source "Title|Publisher|https://example.org/a|2026-05-01" \\
      --source "Title|Other publisher|https://example.org/b|2026-05-02" \\
      --geolocation-basis "Matched road junction and shoreline to OpenStreetMap" \\
      --civ "Example school|school|420|OpenStreetMap|2026-04-30" \\
      --tier public --sensitive no

Or pass a whole record as JSON: python3 scripts/add_incident.py --from-json record.json
Pipe-separated lists: --source "title|publisher|url|date[|tier]", --civ "name|type|distance_m|source|date[|tier]",
--revision "date|change[|by]". With no --revision, one "Created." entry dated today is added.
"""
from __future__ import annotations

import argparse
import datetime as dt
import json
import os
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from validate import TOOL, validate_data  # noqa: E402

GRADES = ["no_visible_damage", "possible_damage", "damaged", "destroyed", "inconclusive"]


def split(value: str, names: list[str], optional: list[str], flag: str) -> dict:
    parts = [p.strip() for p in value.split("|")]
    if not len(names) <= len(parts) <= len(names) + len(optional):
        raise SystemExit(f"{flag} needs {'|'.join(names + [f'[{o}]' for o in optional])}, got {value!r}")
    return dict(zip(names + optional, parts))


def yes_no(v: str) -> bool:
    if v.lower() in ("yes", "y", "true", "1"):
        return True
    if v.lower() in ("no", "n", "false", "0"):
        return False
    raise argparse.ArgumentTypeError("use yes or no")


def scene(args, side: str) -> dict:
    g = lambda k: getattr(args, f"{side}_{k}")  # noqa: E731
    return {"date": g("date"), "scene_id": g("scene_id"), "image_url": g("image_url"), "sensor": g("sensor")}


def record_from_args(args) -> dict:
    need = ["id", "title", "lat", "lon", "claimed_date", "actor_reported", "target_category", "stated_target",
            "observed_result", "grade", "confidence", "verification", "before_date", "after_date", "geolocation_basis",
            "tier", "sensitive"]
    missing = [f"--{n.replace('_', '-')}" for n in need if getattr(args, n) is None]
    if missing:
        raise SystemExit("missing: " + ", ".join(missing) + " (or use --from-json)")
    sources = []
    for s in args.source:
        d = split(s, ["title", "publisher", "url", "date"], ["tier"], "--source")
        sources.append({k: v for k, v in d.items() if v})
    civs = []
    for c in args.civ:
        d = split(c, ["name", "type", "distance_m", "source", "date"], ["tier"], "--civ")
        try:
            d["distance_m"] = float(d["distance_m"])
        except ValueError:
            raise SystemExit(f"--civ distance_m must be a number, got {d['distance_m']!r}")
        civs.append({k: v for k, v in d.items() if v != ""})
    revisions = [{k: v for k, v in split(r, ["date", "change"], ["by"], "--revision").items() if v} for r in args.revision]
    if not revisions:
        revisions = [{"date": dt.date.today().isoformat(), "change": "Created."}]
    rec = {
        "id": args.id, "title": args.title, "lat": args.lat, "lon": args.lon, "claimed_date": args.claimed_date,
        "actor_reported": args.actor_reported, "actor_verified": args.actor_verified,
        "target_category": args.target_category, "stated_target": args.stated_target,
        "observed_result": args.observed_result, "grade": args.grade, "confidence": args.confidence,
        "verification": args.verification, "before": scene(args, "before"), "after": scene(args, "after"),
        "sources": sources, "geolocation_basis": args.geolocation_basis, "nearby_civilian_objects": civs,
        "tier": args.tier, "sensitive": args.sensitive, "revisions": revisions,
    }
    for k in ("region", "reviewed_date", "analyst", "notes"):
        if getattr(args, k):
            rec[k] = getattr(args, k)
    return rec


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="Append a validated incident record.",
                                 formatter_class=argparse.RawDescriptionHelpFormatter, epilog=__doc__.split("\n\n", 1)[1])
    ap.add_argument("--file", type=Path, default=TOOL / "data" / "incidents.json")
    ap.add_argument("--from-json", type=Path, help="read the whole record from a JSON file")
    ap.add_argument("--dry-run", action="store_true", help="check and print the record without writing")
    ap.add_argument("--id"); ap.add_argument("--title")
    ap.add_argument("--lat", type=float); ap.add_argument("--lon", type=float)
    ap.add_argument("--claimed-date")
    ap.add_argument("--actor-reported"); ap.add_argument("--actor-verified", default=None)
    ap.add_argument("--target-category"); ap.add_argument("--stated-target"); ap.add_argument("--observed-result")
    ap.add_argument("--grade", choices=GRADES)
    ap.add_argument("--confidence", choices=["low", "medium", "high"])
    ap.add_argument("--verification", choices=["verified", "pending", "unverified", "retracted"])
    for side in ("before", "after"):
        ap.add_argument(f"--{side}-date"); ap.add_argument(f"--{side}-scene-id")
        ap.add_argument(f"--{side}-image-url"); ap.add_argument(f"--{side}-sensor")
    ap.add_argument("--source", action="append", default=[])
    ap.add_argument("--geolocation-basis")
    ap.add_argument("--civ", action="append", default=[])
    ap.add_argument("--tier", choices=["public", "internal"])
    ap.add_argument("--sensitive", type=yes_no)
    ap.add_argument("--revision", action="append", default=[])
    ap.add_argument("--region"); ap.add_argument("--reviewed-date"); ap.add_argument("--analyst"); ap.add_argument("--notes")
    args = ap.parse_args(argv)

    rec = json.loads(args.from_json.read_text(encoding="utf-8")) if args.from_json else record_from_args(args)
    data = json.loads(args.file.read_text(encoding="utf-8"))
    if any(r.get("id") == rec.get("id") for r in data.get("incidents", [])):
        raise SystemExit(f"id {rec.get('id')!r} is already in {args.file}")
    data["incidents"].append(rec)
    errors, warnings = validate_data(data, str(args.file))
    for w in warnings:
        print(f"warning: {w}")
    if errors:
        print(f"Not written. {len(errors)} error(s):")
        for e in errors:
            print(f"  {e}")
        return 1
    if args.dry_run:
        print(json.dumps(rec, indent=2, ensure_ascii=False))
        print("Dry run: record passes; nothing written.")
        return 0
    data["updated"] = dt.date.today().isoformat()
    fd, tmp = tempfile.mkstemp(dir=args.file.parent, suffix=".tmp")
    with os.fdopen(fd, "w", encoding="utf-8") as f:
        f.write(json.dumps(data, indent=2, ensure_ascii=False) + "\n")
    os.replace(tmp, args.file)
    print(f"Added {rec['id']} to {args.file} ({len(data['incidents'])} records).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
