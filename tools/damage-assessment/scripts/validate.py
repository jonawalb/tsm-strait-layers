#!/usr/bin/env python3
"""Check Strike Damage Assessment data files against data/schema.json and the publication rules.

Standard library only. Checks the JSON Schema keywords the schema uses (type, required, properties,
additionalProperties, items, enum, minimum, maximum, minLength, minItems, pattern, format: date, $ref) and
then the rules a schema cannot express:

  * ids are unique
  * a record marked verified has at least 2 independent public sources (different publishers)
  * dates are real ISO dates (YYYY-MM-DD) and none is in the future (publication is after the fact only)
  * before image date <= claimed date <= after image date
  * no forward-looking or targeting fields anywhere (planned, future, aim point, next target ...)
  * a synthetic file holds only synthetic records; a real file holds none
  * relative image paths point at files that exist (warning only)

Usage:
    python3 scripts/validate.py                       # data/incidents.json and data/demo.json
    python3 scripts/validate.py data/incidents.json
    python3 scripts/validate.py data/incidents.json --public-copy /tmp/public.json

--public-copy writes a copy fit for a public host: internal records and fields removed, sensitive locations
rounded to 0.1 degree and their imagery links dropped. The page applies the same rules in public view, but a
static site serves the raw JSON to anyone, so internal material must never be in a published data file.

Exit code 0 when every file passes, 1 when any has errors.
"""
from __future__ import annotations

import argparse
import copy
import datetime as dt
import json
import re
import sys
from pathlib import Path

TOOL = Path(__file__).resolve().parent.parent
SCHEMA_PATH = TOOL / "data" / "schema.json"
DEFAULT_FILES = [TOOL / "data" / "incidents.json", TOOL / "data" / "demo.json"]
# Field-name words that would turn a record into forward-looking or targeting material. Matched per word
# (split on _ - and camelCase), so "claimed_date" does not trip "aim".
FORBIDDEN_WORDS = {"plan", "planned", "planning", "future", "upcoming", "aim", "aimpoint", "next", "forecast",
                   "predicted", "prediction", "recommended", "recommendation", "candidate", "targetlist", "strikelist"}
TYPES = {"object": dict, "array": list, "string": str, "boolean": bool, "null": type(None)}
INTERNAL_ONLY_FIELDS = ("analyst", "notes")


def load_schema() -> dict:
    return json.loads(SCHEMA_PATH.read_text(encoding="utf-8"))


def type_ok(value, name: str) -> bool:
    if name == "integer":
        return isinstance(value, int) and not isinstance(value, bool)
    if name == "number":
        return isinstance(value, (int, float)) and not isinstance(value, bool)
    return isinstance(value, TYPES[name])


def iso_date(s) -> dt.date | None:
    if not isinstance(s, str) or not re.fullmatch(r"\d{4}-\d{2}-\d{2}", s):
        return None
    try:
        return dt.date.fromisoformat(s)
    except ValueError:
        return None


def check_schema(value, schema: dict, root: dict, path: str, errors: list[str]) -> None:
    """Walk value against the subset of JSON Schema used in data/schema.json."""
    if "$ref" in schema:
        node = root
        for part in schema["$ref"].lstrip("#/").split("/"):
            node = node[part]
        schema = node
    types = schema.get("type")
    if types:
        names = types if isinstance(types, list) else [types]
        if not any(type_ok(value, n) for n in names):
            errors.append(f"{path}: expected {' or '.join(names)}, got {type(value).__name__}")
            return
    if "enum" in schema and value not in schema["enum"]:
        errors.append(f"{path}: {value!r} is not one of {schema['enum']}")
    if isinstance(value, (int, float)) and not isinstance(value, bool):
        if "minimum" in schema and value < schema["minimum"]:
            errors.append(f"{path}: {value} is below {schema['minimum']}")
        if "maximum" in schema and value > schema["maximum"]:
            errors.append(f"{path}: {value} is above {schema['maximum']}")
    if isinstance(value, str):
        if len(value) < schema.get("minLength", 0):
            errors.append(f"{path}: must not be empty")
        if "pattern" in schema and not re.search(schema["pattern"], value):
            errors.append(f"{path}: {value!r} does not match {schema['pattern']}")
        if schema.get("format") == "date" and iso_date(value) is None:
            errors.append(f"{path}: {value!r} is not a real ISO date (YYYY-MM-DD)")
    if isinstance(value, dict):
        for key in schema.get("required", []):
            if key not in value:
                errors.append(f"{path}: missing required field '{key}'")
        props = schema.get("properties", {})
        for key, sub in value.items():
            if key in props:
                check_schema(sub, props[key], root, f"{path}.{key}", errors)
            elif schema.get("additionalProperties") is False:
                errors.append(f"{path}: unknown field '{key}'")
    if isinstance(value, list):
        if len(value) < schema.get("minItems", 0):
            errors.append(f"{path}: needs at least {schema['minItems']} item(s)")
        if "items" in schema:
            for i, item in enumerate(value):
                check_schema(item, schema["items"], root, f"{path}[{i}]", errors)


def walk_keys(value, path: str):
    if isinstance(value, dict):
        for k, v in value.items():
            yield f"{path}.{k}", k
            yield from walk_keys(v, f"{path}.{k}")
    elif isinstance(value, list):
        for i, v in enumerate(value):
            yield from walk_keys(v, f"{path}[{i}]")


def public_sources(rec: dict) -> list[dict]:
    return [s for s in rec.get("sources", []) if isinstance(s, dict) and s.get("tier", "public") != "internal"]


def independent_count(sources: list[dict]) -> int:
    return len({str(s.get("publisher", "")).strip().lower() for s in sources if s.get("publisher")})


def check_rules(data: dict, path_hint: str, today: dt.date) -> tuple[list[str], list[str]]:
    errors: list[str] = []
    warnings: list[str] = []
    for p, k in walk_keys(data, "$"):
        words = set(re.sub(r"([a-z])([A-Z])", r"\1_\2", k).lower().replace("-", "_").split("_"))
        if words & FORBIDDEN_WORDS or "target_list" in k.lower():
            errors.append(f"{p}: field name '{k}' is not allowed (no forward-looking or targeting fields)")
    incidents = data.get("incidents") if isinstance(data.get("incidents"), list) else []
    file_synthetic = data.get("synthetic") is True
    is_demo_name = Path(path_hint).name.startswith("demo")
    if is_demo_name and not file_synthetic:
        errors.append("$: a demo file must set \"synthetic\": true at the top level")
    seen: set[str] = set()
    for i, rec in enumerate(incidents):
        if not isinstance(rec, dict):
            continue
        p = f"$.incidents[{i}]({rec.get('id', '?')})"
        rid = rec.get("id")
        if rid in seen:
            errors.append(f"{p}: duplicate id '{rid}'")
        seen.add(rid)
        if file_synthetic and rec.get("synthetic") is not True:
            errors.append(f"{p}: every record in a synthetic file must have \"synthetic\": true")
        if not file_synthetic and rec.get("synthetic"):
            errors.append(f"{p}: synthetic records belong in demo.json, not in a real data file")
        if rec.get("verification") == "verified":
            n = independent_count(public_sources(rec))
            if n < 2:
                errors.append(f"{p}: verified needs at least 2 independent public sources (different publishers); has {n}")
        claimed = iso_date(rec.get("claimed_date"))
        before = iso_date((rec.get("before") or {}).get("date"))
        after = iso_date((rec.get("after") or {}).get("date"))
        if claimed and before and before > claimed:
            errors.append(f"{p}: before image ({before}) is later than the claimed date ({claimed})")
        if claimed and after and after < claimed:
            errors.append(f"{p}: after image ({after}) is earlier than the claimed date ({claimed})")
        dates = [("claimed_date", claimed), ("before.date", before), ("after.date", after),
                 ("reviewed_date", iso_date(rec.get("reviewed_date")))]
        dates += [(f"sources[{j}].date", iso_date(s.get("date"))) for j, s in enumerate(rec.get("sources") or []) if isinstance(s, dict)]
        dates += [(f"revisions[{j}].date", iso_date(r.get("date"))) for j, r in enumerate(rec.get("revisions") or []) if isinstance(r, dict)]
        for name, d in dates:
            if d and d > today:
                errors.append(f"{p}.{name}: {d} is in the future (publication is after the fact only)")
        for side in ("before", "after"):
            url = (rec.get(side) or {}).get("image_url")
            if not url:
                warnings.append(f"{p}.{side}: no image_url; the page will show a placeholder")
            elif not re.match(r"^https?://", url):
                if url.startswith("/") or ".." in url.split("/"):
                    errors.append(f"{p}.{side}.image_url: relative paths must stay inside the tool folder")
                elif not (TOOL / url).exists():
                    warnings.append(f"{p}.{side}.image_url: {url} not found under {TOOL.name}/")
        if rec.get("verification") == "verified" and rec.get("tier") == "internal":
            warnings.append(f"{p}: verified but tier internal, so it stays out of the public view")
    return errors, warnings


def validate_data(data, path_hint: str = "data.json", today: dt.date | None = None) -> tuple[list[str], list[str]]:
    today = today or dt.date.today()
    schema = load_schema()
    errors: list[str] = []
    check_schema(data, schema, schema, "$", errors)
    if not isinstance(data, dict):
        return errors, []
    rule_errors, warnings = check_rules(data, path_hint, today)
    return errors + rule_errors, warnings


def public_copy(data: dict) -> dict:
    """The data a public host may carry: verified public records, public fields, sensitive sites rounded."""
    out = copy.deepcopy(data)
    keep = []
    for rec in out.get("incidents", []):
        if rec.get("tier") == "internal" or rec.get("verification") != "verified":
            continue
        if independent_count(public_sources(rec)) < 2:
            continue
        for f in INTERNAL_ONLY_FIELDS:
            rec.pop(f, None)
        for key in ("sources", "nearby_civilian_objects"):
            rec[key] = [x for x in rec.get(key, []) if x.get("tier", "public") != "internal"]
        for r in rec.get("revisions", []):
            r.pop("by", None)
        if rec.get("sensitive"):
            rec["lat"], rec["lon"] = round(rec["lat"], 1), round(rec["lon"], 1)
            for side in ("before", "after"):
                rec[side]["image_url"] = None
            rec["nearby_civilian_objects"] = []
        keep.append(rec)
    out["incidents"] = keep
    return out


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("files", nargs="*", type=Path, help="data files (default: data/incidents.json and data/demo.json)")
    ap.add_argument("--public-copy", type=Path, metavar="OUT", help="write a public-safe copy of the (single) file to OUT")
    args = ap.parse_args(argv)
    files = args.files or DEFAULT_FILES
    if args.public_copy and len(files) != 1:
        ap.error("--public-copy takes exactly one input file")
    failed = False
    for f in files:
        try:
            data = json.loads(f.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError) as e:
            print(f"FAIL {f}: {e}")
            failed = True
            continue
        errors, warnings = validate_data(data, str(f))
        n = len(data.get("incidents", [])) if isinstance(data, dict) else 0
        print(f"{'FAIL' if errors else 'OK  '} {f} ({n} record{'s' if n != 1 else ''}, {len(errors)} error(s), {len(warnings)} warning(s))")
        for e in errors:
            print(f"  error: {e}")
        for w in warnings:
            print(f"  warning: {w}")
        failed = failed or bool(errors)
        if args.public_copy and not errors:
            args.public_copy.write_text(json.dumps(public_copy(data), indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
            print(f"wrote public copy to {args.public_copy}")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
