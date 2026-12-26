#!/usr/bin/env python3
"""
Automated integrity verification for Ultima I Korean Remaster (ultima-kr).
Checks:
1. All ES module imports resolve to existing files and exported symbols.
2. All sprite keys referenced across definitions/towngen/viewport2d exist in sprites.js.
3. All static HTML element IDs referenced in main.js and hud.js exist.
4. Korean & English locale keys match cleanly.
"""
import os
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ERRORS = []


def check_es_imports():
    js_files = list((ROOT / "src").rglob("*.js"))
    export_map = {}
    for f in js_files:
        text = f.read_text(encoding="utf-8")
        exports = set(re.findall(r"export\s+(?:const|let|var|function|class)\s+([A-Za-z0-9_]+)", text))
        export_map[f.resolve()] = exports

    for f in js_files:
        text = f.read_text(encoding="utf-8")
        for m in re.finditer(r"import\s+\{([^}]+)\}\s+from\s+['\"]([^'\"]+)['\"]", text):
            names = [n.strip().split(" as ")[0].strip() for n in m.group(1).split(",") if n.strip()]
            rel = m.group(2)
            target = (f.parent / rel).resolve()
            if not target.exists():
                ERRORS.append(f"Missing import target: {f.relative_to(ROOT)} -> {rel}")
                continue
            available = export_map.get(target, set())
            for name in names:
                if name not in available:
                    ERRORS.append(f"Missing export '{name}' in {target.relative_to(ROOT)} (imported by {f.relative_to(ROOT)})")


def check_sprites():
    pal_src = (ROOT / "src/renderer/palette.js").read_text(encoding="utf-8")
    pal_keys = set(re.findall(r"\s(['.]|[A-Za-z]):", pal_src))
    pal_keys.add(".")

    sprites_src = (ROOT / "src/renderer/sprites.js").read_text(encoding="utf-8")
    defined_sprites = set(re.findall(r"sprites\.([a-z0-9_]+)\s*=", sprites_src))
    defined_sprites.add("deep_water")
    defined_sprites.add("shallow_water")

    grids = re.findall(r"sprites\.([a-z0-9_]+)\s*=\s*bakeGrid\(\[([\s\S]*?)\]\)", sprites_src)
    for name, body in grids:
        rows = re.findall(r"'([^']*)'", body)
        if len(rows) != 16:
            ERRORS.append(f"Sprite '{name}' has {len(rows)} rows (expected 16)")
        for i, r in enumerate(rows):
            if len(r) != 16:
                ERRORS.append(f"Sprite '{name}' row {i} has len {len(r)} (expected 16)")
            for ch in r:
                if ch not in pal_keys:
                    ERRORS.append(f"Sprite '{name}' row {i} uses unknown palette char {ch!r}")

    for rel in [
        "src/games/ultima1/data/definitions.js",
        "src/games/ultima1/data/towngen.js",
        "src/games/ultima2/data/definitions.js",
        "src/games/ultima2/data/towngen.js",
    ]:
        txt = (ROOT / rel).read_text(encoding="utf-8")
        for sp in re.findall(r"sprite:\s*'([a-z0-9_]+)'", txt):
            if sp not in defined_sprites:
                ERRORS.append(f"Undefined sprite '{sp}' referenced in {rel}")
    print(f"[OK] Sprites checked: {len(grids)} 16x16 grids, {len(defined_sprites)} total sprites")


def check_locales():
    for label, ko_rel, en_rel in [
        ("Ultima 1", "src/games/ultima1/locales/ko.js", "src/games/ultima1/locales/en.js"),
        ("Ultima 2", "src/games/ultima2/locales/ko.js", "src/games/ultima2/locales/en.js"),
    ]:
        ko_txt = (ROOT / ko_rel).read_text(encoding="utf-8")
        en_txt = (ROOT / en_rel).read_text(encoding="utf-8")
        ko_keys = set(re.findall(r"'([^']+)':", ko_txt))
        en_keys = set(re.findall(r"'([^']+)':", en_txt))
        only_ko = ko_keys - en_keys
        only_en = en_keys - ko_keys
        if only_ko:
            ERRORS.append(f"{label} locale keys only in KO: {sorted(only_ko)}")
        if only_en:
            ERRORS.append(f"{label} locale keys only in EN: {sorted(only_en)}")
        print(f"[OK] {label} locales checked: {len(ko_keys)} keys in KO and EN")


def check_dom_ids():
    html = (ROOT / "index.html").read_text(encoding="utf-8")
    hud_js = (ROOT / "src/ui/hud.js").read_text(encoding="utf-8")
    main_js = (ROOT / "src/main.js").read_text(encoding="utf-8")

    defined_ids = set(re.findall(r'id="([^"]+)"', html))
    defined_ids |= set(re.findall(r'id="([^"]+)"', hud_js))
    defined_ids |= set(re.findall(r'id="([^"]+)"', main_js))

    for name, src in [("main.js", main_js), ("hud.js", hud_js)]:
        for dom_id in re.findall(r"getElementById\(['\"]([^'\"]+)['\"]\)", src):
            if dom_id not in defined_ids:
                ERRORS.append(f"Missing DOM id '{dom_id}' referenced in {name}")


def main():
    check_es_imports()
    check_sprites()
    check_locales()
    check_dom_ids()

    if ERRORS:
        print("VERIFICATION FAILED:")
        for e in ERRORS:
            print("  -", e)
        sys.exit(1)
    print("[PASS] All static integrity checks passed!")


if __name__ == "__main__":
    main()
