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
from PIL import Image, ImageEnhance, ImageFilter, ImageOps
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
    "Scout": "Stealthy movement in battle with improved situational awareness.",
    "Ghost": "Stealthy movement and high mobility in battle.",
    "Citadel": "Increased survivability under enemy fire.",
    "Phoenix": "Enhanced recovery of survivability in battle.",
}

WEAPON_SUBTITLES = {
    "Swift": "Rapid strikes at maximum range.",
    "Tactical": "Sudden strikes and relentless pressure on the enemy.",
    "Assault": "Devastating strikes that break through enemy defenses.",
}

NEGATIVE_DOMAIN_BRANCHES = {"navigator", "raider", "hunter", "scout", "ghost"}
ALWAYS_NEGATIVE_KEYS = {
    "aerialVisibility",
    "surfaceVisibility",
    "underwaterVisibility",
    "movementPenalty",
}

VALUE_RE = re.compile(r"^[+-]?\s*\d+\s*%?$")

# Canonical display names for OCR-joined words
LABEL_CLEANUPS = [
    (re.compile(r"(?i)electronic\s*warfare"), "Electronic Warfare"),
    (re.compile(r"(?i)ammunition\s*reserve"), "Ammunition Reserve"),
    (re.compile(r"(?i)missile\s*decoy"), "Missile Decoy"),
    (re.compile(r"(?i)repair\s*kit"), "Repair Kit"),
    (re.compile(r"(?i)engine\s*boost"), "Engine Boost"),
    (re.compile(r"(?i)oxygen\s*reserve"), "Oxygen Reserve"),
    (re.compile(r"(?i)smoke\s*bomb"), "Smoke Bomb"),
    (re.compile(r"(?i)durability\s*recovery"), "Durability Recovery"),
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


SHIP_KEY_ALIASES = {
    "fgs-f126-0": "f126",
    "fgs-f126": "f126",
    "kpn-choe-hyona": "kpn-choe-hyon",
    "rftarkpyotr-velkiy": "rf-tark-pyotr-velikiy",
    "rftarkpyotrvelkiy": "rf-tark-pyotr-velikiy",
    "rf-tark-pyotr-velkiy": "rf-tark-pyotr-velikiy",
    "uss-lowa-bb-61": "uss-iowa-bb-61",
    "uss-lowa": "uss-iowa-bb-61",
}

NEW_STAT_PREFIXES = (
    "ammunition",
    "missile",
    "repair",
    "electronic",
    "engine",
    "smoke",
    "oxygen",
    "durability",
    "speed",
    "maneuver",
    "view",
    "recon",
    "aerial",
    "surface",
    "underwater",
    "movement",
)


def normalize_id(s: str) -> str:
    return re.sub(r"[^a-z0-9]", "", s.lower())


def match_canonical_key(raw_name: str, items_json_path: Path, folder_name: str = "") -> str:
    cleaned_raw = re.sub(r"[^\x00-\x7F]+", " ", raw_name).strip()
    slug = re.sub(r"[^a-z0-9]+", "-", cleaned_raw.lower()).strip("-")
    folder_slug = re.sub(r"[^a-z0-9]+", "-", folder_name.lower()).strip("-")

    for candidate in (folder_slug, slug, normalize_id(folder_name), normalize_id(cleaned_raw)):
        if candidate in SHIP_KEY_ALIASES:
            return SHIP_KEY_ALIASES[candidate]

    if not items_json_path.exists():
        return slug

    with open(items_json_path, "r", encoding="utf-8") as f:
        items = json.load(f)

    # Try exact or trailing-noise-stripped normalized match against ships.json / weapons.json
    stripped_raw = re.sub(r"[\s_-]+0+$", "", cleaned_raw).strip()
    norm_candidates = [normalize_id(cleaned_raw), normalize_id(stripped_raw)]
    if folder_name:
        norm_candidates.append(normalize_id(re.sub(r"[\s_-]+0+$", "", folder_name)))

    for norm_target in norm_candidates:
        if not norm_target:
            continue
        for item in items:
            item_name = item.get("name", "")
            item_id = item.get("id", "")
            base_id = re.sub(r"-[a-z0-9]{8}$", "", item_id)
            if normalize_id(item_name) == norm_target or normalize_id(base_id) == norm_target:
                return SHIP_KEY_ALIASES.get(base_id, base_id)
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
        if "engine boost" in low or "engineboost" in low:
            return "engineBoostFlat"
        if "oxygen" in low:
            return "oxygenFlat"
        if "smoke" in low:
            return "smokeFlat"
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
        if "durability recovery time" in low:
            return "repairRecoveryTime"
        if "durability recovery" in low:
            return "repairRecovery"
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
        if "durability recovery time" in low:
            return "repairRecoveryTime"
        if "durability recovery" in low:
            return "repairRecovery"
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
        if "durability recovery" in low:
            return "repairRecovery"
    return None


def preprocess_for_ocr(img: Image.Image, scale: int = 1) -> Image.Image:
    if scale > 1:
        img = img.resize((img.width * scale, img.height * scale), Image.Resampling.LANCZOS)
    img = ImageEnhance.Contrast(img).enhance(1.5)
    img = img.filter(ImageFilter.SHARPEN)
    return img


def ocr_boxes(ocr: RapidOCR, img: Image.Image, scale: int = 1):
    processed = preprocess_for_ocr(img, scale=scale)
    res, _ = ocr(np.array(processed))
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


def ocr_value_strip(ocr: RapidOCR, strip_img: Image.Image, scale: int = 3, adaptive: bool = False):
    border = 16
    up = strip_img.resize((strip_img.width * scale, strip_img.height * scale), Image.Resampling.LANCZOS)
    if adaptive:
        g = ImageOps.autocontrast(up.convert("L"), cutoff=1)
        arr = np.array(g, dtype=np.float32)
        thresh = max(115.0, float(arr.mean() + 0.4 * arr.std()))
        bw = np.where(arr > thresh, 255, 0).astype(np.uint8)
        proc = ImageOps.expand(Image.fromarray(bw).convert("RGB"), border=border, fill=(0, 0, 0))
    else:
        stretched = ImageOps.autocontrast(up, cutoff=1)
        stretched = ImageEnhance.Contrast(stretched).enhance(1.6)
        proc = ImageOps.expand(stretched, border=border, fill=(0, 0, 0))

    res, _ = ocr(np.array(proc))
    items = []
    for box, txt, conf in res or []:
        xs = [(p[0] - border) / scale for p in box]
        ys = [(p[1] - border) / scale for p in box]
        items.append({
            "x1": min(xs),
            "x2": max(xs),
            "y1": min(ys),
            "y2": max(ys),
            "yc": (min(ys) + max(ys)) / 2.0,
            "text": txt.strip(),
        })
    return items


def region_brightness(img: Image.Image, x0: int, y0: int, x1: int, y1: int) -> float:
    if x1 <= x0 or y1 <= y0:
        return 0.0
    patch = img.crop((x0, y0, x1, y1)).convert("L")
    arr = np.array(patch, dtype=np.float32)
    return float(np.percentile(arr, 90)) if arr.size else 0.0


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

    # Find section header y-positions early so we can scan Skill/Role/Elite value strips tightly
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

    # Focused per-section 3x value strip passes (x > 0.72 of crop width) with contrast stretching
    val_x0 = max(int(w * 0.72) - detail_x0, int(dw * 0.68))

    def scan_strip(y1: int, y2: int, adaptive: bool = False):
        if y2 <= y1 + 16:
            return []
        strip = detail_img.crop((val_x0, y1, dw, y2))
        out = []
        for it in ocr_value_strip(ocr, strip, scale=4 if adaptive else 3, adaptive=adaptive):
            it["x1"] += val_x0
            it["x2"] += val_x0
            it["y1"] += y1
            it["y2"] += y1
            it["yc"] += y1
            out.append(it)
        return out

    sy1 = max(0, int(y_skill + 10))
    sy2 = int(y_role - 4) if y_role is not None else dh
    ry1 = max(0, int(y_role + 8)) if y_role is not None else 0
    ry2 = int(y_elite + 4) if y_elite is not None else dh
    ey1 = max(0, int(y_elite + 10)) if y_elite is not None else 0

    tier_strip_items = scan_strip(max(0, int(y_skill - 28)), min(dh, int(y_skill + 28)), adaptive=False)
    skill_val_items = scan_strip(sy1, sy2, adaptive=False)
    role_val_items = scan_strip(ry1, ry2, adaptive=False) if y_role is not None else []
    elite_val_items = scan_strip(ey1, dh, adaptive=False) if y_elite is not None else []

    # Adaptive thresholding fallback for Skill, and always run adaptive on Role so multi-line Role values (+1/+1) aren't missed
    if not any(VALUE_RE.match(it["text"].replace(" ", "")) for it in skill_val_items):
        skill_val_items.extend(scan_strip(sy1, sy2, adaptive=True))
    if y_role is not None:
        role_val_items.extend(scan_strip(ry1, ry2, adaptive=True))

    sec_val_items = skill_val_items + role_val_items + elite_val_items

    skill_brightness = region_brightness(detail_img, val_x0, sy1, dw, sy2)
    role_brightness = region_brightness(detail_img, val_x0, ry1, dw, ry2) if y_role is not None else 0.0

    # Combine value tokens from all passes, deduplicating by y-center
    val_tokens = []
    for it in sec_val_items + detail_items:
        txt = it["text"].replace(" ", "")
        if it["x1"] >= dw * 0.65 and VALUE_RE.match(txt):
            if not any(abs(v["yc"] - it["yc"]) < 14 for v in val_tokens):
                val_tokens.append({**it, "text": txt})
    val_tokens.sort(key=lambda v: v["yc"])

    # Dynamically extract branch name & subtitle from top of detail column (above Skill Bonuses)
    all_text_low = " ".join(it["text"] for it in detail_items).lower()
    is_weapon = any(b.lower() in all_text_low for b in WEAPON_SUBTITLES)
    known_subtitles = WEAPON_SUBTITLES if is_weapon else SHIP_SUBTITLES

    header_items = sorted(
        [it for it in detail_items if it["yc"] < y_skill - 8 and it["x1"] < dw * 0.85],
        key=lambda x: x["yc"],
    )
    branch_name = None
    branch_subtitle = ""
    if header_items:
        raw_branch = header_items[0]["text"].strip()
        # Normalize against known branch names (case-insensitive) or keep title-cased OCR text
        matched_known = next(
            (b for b in known_subtitles if b.lower() == raw_branch.lower() or b.lower() in raw_branch.lower()),
            None,
        )
        branch_name = matched_known or raw_branch
        if matched_known:
            branch_subtitle = known_subtitles[matched_known]
        elif len(header_items) > 1:
            branch_subtitle = re.sub(r"\s+", " ", " ".join(it["text"] for it in header_items[1:])).strip()

    tier = None
    for it in tier_strip_items + detail_items:
        clean_t = it["text"].replace(" ", "").upper()
        if clean_t in ("TI", "T1"):
            tier = "t1"
            break
        m = re.match(r"^(T[123])$", clean_t)
        if m:
            tier = m.group(1).lower()
            break
    if tier is None:
        for it in scan_strip(max(0, int(y_skill - 28)), min(dh, int(y_skill + 28)), adaptive=True):
            clean_t = it["text"].replace(" ", "").upper()
            if clean_t in ("TI", "T1"):
                tier = "t1"
                break
            m = re.match(r"^(T[123])$", clean_t)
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
            prev_last = prev["parts"][-1].strip().lower()
            is_cont = any(
                lbl_low.startswith(w)
                for w in ("capacity", "visibility", "survivability", "penalty", "time", "recovery")
            )
            starts_new_stat = prev_last.endswith("capacity") or any(
                lbl_low.startswith(p) for p in NEW_STAT_PREFIXES
            )
            prev_has_val = any(prev["y1"] - 18 <= v["yc"] <= prev["y2"] + 18 for v in val_tokens)
            gap = lbl["y1"] - prev["y2"]
            if is_cont or (not starts_new_stat and not prev_has_val and gap < 22):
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
                if idx not in used_vals and g["y1"] - 22 <= v["yc"] <= g["y2"] + 22
            ]
            if not candidates:
                # Targeted per-row 4x stretched fallback on the right value zone for missed tokens (+1/+2)
                by1 = max(0, int(g["y1"] - 10))
                by2 = min(dh, int(g["y2"] + 10))
                if by2 > by1 + 10:
                    band = detail_img.crop((val_x0, by1, dw, by2))
                    for it in ocr_value_strip(ocr, band, scale=4, adaptive=False):
                        txt = it["text"].replace(" ", "")
                        if VALUE_RE.match(txt):
                            new_tok = {
                                **it,
                                "x1": it["x1"] + val_x0,
                                "x2": it["x2"] + val_x0,
                                "y1": it["y1"] + by1,
                                "y2": it["y2"] + by1,
                                "yc": it["yc"] + by1,
                                "text": txt,
                            }
                            new_idx = len(val_tokens)
                            val_tokens.append(new_tok)
                            candidates.append((new_idx, new_tok))
            if not candidates:
                continue
            yc_mid = (g["y1"] + g["y2"]) / 2.0
            best_idx, best_val = min(candidates, key=lambda iv: abs(iv[1]["yc"] - yc_mid))
            used_vals.add(best_idx)
            val_str = best_val["text"]
            is_pct = val_str.endswith("%")
            num = int(re.sub(r"[^0-9+-]", "", val_str))
            key = map_stat_key(label_clean, is_pct, is_weapon)

            # Domain rule: visibility & movement penalty stats on Navigator/Raider/Hunter/Scout/Ghost are always negative
            if (
                not is_weapon
                and key in ALWAYS_NEGATIVE_KEYS
                and ((branch_name or "").lower() in NEGATIVE_DOMAIN_BRANCHES or num > 0)
            ):
                num = -abs(num)

            sign_str = f"+{num}" if num > 0 else str(num)
            formatted_val = f"{sign_str}%" if is_pct else sign_str
            desc_parts.append(f"{formatted_val} {label_clean}")

            if key:
                node[key] = num

        return {"desc": ", ".join(desc_parts), **node}

    return {
        "is_weapon": is_weapon,
        "branch": branch_name,
        "subtitle": branch_subtitle,
        "tier": tier,
        "skill_brightness": skill_brightness,
        "role_brightness": role_brightness,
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
    item_key = match_canonical_key(raw_name, target_json, folder_name=folder.name)

    subtitles = WEAPON_SUBTITLES if is_weapon else SHIP_SUBTITLES
    branch_crops: dict[str, list[dict]] = {}

    elite_node = {"desc": ""}
    for pc in parsed_crops:
        if len(pc["elite"]) > len(elite_node) or (pc["elite"].get("desc") and not elite_node.get("desc")):
            elite_node = pc["elite"]
        b = pc["branch"]
        if not b:
            continue
        branch_crops.setdefault(b, []).append(pc)

    branches = []
    for b, crops_for_branch in branch_crops.items():
        first_sub = next((c.get("subtitle") for c in crops_for_branch if c.get("subtitle")), "")
        branch_obj = {
            "name": b,
            "subtitle": first_sub or subtitles.get(b, ""),
            "role": {"desc": ""},
            "t1": {"desc": ""},
            "t2": {"desc": ""},
            "t3": {"desc": ""},
        }

        # Pick each tier (t1, t2, t3) from the crop where Skill is brightest/active
        used_crops: set[int] = set()
        for t_key in ("t1", "t2", "t3"):
            candidates = [
                (idx, c) for idx, c in enumerate(crops_for_branch)
                if c.get("tier") == t_key and c["skill"].get("desc")
            ]
            if candidates:
                best_idx, best = max(
                    candidates,
                    key=lambda ic: (len(ic[1]["skill"]), ic[1].get("skill_brightness", 0.0)),
                )
                branch_obj[t_key] = best["skill"]
                used_crops.add(best_idx)

        # Fallback: if a tier wasn't detected via OCR text, fill remaining tiers from unused crops in order
        remaining_crops = [
            c for idx, c in enumerate(crops_for_branch)
            if idx not in used_crops and c["skill"].get("desc")
        ]
        for t_key in ("t1", "t2", "t3"):
            if not branch_obj[t_key].get("desc") and remaining_crops:
                branch_obj[t_key] = remaining_crops.pop(0)["skill"]

        # Pick Role from the t3 crop (where Role is lit up) or fallback to brightest Role crop
        role_candidates = [c for c in crops_for_branch if c["role"].get("desc")]
        if role_candidates:
            t3_role = [c for c in role_candidates if c.get("tier") == "t3"]
            pool = t3_role if t3_role else role_candidates
            best_role = max(pool, key=lambda c: (len(c["role"]), c.get("role_brightness", 0.0)))
            branch_obj["role"] = best_role["role"]

        branches.append(branch_obj)

    spec_obj = {
        "elite": elite_node,
        "branches": branches,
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
