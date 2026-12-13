#!/usr/bin/env python3
"""
Interactive coordinate calibration tool for Modern Warships OCR Capture.

Usage:
  python scripts/ocr-capture/calibrate.py path/to/sample.png
  python scripts/ocr-capture/calibrate.py   (takes a live screenshot after 3s countdown)
"""

import json
import sys
import time
import tkinter as tk
from pathlib import Path

import mss
import numpy as np
from PIL import Image, ImageTk
from rapidocr_onnxruntime import RapidOCR

DIR = Path(__file__).resolve().parent
CONFIG_PATH = DIR / "config.json"


def load_config():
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


def get_sample_image(arg_path: str | None) -> Image.Image:
    if arg_path:
        p = Path(arg_path)
        if not p.exists():
            raise FileNotFoundError(f"Sample image not found: {p}")
        return Image.open(p).convert("RGB")

    print("No image path provided. Capturing primary monitor in 3 seconds...")
    for i in (3, 2, 1):
        print(f"  {i}...")
        time.sleep(1)
    with mss.mss() as sct:
        mon = sct.monitors[1]
        raw = sct.grab(mon)
        return Image.frombytes("RGB", raw.size, raw.rgb)


class RegionCalibrator:
    def __init__(self, img: Image.Image):
        self.orig_img = img
        self.orig_w, self.orig_h = img.size

        self.root = tk.Tk()
        self.root.title("MW OCR Calibrator — Step 1/2: Drag Top-Left ITEM NAME box")

        max_w, max_h = 1360, 820
        self.scale = min(max_w / self.orig_w, max_h / self.orig_h, 1.0)
        disp_w = int(self.orig_w * self.scale)
        disp_h = int(self.orig_h * self.scale)

        disp_img = img.resize((disp_w, disp_h), Image.Resampling.LANCZOS)
        self.tk_img = ImageTk.PhotoImage(disp_img)

        self.info_var = tk.StringVar(
            value="STEP 1/2: Drag a box around the TOP-LEFT Ship/Weapon Name, then release mouse."
        )
        lbl = tk.Label(
            self.root,
            textvariable=self.info_var,
            bg="#0f172a",
            fg="#38bdf8",
            font=("Segoe UI", 11, "bold"),
            pady=8,
        )
        lbl.pack(fill=tk.X)

        self.canvas = tk.Canvas(self.root, width=disp_w, height=disp_h, cursor="cross")
        self.canvas.pack()
        self.canvas.create_image(0, 0, anchor=tk.NW, image=self.tk_img)

        self.start_x = 0
        self.start_y = 0
        self.rect_id = None
        self.step = 1
        self.title_box = None
        self.panel_box = None

        self.canvas.bind("<ButtonPress-1>", self.on_press)
        self.canvas.bind("<B1-Motion>", self.on_drag)
        self.canvas.bind("<ButtonRelease-1>", self.on_release)

    def on_press(self, event):
        self.start_x = event.x
        self.start_y = event.y
        if self.rect_id:
            self.canvas.delete(self.rect_id)
        color = "#38bdf8" if self.step == 1 else "#34d399"
        self.rect_id = self.canvas.create_rectangle(
            self.start_x, self.start_y, event.x, event.y, outline=color, width=2
        )

    def on_drag(self, event):
        if self.rect_id:
            self.canvas.coords(self.rect_id, self.start_x, self.start_y, event.x, event.y)

    def on_release(self, event):
        x1, x2 = sorted([self.start_x, event.x])
        y1, y2 = sorted([self.start_y, event.y])
        if x2 - x1 < 10 or y2 - y1 < 10:
            return

        # Convert back to normalized 0..1 coordinates on original image
        norm = [
            round((x1 / self.scale) / self.orig_w, 4),
            round((y1 / self.scale) / self.orig_h, 4),
            round((x2 / self.scale) / self.orig_w, 4),
            round((y2 / self.scale) / self.orig_h, 4),
        ]

        if self.step == 1:
            self.title_box = norm
            self.step = 2
            self.rect_id = None
            self.root.title("MW OCR Calibrator — Step 2/2: Drag Right-Side BONUS PANEL box")
            self.info_var.set(
                "STEP 2/2: Drag a box around the RIGHT-SIDE Specialization Panel (Skill/Role/Elite Bonuses)."
            )
        else:
            self.panel_box = norm
            self.root.destroy()

    def run(self):
        self.root.mainloop()
        return self.title_box, self.panel_box


def test_ocr_box(ocr: RapidOCR, img: Image.Image, box: list[float], label: str):
    w, h = img.size
    crop = img.crop((int(box[0] * w), int(box[1] * h), int(box[2] * w), int(box[3] * h)))
    res, _ = ocr(np.array(crop))
    lines = [item[1] for item in (res or [])]
    print(f"\n[{label}] Normalized box: {box}")
    print(f"[{label}] OCR detected ({len(lines)} lines):")
    for line in lines[:12]:
        print(f"  - {line}")


def main():
    arg_path = sys.argv[1] if len(sys.argv) > 1 else None
    img = get_sample_image(arg_path)
    print(f"Loaded sample image: {img.size[0]}x{img.size[1]}")

    calibrator = RegionCalibrator(img)
    title_box, panel_box = calibrator.run()

    if not title_box or not panel_box:
        print("Calibration cancelled.")
        return

    cfg = load_config()
    cfg["title_box"] = title_box
    cfg["panel_box"] = panel_box
    with open(CONFIG_PATH, "w", encoding="utf-8") as f:
        json.dump(cfg, f, indent=2)
    print(f"\nSaved calibrated coordinates to {CONFIG_PATH}")

    ocr = RapidOCR()
    test_ocr_box(ocr, img, title_box, "TITLE BOX")
    test_ocr_box(ocr, img, panel_box, "PANEL BOX")


if __name__ == "__main__":
    main()
