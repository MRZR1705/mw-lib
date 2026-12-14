#!/usr/bin/env python3
"""
Build src/data/ship-specializations.json from src/data/ships.json + 9 OCR-verified samples.

Rules:
1. Exact OCR entries (scripts/ocr-capture/parsed-ships.json) are always used verbatim.
2. Elite bonus is derived strictly from each ship's real consumables in ships.json:
   - 1 special consumable  -> +2 capacity
   - 2 special consumables -> +1 capacity each
   - 0 or >2 consumables   -> ambiguous -> flagged for manual OCR (not guessed)
3. Cruisers (other than OCR-verified samples) are NOT auto-filled because Cruisers
   have multiple distinct branch layouts (e.g. cn-project-cg90 vs rf-tark-pyotr-velikiy).
4. Saves an audit report to scripts/ocr-capture/ship-spec-audit.json.
"""

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SHIPS_PATH = ROOT / "src" / "data" / "ships.json"
PARSED_PATH = Path(__file__).resolve().parent / "parsed-ships.json"
OUT_PATH = ROOT / "src" / "data" / "ship-specializations.json"
AUDIT_PATH = Path(__file__).resolve().parent / "ship-spec-audit.json"

CONSUMABLE_SPEC_MAP = {
    "electronicWarfare": ("Electronic Warfare Capacity", "ewFlat"),
    "smoke": ("Smoke Bomb Capacity", "smokeFlat"),
    "engineBoost": ("Engine Boost Capacity", "engineBoostFlat"),
    "oxygenReserve": ("Oxygen Reserve Capacity", "oxygenFlat"),
}

# Ordered consistently with in-game Elite display
CONSUMABLE_ORDER = ["engineBoost", "electronicWarfare", "smoke", "oxygenReserve"]

CLASS_TEMPLATES = {
    "Destroyer": "uss-zumwalt-ddg-1000",
    "Frigate": "f126",
    "Submarine": "fs-le-triomphant",
    "Battleship": "uss-iowa-bb-61",
    "Aircraft Carrier": "uss-enterprise-cvn-80",
}


def strip_hash(ship_id: str) -> str:
    return re.sub(r"-[a-z0-9]{8}$", "", ship_id)


def build_elite_from_consumables(consumables: dict) -> dict | None:
    active = [k for k in CONSUMABLE_ORDER if (consumables.get(k) or 0) > 0]
    if len(active) == 1:
        label, key = CONSUMABLE_SPEC_MAP[active[0]]
        return {"desc": f"+2 {label}", key: 2}
    if len(active) == 2:
        (l1, k1), (l2, k2) = CONSUMABLE_SPEC_MAP[active[0]], CONSUMABLE_SPEC_MAP[active[1]]
        return {"desc": f"+1 {l1}, +1 {l2}", k1: 1, k2: 1}
    return None


def main():
    ships = json.loads(SHIPS_PATH.read_text(encoding="utf-8"))
    parsed = json.loads(PARSED_PATH.read_text(encoding="utf-8"))

    result: dict[str, dict] = {}
    # Preserve legacy uss-zumwalt alias alongside uss-zumwalt-ddg-1000
    if "uss-zumwalt-ddg-1000" in parsed:
        result["uss-zumwalt"] = parsed["uss-zumwalt-ddg-1000"]

    filled_ocr = []
    filled_template = []
    needs_manual = []

    for ship in ships:
        base_id = strip_hash(ship["id"])
        ship_class = ship.get("shipClass", "")
        tier = ship.get("tier", 3)
        cons = ship.get("stats", {}).get("base", {}).get("consumables", {})

        # 1. Exact OCR match
        if base_id in parsed:
            result[base_id] = parsed[base_id]
            filled_ocr.append({"id": base_id, "name": ship["name"], "class": ship_class, "tier": tier})
            continue

        # 2. Cruiser exception — multiple known branch layouts, do not guess
        if ship_class == "Cruiser":
            needs_manual.append({
                "id": base_id,
                "name": ship["name"],
                "class": ship_class,
                "tier": tier,
                "reason": "Cruiser has multiple branch layouts (e.g. cn-project-cg90 vs rf-tark-pyotr-velikiy)",
            })
            continue

        # 3. Tier 1 ships or ships with 0 / >2 special consumables — do not guess
        elite = build_elite_from_consumables(cons)
        if tier == 1 or elite is None or "oil-tanker" in base_id:
            reason = (
                "Tier 1 ship (no special consumables)"
                if tier == 1
                else "Special/ambiguous ship (0 or >2 special consumables)"
            )
            needs_manual.append({
                "id": base_id,
                "name": ship["name"],
                "class": ship_class,
                "tier": tier,
                "reason": reason,
            })
            continue

        # 4. Known class template + exact consumable-matched Elite
        tpl_key = CLASS_TEMPLATES.get(ship_class)
        if not tpl_key or tpl_key not in parsed:
            needs_manual.append({
                "id": base_id,
                "name": ship["name"],
                "class": ship_class,
                "tier": tier,
                "reason": f"No verified template for class {ship_class}",
            })
            continue

        result[base_id] = {
            "elite": elite,
            "branches": parsed[tpl_key]["branches"],
        }
        filled_template.append({
            "id": base_id,
            "name": ship["name"],
            "class": ship_class,
            "tier": tier,
            "elite": elite["desc"],
        })

    OUT_PATH.write_text(json.dumps(result, indent=4, ensure_ascii=False), encoding="utf-8")

    audit = {
        "total_ships_in_catalog": len(ships),
        "filled_ocr_count": len(filled_ocr),
        "filled_template_count": len(filled_template),
        "total_filled_unique_ships": len(filled_ocr) + len(filled_template),
        "needs_manual_ocr_count": len(needs_manual),
        "needs_manual_ocr": needs_manual,
    }
    AUDIT_PATH.write_text(json.dumps(audit, indent=2, ensure_ascii=False), encoding="utf-8")

    print(f"Total ships in ships.json: {len(ships)}")
    print(f"Filled from OCR samples:   {len(filled_ocr)}")
    print(f"Filled from class+cons:    {len(filled_template)}")
    print(f"Total filled ships:        {len(filled_ocr) + len(filled_template)}")
    print(f"Flagged for manual OCR:    {len(needs_manual)}")
    print(f"Saved -> {OUT_PATH}")
    print(f"Audit -> {AUDIT_PATH}")


if __name__ == "__main__":
    main()
