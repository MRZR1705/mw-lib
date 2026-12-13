#!/usr/bin/env python3
"""
Background hotkey screenshot & crop utility for Modern Warships Specializations.

Hotkeys (configurable in config.json):
  F10 - Create a new item folder (auto-detects name from top-left title_box via RapidOCR,
        or uses timestamp if unreadable)
  F9  - Capture full screenshot + cropped right-side bonus panel (panel_box)
  F12 - Exit cleanly
"""

import json
import re
import time
import winsound
from datetime import datetime
from pathlib import Path

import keyboard
import mss
import numpy as np
from PIL import Image
from rapidocr_onnxruntime import RapidOCR

DIR = Path(__file__).resolve().parent
CONFIG_PATH = DIR / "config.json"
CAPTURES_DIR = DIR / "captures"


def load_config() -> dict:
    if CONFIG_PATH.exists():
        with open(CONFIG_PATH, "r", encoding="utf-8") as f:
            return json.load(f)
    return {
        "title_box": [0.03, 0.03, 0.35, 0.11],
        "panel_box": [0.62, 0.14, 0.98, 0.88],
        "hotkey_new_item": "f10",
        "hotkey_capture": "f9",
        "hotkey_exit": "f12",
    }


def slugify(text: str) -> str:
    s = text.lower().strip()
    s = re.sub(r"[^a-z0-9]+", "-", s).strip("-")
    return s[:64]


def beep_new_item():
    try:
        winsound.Beep(880, 100)
        winsound.Beep(1174, 140)
    except Exception:
        pass


def beep_capture():
    try:
        winsound.Beep(1046, 110)
    except Exception:
        pass


class CaptureSession:
    def __init__(self):
        self.cfg = load_config()
        self.ocr = RapidOCR()
        self.sct = mss.mss()
        self.current_dir: Path | None = None
        self.shot_count = 0
        CAPTURES_DIR.mkdir(parents=True, exist_ok=True)

    def grab_fullscreen(self) -> Image.Image:
        mon = self.sct.monitors[1]
        raw = self.sct.grab(mon)
        return Image.frombytes("RGB", raw.size, raw.rgb)

    def crop_norm(self, img: Image.Image, box: list[float]) -> Image.Image:
        w, h = img.size
        return img.crop((int(box[0] * w), int(box[1] * h), int(box[2] * w), int(box[3] * h)))

    def detect_title_slug(self, img: Image.Image) -> tuple[str, str]:
        title_crop = self.crop_norm(img, self.cfg["title_box"])
        res, _ = self.ocr(np.array(title_crop))
        lines = [item[1].strip() for item in (res or []) if item[1].strip()]
        raw_title = " ".join(lines[:2]).strip()
        slug = slugify(raw_title)
        if len(slug) < 2:
            ts = datetime.now().strftime("%Y%m%d_%H%M%S")
            return f"item_{ts}", ""
        return slug, raw_title

    def new_item_folder(self):
        img = self.grab_fullscreen()
        folder_name, raw_title = self.detect_title_slug(img)
        target = CAPTURES_DIR / folder_name
        if target.exists():
            ts = datetime.now().strftime("%H%M%S")
            target = CAPTURES_DIR / f"{folder_name}_{ts}"
        target.mkdir(parents=True, exist_ok=True)
        self.current_dir = target
        self.shot_count = 0

        if raw_title:
            (target / "meta.json").write_text(
                json.dumps({"detected_title": raw_title, "slug": folder_name}, indent=2),
                encoding="utf-8",
            )

        beep_new_item()
        print(f"[NEW ITEM] Folder: {target.name} (OCR title: '{raw_title or 'N/A'}')")

    def capture_panel(self):
        if self.current_dir is None:
            self.new_item_folder()

        assert self.current_dir is not None
        self.shot_count += 1
        idx = f"{self.shot_count:02d}"

        img = self.grab_fullscreen()
        full_path = self.current_dir / f"full_{idx}.png"
        crop_path = self.current_dir / f"crop_{idx}.png"

        img.save(full_path)
        cropped = self.crop_norm(img, self.cfg["panel_box"])
        cropped.save(crop_path)

        beep_capture()
        print(f"[CAPTURED] {self.current_dir.name}/{crop_path.name} ({cropped.size[0]}x{cropped.size[1]})")


def main():
    session = CaptureSession()
    hk_new = session.cfg.get("hotkey_new_item", "f10")
    hk_cap = session.cfg.get("hotkey_capture", "f9")
    hk_exit = session.cfg.get("hotkey_exit", "f12")

    print("=== MW OCR Capture Ready ===")
    print(f"  [{hk_new.upper()}] New Item Folder (auto-OCR top-left name)")
    print(f"  [{hk_cap.upper()}] Capture Fullscreen + Right Bonus Panel")
    print(f"  [{hk_exit.upper()}] Exit")
    print(f"  Saving to: {CAPTURES_DIR}")

    keyboard.add_hotkey(hk_new, session.new_item_folder)
    keyboard.add_hotkey(hk_cap, session.capture_panel)
    keyboard.wait(hk_exit)
    print("Exiting MW OCR Capture.")


if __name__ == "__main__":
    main()
