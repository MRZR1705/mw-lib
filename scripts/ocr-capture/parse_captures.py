#!/usr/bin/env python3
"""
Parse cropped Modern Warships Specialization screenshots into project JSON format.

Uses 2x upscaled Right Detail Column + 3x upscaled Value Strip with y-coordinate alignment
so stat labels (including 2-line labels like 'Missile Decoy Capacity') pair accurately
with right-aligned values (+7%, +1, +2, -15%, etc.).

Usage:
  python scripts/ocr-capture/parse_captures.py
  python scripts/ocr-capture/parse_captures.py --merge
"""

import json
import re
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from rapidocr_onnxruntime import RapidOCR

DIR = Path(__file__).resolve().parent
CAPTURES_DIR = DIR / "captures"
ROOT_DIR = DIR.parent.parent
DATA_DIR = ROOT_DIR / "src" / "data"

SHIP_SUBTITLES = {
    "Stormtrooper": "Improved mobility and combat survivability.",
    "Navigator": "Improved situational awareness and reduced risk of detection.",
    "Raider": "Sudden attacks and rapid repositioning.",
    "Hunter": "Stealthy target pursuit and improved mobility.",
}

WEAPON_SUBTITLES = {
    "Swift": "Rapid strikes at maximum range.",
    "Tactical": "Sudden strikes and relentless pressure on the enemy.",
    "Assault": "Devastating strikes that break through enemy defenses.",
}

VALUE_RE = re.compile(r"^[+-]?\s*\d+\s*%?$")

# Canonical display names for OCR-joined words
LABEL_CLEANUPS = [
    (re.compile(r"(?i)electronic\s*warfare"), "Electronic Warfare"),
    (re.compile(r"(?i)ammunition\s*reserve"), "Ammunition Reserve"),
    (re.compile(r"(?i)missile\s*decoy"), "Missile Decoy"),
    (re.compile(r"(?i)repair\s*kit"), "Repair Kit"),
    (re.compile(r"(?i)view\s*range"), "View Range"),
    (re.compile(r"(?i)recon\s*data"), "Recon Data"),
    (re.compile(r"(?i)aerial\s*visibility"), "Aerial Visibility"),
    (re.compile(r"(?i)surface\s*visibility"), "Surface Visibility"),
    (re.compile(r"(?i)underwater\s*visibility"), "Underwater Visibility"),
    (re.compile(r"(?i)movement\s*penalty"), "Movement Penalty"),
    (re.compile(r"(?i)initial\s*speed"), "Initial Speed"),
    (re.compile(r"(?i)max(?:imum)?\s*speed"), "Maximum Speed"),
    (re.compile(r"(?i)accel(?:eration)?\s*time"), "Acceleration Time"),
    (re.compile(r"(?i)firing\s*penalty"), "Firing Penalty"),
    (re.compile(r"(?i)target\s*acquisition(?:\s*time)?"), "Target Acquisition Time"),
    (re.compile(r"(?i)([a-z])capacity\b"), r"\1 Capacity"),
    (re.compile(r",?\s*(?:knots?|km|sec|s)\b", re.I), ""),
    (re.compile(r",\s*$"), ""),
]


def normalize_id(s: str) -> str:
    return re.sub(r"[^a-z0-9]", "", s.lower())


def match_canonical_key(raw_name: str, items_json_path: Path) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", raw_name.lower()).strip("-")
    if not items_json_path.exists():
        return slug

    with open(items_json_path, "r", encoding="utf-8") as f:
        items = json.load(f)

    norm_target = normalize_id(raw_name)
    for item in items:
        item_name = item.get("name", "")
        item_id = item.get("id", "")
        if normalize_id(item_name) == norm_target or normalize_id(item_id).startswith(norm_target):
            return re.sub(r"-[a-z0-9]{8}$", "", item_id)
    return slug


def clean_stat_label(raw: str) -> str:
    s = re.sub(r"\s+", " ", raw).strip()
    for pat, repl in LABEL_CLEANUPS:
        s = pat.sub(repl, s)
    return re.sub(r"\s+", " ", s).strip()


def map_stat_key(label: str, is_pct: bool, is_weapon: bool) -> str | None:
    low = label.lower()
    if not is_pct or "capacity" in low:
        if "electronic warfare" in low or "ew" in low:
            return "ewFlat"
        if "decoy" in low or "flare" in low:
            return "decoyFlat"
        if "ammo" in low or "ammunition" in low:
            return "ammoFlat"
        if "repair" in low:
            return "repairFlat"
        return None

    if is_weapon:
        if "initial speed" in low:
            return "initialSpeed"
        if "max" in low and "speed" in low:
            return "maxSpeed"
        if "accel" in low:
            return "accelTime"
        if "firing penalty" in low:
            return "firingPenalty"
        if "target acquisition" in low or "lock" in low:
            return "targetAcquisition"
        if "reload" in low:
            return "reload"
        if "range" in low:
            return "range"
        if "durability" in low or "health" in low:
            return "hp"
        if "ammo" in low:
            return "ammo"
        if "damage" in low or "dmg" in low:
            return "dmg"
    else:
        if "maneuver" in low:
            return "maneuver"
        if "view range" in low or "radar" in low:
            return "viewRange"
        if "durability" in low or "health" in low:
            return "hp"
        if "speed" in low:
            return "speed"
        if "recon" in low:
            return "reconData"
        if "aerial visibility" in low:
            return "aerialVisibility"
        if "surface visibility" in low:
            return "surfaceVisibility"
        if "underwater visibility" in low:
            return "underwaterVisibility"
        if "movement penalty" in low:
            return "movementPenalty"
    return None


def ocr_boxes(ocr: RapidOCR, img: Image.Image, scale: int = 1):
    if scale > 1:
        img = img.resize((img.width * scale, img.height * scale), Image.Resampling.BICUBIC)
    res, _ = ocr(np.array(img))
    items = []
    for box, txt, conf in res or []:
        xs = [p[0] / scale for p in box]
        ys = [p[1] / scale for p in box]
        items.append({
            "x1": min(xs),
            "x2": max(xs),
            "y1": min(ys),
            "y2": max(ys),
            "yc": (min(ys) + max(ys)) / 2.0,
            "text": txt.strip(),
        })
    return items


def parse_single_crop(ocr: RapidOCR, crop_path: Path) -> dict | None:
    img = Image.open(crop_path).convert("RGB")
    w, h = img.size

    # Right Detail Column starts at ~66% of crop width
    detail_x0 = int(w * 0.66)
    detail_img = img.crop((detail_x0, 0, w, h))
    dw, dh = detail_img.size

    detail_items = ocr_boxes(ocr, detail_img, scale=2)
    if not detail_items:
        return None

    # 3x upscaled right-edge value strip (rightmost 26% of detail column)
    val_x0 = int(dw * 0.74)
    val_strip = detail_img.crop((val_x0, 0, dw, dh))
    val_items_3x = ocr_boxes(ocr, val_strip, scale=3)
    for it in val_items_3x:
        it["x1"] += val_x0
        it["x2"] += val_x0

    # Find section header y-positions early so we can also scan Role/Elite value strips tightly
    y_skill = None
    y_role = None
    y_elite = None
    for it in detail_items:
        low = it["text"].lower().replace(" ", "")
        if "skillbonus" in low and y_skill is None:
            y_skill = it["yc"]
        elif "rolebonus" in low and y_role is None:
            y_role = it["yc"]
        elif "elitebonus" in low and y_elite is None:
            y_elite = it["yc"]

    if y_skill is None:
        return None

    # Focused per-section 3x value strip passes (prevents missing narrow +1/+2 on tall strips)
    sec_val_items = []
    if y_role is not None:
        ry1 = max(0, int(y_role + 10))
        ry2 = int(y_elite - 4) if y_elite is not None else dh
        if ry2 > ry1 + 20:
            r_strip = detail_img.crop((val_x0, ry1, dw, ry2))
            for it in ocr_boxes(ocr, r_strip, scale=3):
                it["x1"] += val_x0
                it["x2"] += val_x0
                it["y1"] += ry1
                it["y2"] += ry1
                it["yc"] += ry1
                sec_val_items.append(it)
    if y_elite is not None:
        ey1 = max(0, int(y_elite + 10))
        if dh > ey1 + 20:
            e_strip = detail_img.crop((val_x0, ey1, dw, dh))
            for it in ocr_boxes(ocr, e_strip, scale=3):
                it["x1"] += val_x0
                it["x2"] += val_x0
                it["y1"] += ey1
                it["y2"] += ey1
                it["yc"] += ey1
                sec_val_items.append(it)

    # Combine value tokens from all passes, deduplicating by y-center
    val_tokens = []
    for it in sec_val_items + val_items_3x + detail_items:
        txt = it["text"].replace(" ", "")
        if it["x1"] >= dw * 0.70 and VALUE_RE.match(txt):
            if not any(abs(v["yc"] - it["yc"]) < 14 for v in val_tokens):
                val_tokens.append({**it, "text": txt})
    val_tokens.sort(key=lambda v: v["yc"])

    # Identify branch name (top of detail column) and tier (near Skill Bonuses)
    all_text_low = " ".join(it["text"] for it in detail_items).lower()
    is_weapon = any(b.lower() in all_text_low for b in WEAPON_SUBTITLES)
    branch_names = list(WEAPON_SUBTITLES.keys()) if is_weapon else list(SHIP_SUBTITLES.keys())

    branch_name = None
    for it in detail_items:
        if it["yc"] < dh * 0.12:
            for b in branch_names:
                if b.lower() in it["text"].lower():
                    branch_name = b
                    break
        if branch_name:
            break

    tier = None
    for it in detail_items:
        m = re.match(r"^(T[123])$", it["text"].strip(), re.I)
        if m:
            tier = m.group(1).lower()
            break

    # Collect label lines (left side of detail column, below section headers)
    labels_by_sec: dict[str, list[dict]] = {"skill": [], "role": [], "elite": []}
    for it in sorted(detail_items, key=lambda x: x["yc"]):
        if it["x1"] >= dw * 0.65:
            continue
        low = it["text"].lower().replace(" ", "")
        if any(hdr in low for hdr in ("skillbonus", "rolebonus", "elitebonus")):
            continue
        yc = it["yc"]
        if y_elite is not None and yc > y_elite + 8:
            sec = "elite"
        elif y_role is not None and yc > y_role + 8:
            sec = "role"
        elif yc > y_skill + 8:
            sec = "skill"
        else:
            continue
        labels_by_sec[sec].append(it)

    # Merge multi-line labels (e.g. 'Missile Decoy' + 'Capacity') and pair with values
    def build_section_node(sec_labels: list[dict]) -> dict:
        if not sec_labels:
            return {"desc": ""}

        # Group lines into stat entries: a new entry starts if there's a value aligned
        # with the previous group OR vertical gap > 28px
        groups: list[dict] = []
        for lbl in sec_labels:
            if not groups:
                groups.append({"parts": [lbl["text"]], "y1": lbl["y1"], "y2": lbl["y2"]})
                continue
            prev = groups[-1]
            lbl_low = lbl["text"].strip().lower()
            is_cont = any(lbl_low.startswith(w) for w in ("capacity", "visibility", "survivability", "penalty"))
            prev_has_val = any(prev["y1"] - 12 <= v["yc"] <= prev["y2"] + 12 for v in val_tokens)
            gap = lbl["y1"] - prev["y2"]
            if is_cont or (not prev_has_val and gap < 22):
                prev["parts"].append(lbl["text"])
                prev["y2"] = lbl["y2"]
            else:
                groups.append({"parts": [lbl["text"]], "y1": lbl["y1"], "y2": lbl["y2"]})

        desc_parts = []
        node: dict = {}
        used_vals: set[int] = set()
        for g in groups:
            label_clean = clean_stat_label(" ".join(g["parts"]))
            candidates = [
                (idx, v)
                for idx, v in enumerate(val_tokens)
                if idx not in used_vals and g["y1"] - 18 <= v["yc"] <= g["y2"] + 18
            ]
            if not candidates:
                continue
            yc_mid = (g["y1"] + g["y2"]) / 2.0
            best_idx, best_val = min(candidates, key=lambda iv: abs(iv[1]["yc"] - yc_mid))
            used_vals.add(best_idx)
            val_str = best_val["text"]
            is_pct = val_str.endswith("%")
            num = int(re.sub(r"[^0-9+-]", "", val_str))
            sign_str = f"+{num}" if num > 0 else str(num)
            formatted_val = f"{sign_str}%" if is_pct else sign_str
            desc_parts.append(f"{formatted_val} {label_clean}")

            key = map_stat_key(label_clean, is_pct, is_weapon)
            if key:
                node[key] = num

        return {"desc": ", ".join(desc_parts), **node}

    return {
        "is_weapon": is_weapon,
        "branch": branch_name,
        "tier": tier,
        "skill": build_section_node(labels_by_sec["skill"]),
        "role": build_section_node(labels_by_sec["role"]),
        "elite": build_section_node(labels_by_sec["elite"]),
    }


def parse_item_folder(ocr: RapidOCR, folder: Path) -> tuple[str, str, dict] | None:
    crops = sorted(folder.glob("crop_*.png"))
    if not crops:
        return None

    parsed_crops = []
    for crop_path in crops:
        res = parse_single_crop(ocr, crop_path)
        if res:
            parsed_crops.append(res)

    if not parsed_crops:
        return None

    is_weapon = parsed_crops[0]["is_weapon"]
    meta_path = folder / "meta.json"
    raw_name = folder.name
    if meta_path.exists():
        try:
            meta = json.loads(meta_path.read_text(encoding="utf-8"))
            raw_name = meta.get("detected_title") or folder.name
        except Exception:
            pass

    target_json = DATA_DIR / ("weapons.json" if is_weapon else "ships.json")
    item_key = match_canonical_key(raw_name, target_json)

    subtitles = WEAPON_SUBTITLES if is_weapon else SHIP_SUBTITLES
    branch_map: dict[str, dict] = {
        b: {
            "name": b,
            "subtitle": subtitles[b],
            "role": {"desc": ""},
            "t1": {"desc": ""},
            "t2": {"desc": ""},
            "t3": {"desc": ""},
        }
        for b in subtitles
    }

    elite_node = {"desc": ""}
    for pc in parsed_crops:
        if pc["elite"].get("desc") and not elite_node.get("desc"):
            elite_node = pc["elite"]
        b = pc["branch"]
        t = pc["tier"]
        if b in branch_map:
            if len(pc["role"]) > len(branch_map[b]["role"]):
                branch_map[b]["role"] = pc["role"]
            if t in ("t1", "t2", "t3") and pc["skill"].get("desc"):
                branch_map[b][t] = pc["skill"]

    spec_obj = {
        "elite": elite_node,
        "branches": list(branch_map.values()),
    }
    return ("weapon" if is_weapon else "ship", item_key, spec_obj)


def merge_into(target_path: Path, new_data: dict):
    if not new_data:
        return
    existing = {}
    if target_path.exists():
        existing = json.loads(target_path.read_text(encoding="utf-8"))
    existing.update(new_data)
    target_path.write_text(json.dumps(existing, indent=4, ensure_ascii=False), encoding="utf-8")
    print(f"[MERGED] Updated {target_path.name} (total keys: {len(existing)})")


def main():
    do_merge = "--merge" in sys.argv
    if not CAPTURES_DIR.exists():
        print(f"No captures directory found at {CAPTURES_DIR}. Run capture.py first.")
        return

    folders = [p for p in sorted(CAPTURES_DIR.iterdir()) if p.is_dir()]
    if not folders:
        print(f"No item folders found in {CAPTURES_DIR}.")
        return

    ocr = RapidOCR()
    parsed_ships: dict = {}
    parsed_weapons: dict = {}

    for folder in folders:
        res = parse_item_folder(ocr, folder)
        if not res:
            print(f"[SKIP] {folder.name} (no crop_*.png or OCR text)")
            continue
        kind, key, spec_obj = res
        if kind == "ship":
            parsed_ships[key] = spec_obj
        else:
            parsed_weapons[key] = spec_obj
        print(f"[PARSED] {kind.upper()} -> {key}")

    (DIR / "parsed-ships.json").write_text(
        json.dumps(parsed_ships, indent=4, ensure_ascii=False), encoding="utf-8"
    )
    (DIR / "parsed-weapons.json").write_text(
        json.dumps(parsed_weapons, indent=4, ensure_ascii=False), encoding="utf-8"
    )
    print(f"\nSaved {len(parsed_ships)} ships -> scripts/ocr-capture/parsed-ships.json")
    print(f"Saved {len(parsed_weapons)} weapons -> scripts/ocr-capture/parsed-weapons.json")

    if do_merge:
        merge_into(DATA_DIR / "ship-specializations.json", parsed_ships)
        merge_into(DATA_DIR / "weapon-specializations.json", parsed_weapons)


if __name__ == "__main__":
    main()
