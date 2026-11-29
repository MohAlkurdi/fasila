"""Export the shaped glyph outlines drawn on the specimen book's pages (outlines with their Bézier points).

Each entry is one text at one weight: contours as [x, y, on] in font units (y up, baseline 0), plus the advance.
usage: python -I export_specimen.py FONTS_DIR OUT_JSON
"""
import json, sys, pathlib
from fontTools.ttLib import TTFont
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))  # -I leaves the script's folder off the path
from export_outlines import contours_of, shape

SPECS = {
    "coverAr": ("Sans", "فاصلة", 800),
    "fasila": ("Sans", "fasila", 400),
    "a": ("Sans", "a", 400),
    "ain": ("Sans", "ع", 400),
    "s100": ("Sans", "S", 100),
    "s400": ("Sans", "S", 400),
    "s900": ("Sans", "S", 900),
    "riyal": ("Sans", "⃁", 400),
}

def main(D, OUT):
    fonts, out = {}, {}
    for key, (fam, text, w) in SPECS.items():
        path = D / f"Fasila{fam}[wght].ttf"
        font = fonts.setdefault(fam, TTFont(path))
        gs, names = font.getGlyphSet(location={"wght": w}), font.getGlyphOrder()
        infos, poss = shape(path, text, w)
        x, cs = 0, []
        for i, p in zip(infos, poss):
            cs += contours_of(gs, names[i.codepoint], x + p.x_offset, p.y_offset)
            x += p.x_advance
        out[key] = {"c": [[[round(a), round(b), on] for a, b, on in c] for c in cs], "adv": x}
        print(key, len(cs), "contours", sum(map(len, cs)), "points")
    OUT.write_text(json.dumps(out, separators=(",", ":")))
    print(OUT, OUT.stat().st_size // 1024, "KB")

if __name__ == "__main__":
    main(pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2]))
