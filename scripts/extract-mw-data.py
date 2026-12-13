#!/usr/bin/env python3
"""
MW Command Hub — Offline Unity Data Scanner for Modern Warships
Scans:
  1. StreamingAssets/aa/catalog.json & w64/*.bundle
  2. Modern Warships_Data/resources.assets & sharedassets*.assets
  3. Checks il2cpp_data/Metadata/global-metadata.dat & GameAssembly.dll

Prints concise summaries only (no huge raw dumps) and saves scripts/extract-summary.json.
"""

import json
import os
import re
from pathlib import Path

import UnityPy

GAME_ROOT = Path(r"D:\SteamLibrary\steamapps\common\Modern Warships")
DATA_DIR = GAME_ROOT / "Modern Warships_Data"
AA_DIR = DATA_DIR / "StreamingAssets" / "aa"
W64_DIR = AA_DIR / "w64"
CATALOG_PATH = AA_DIR / "catalog.json"

OUT_SUMMARY = Path(__file__).resolve().parent / "extract-summary.json"

KEYWORDS = [
    "spec", "role", "talent", "skill", "stormtrooper", "navigator", "raider", "hunter",
    "zumwalt", "asn4g", "df-12", "df12", "tensho", "monarc",
    "loc", "lang", "english", "i18n", "config", "data", "ship", "weapon", "module",
    "missile", "cannon", "torpedo", "helicopter", "aircraft",
]

ICON_KEYWORDS = ["icon", "sprite", "thumb", "ship", "weapon", "module", "ui"]


def matches_any(text: str, kws: list[str]) -> list[str]:
    low = text.lower()
    return [k for k in kws if k in low]


def scan_catalog():
    print("\n=== 1. Scanning StreamingAssets/aa/catalog.json ===")
    if not CATALOG_PATH.exists():
        print("catalog.json NOT FOUND")
        return {"error": "not found"}

    with open(CATALOG_PATH, "r", encoding="utf-8", errors="ignore") as f:
        cat = json.load(f)

    internal_ids = cat.get("m_InternalIds", [])
    provider_ids = cat.get("m_ProviderIds", [])
    resource_types = [t.get("m_ClassName", "") for t in cat.get("m_ResourceTypes", [])]

    bundles = [x for x in internal_ids if ".bundle" in x.lower()]
    interesting_bundles = []
    icon_bundles = []

    for b in bundles:
        hits = matches_any(b, KEYWORDS)
        if hits:
            interesting_bundles.append({"path": b, "hits": hits})
        elif any(k in b.lower() for k in ICON_KEYWORDS):
            icon_bundles.append(b)

    # Also check actual files in w64/
    w64_files = list(W64_DIR.glob("*.bundle")) if W64_DIR.exists() else []
    w64_interesting = [f.name for f in w64_files if matches_any(f.name, KEYWORDS)]

    print(f"Total m_InternalIds: {len(internal_ids)}")
    print(f"Total .bundle entries in catalog: {len(bundles)}")
    print(f"Total .bundle files in w64/: {len(w64_files)}")
    print(f"Resource types ({len(resource_types)}): {resource_types[:15]}")
    print(f"Interesting bundles in catalog ({len(interesting_bundles)}):")
    for item in interesting_bundles[:25]:
        print(f"  - {item['path']}  [hits: {', '.join(item['hits'])}]")
    print(f"Icon/Sprite-related bundles in catalog: {len(icon_bundles)}")
    for b in icon_bundles[:10]:
        print(f"  - {b}")

    return {
        "total_internal_ids": len(internal_ids),
        "total_catalog_bundles": len(bundles),
        "total_w64_files": len(w64_files),
        "provider_ids": provider_ids,
        "resource_types": resource_types,
        "interesting_bundles": interesting_bundles[:50],
        "icon_bundles_count": len(icon_bundles),
        "icon_bundles_sample": icon_bundles[:15],
        "w64_interesting_names": w64_interesting[:25],
    }


def scan_unity_file(file_path: Path, max_hits: int = 30):
    hits = {"TextAsset": [], "MonoBehaviour": [], "SpriteCount": 0, "Texture2DCount": 0}
    try:
        env = UnityPy.load(str(file_path))
    except Exception as e:
        return {"error": str(e)}

    for obj in env.objects:
        t = obj.type.name
        if t == "Sprite":
            hits["SpriteCount"] += 1
            continue
        if t == "Texture2D":
            hits["Texture2DCount"] += 1
            continue
        if t not in ("TextAsset", "MonoBehaviour"):
            continue

        try:
            data = obj.read()
            name = getattr(data, "m_Name", "") or ""
            if t == "TextAsset":
                raw_bytes = getattr(data, "m_Script", b"")
                if isinstance(raw_bytes, str):
                    text_preview = raw_bytes[:500]
                    size = len(raw_bytes)
                else:
                    text_preview = bytes(raw_bytes[:500]).decode("utf-8", errors="ignore")
                    size = len(raw_bytes)

                kw_hits = matches_any(name + "\n" + text_preview, KEYWORDS)
                if kw_hits or size > 2000:
                    if len(hits["TextAsset"]) < max_hits:
                        hits["TextAsset"].append({
                            "name": name,
                            "size": size,
                            "hits": kw_hits,
                            "preview": text_preview[:160].replace("\n", " "),
                        })
            elif t == "MonoBehaviour":
                kw_hits = matches_any(name, KEYWORDS)
                if kw_hits and len(hits["MonoBehaviour"]) < max_hits:
                    tree = None
                    try:
                        tree = obj.read_typetree()
                    except Exception:
                        tree = None
                    keys = list(tree.keys())[:20] if isinstance(tree, dict) else []
                    hits["MonoBehaviour"].append({
                        "name": name,
                        "hits": kw_hits,
                        "keys": keys,
                    })
        except Exception:
            continue

    return hits


def scan_main_assets():
    print("\n=== 2. Scanning Main Assets (resources.assets & sharedassets*.assets) ===")
    targets = []
    res_file = DATA_DIR / "resources.assets"
    if res_file.exists():
        targets.append(res_file)
    for p in sorted(DATA_DIR.glob("sharedassets*.assets")):
        targets.append(p)

    results = {}
    for p in targets:
        res = scan_unity_file(p)
        ta_count = len(res.get("TextAsset", []))
        mb_count = len(res.get("MonoBehaviour", []))
        sp_count = res.get("SpriteCount", 0)
        tx_count = res.get("Texture2DCount", 0)
        if ta_count or mb_count or "error" in res:
            print(f"  {p.name}: TextAsset={ta_count}, MonoBehaviour={mb_count}, Sprite={sp_count}, Texture2D={tx_count}")
            for ta in res.get("TextAsset", [])[:5]:
                print(f"    [TextAsset] {ta['name']} ({ta['size']} chars) hits={ta['hits']} | {ta['preview'][:80]}")
            for mb in res.get("MonoBehaviour", [])[:5]:
                print(f"    [MonoBehaviour] {mb['name']} hits={mb['hits']} keys={mb['keys'][:8]}")
            results[p.name] = res
    return results


def scan_interesting_bundles(catalog_summary: dict):
    print("\n=== 3. Scanning Interesting Bundles in w64/ ===")
    bundle_results = {}
    candidates = [item["path"] for item in catalog_summary.get("interesting_bundles", [])]
    # Resolve relative paths under AA_DIR / W64_DIR
    checked = 0
    for rel in candidates[:30]:
        fname = Path(rel).name
        fpath = W64_DIR / fname
        if not fpath.exists():
            continue
        checked += 1
        res = scan_unity_file(fpath, max_hits=20)
        ta_count = len(res.get("TextAsset", []))
        mb_count = len(res.get("MonoBehaviour", []))
        sp_count = res.get("SpriteCount", 0)
        print(f"  {fname}: TextAsset={ta_count}, MonoBehaviour={mb_count}, Sprite={sp_count}")
        for ta in res.get("TextAsset", [])[:3]:
            print(f"    [TextAsset] {ta['name']} ({ta['size']} chars) hits={ta['hits']}")
        for mb in res.get("MonoBehaviour", [])[:3]:
            print(f"    [MonoBehaviour] {mb['name']} hits={mb['hits']} keys={mb['keys'][:8]}")
        bundle_results[fname] = res
    print(f"Checked {checked} matching bundles in w64/.")
    return bundle_results


def check_il2cpp():
    print("\n=== 4. Checking IL2CPP Binaries ===")
    dll = GAME_ROOT / "GameAssembly.dll"
    meta = DATA_DIR / "il2cpp_data" / "Metadata" / "global-metadata.dat"
    info = {
        "GameAssembly_exists": dll.exists(),
        "GameAssembly_size_mb": round(dll.stat().st_size / (1024 * 1024), 2) if dll.exists() else 0,
        "global_metadata_exists": meta.exists(),
        "global_metadata_size_mb": round(meta.stat().st_size / (1024 * 1024), 2) if meta.exists() else 0,
        "metadata_sample_symbols": [],
    }
    print(f"  GameAssembly.dll: exists={info['GameAssembly_exists']} ({info['GameAssembly_size_mb']} MB)")
    print(f"  global-metadata.dat: exists={info['global_metadata_exists']} ({info['global_metadata_size_mb']} MB)")

    if meta.exists():
        raw = meta.read_bytes()
        # Look for ASCII identifiers related to Ship/Weapon/Specialization
        pattern = re.compile(rb"[A-Za-z_][A-Za-z0-9_]{4,48}(?:Spec|Role|Talent|Ship|Weapon|Config|Stat)[A-Za-z0-9_]*")
        found = []
        seen = set()
        for m in pattern.finditer(raw):
            s = m.group(0).decode("ascii", errors="ignore")
            if s not in seen:
                seen.add(s)
                found.append(s)
                if len(found) >= 35:
                    break
        info["metadata_sample_symbols"] = found
        print(f"  Sample IL2CPP metadata symbols ({len(found)}): {found[:15]}")
    return info


def main():
    cat_summary = scan_catalog()
    main_assets = scan_main_assets()
    bundle_scan = scan_interesting_bundles(cat_summary)
    il2cpp_info = check_il2cpp()

    summary = {
        "catalog": cat_summary,
        "main_assets": main_assets,
        "bundles": bundle_scan,
        "il2cpp": il2cpp_info,
    }
    with open(OUT_SUMMARY, "w", encoding="utf-8") as f:
        json.dump(summary, f, indent=2, ensure_ascii=False)
    print(f"\nSaved concise summary to {OUT_SUMMARY}")


if __name__ == "__main__":
    main()
