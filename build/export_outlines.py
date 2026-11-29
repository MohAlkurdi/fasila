"""Export shaped outlines of a few words from each Fasila family at the three wght masters, for the site's hero.

Every family has exactly two variation regions (min..default, default..max), so any weight is
default + max(0,-n)*(min-default) + max(0,n)*(max-default) for normalized n: exact, no font parser in the browser.

usage: python -I export_outlines.py FONTS_DIR OUT_JSON
"""
import json, sys, pathlib
from fontTools.ttLib import TTFont
from fontTools.pens.recordingPen import DecomposingRecordingPen
import uharfbuzz as hb

FAMS = ["Sans", "Round", "Text", "Serif", "Mono"]
WORDS = {"fasila": "Fasila", "ar": "فاصلة", "riyal": "⃁120"}

def contours_of(gs, name, dx, dy):
    """Explicit TrueType points: [(x, y, on)] per contour, implied on-curves made explicit."""
    pen = DecomposingRecordingPen(gs); gs[name].draw(pen)
    out, cur = [], []
    for op, args in pen.value:
        if op == "moveTo":
            cur = [(*args[0], 1)]
        elif op == "lineTo":
            cur.append((*args[0], 1))
        elif op == "qCurveTo":
            offs, end = args[:-1], args[-1]
            if end is None:  # all-off-curve contour
                end = ((offs[-1][0] + offs[0][0]) / 2, (offs[-1][1] + offs[0][1]) / 2); cur = [(*end, 1)]
            for i, o in enumerate(offs):
                cur.append((*o, 0))
                if i < len(offs) - 1:
                    n = offs[i + 1]; cur.append(((o[0] + n[0]) / 2, (o[1] + n[1]) / 2, 1))
            cur.append((*end, 1))
        elif op == "curveTo":
            raise ValueError("cubic in TTF")
        elif op == "addComponent":
            raise ValueError("component not decomposed")
        elif op in ("closePath", "endPath"):
            if len(cur) > 1 and cur[-1][:2] == cur[0][:2] and cur[-1][2]: cur.pop()
            out.append([(x + dx, y + dy, on) for x, y, on in cur]); cur = []
    return out

def shape(path, text, w):
    f = hb.Font(hb.Face(hb.Blob.from_file_path(str(path)))); f.set_variations({"wght": w})
    b = hb.Buffer(); b.add_str(text); b.guess_segment_properties(); hb.shape(f, b)
    return b.glyph_infos, b.glyph_positions


def main(D, OUT):
    data = {}
    for fam in FAMS:
        path = D / f"Fasila{fam}[wght].ttf"
        font = TTFont(path); ax = font["fvar"].axes[0]; order = font.getGlyphOrder()
        masters = [ax.defaultValue, ax.minValue, ax.maxValue]
        avar = font["avar"].segments["wght"] if "avar" in font else {}
        fam_out = {"min": ax.minValue, "def": ax.defaultValue, "max": ax.maxValue,
                   "avar": sorted([[k, v] for k, v in avar.items()]),
                   "upm": font["head"].unitsPerEm, "asc": font["hhea"].ascent, "desc": font["hhea"].descent,
                   "cap": font["OS/2"].sCapHeight, "xh": font["OS/2"].sxHeight, "words": {}}
        for key, text in WORDS.items():
            src = path
            if fam == "Mono" and key == "ar":
                src = D / "FasilaSans[wght].ttf"  # Mono has no Arabic; the site falls back to Sans like CSS does
            sfont = TTFont(src)
            per_master, flags, widths, seq0, bounds, gstart = [], None, [], None, [], None
            for w in masters:
                infos, poss = shape(src, text, w)
                seq = [i.codepoint for i in infos]
                if seq0 is None: seq0 = seq
                assert seq == seq0, (fam, key, "glyph sequence changes with weight")
                gs = sfont.getGlyphSet(location={"wght": w})
                names = sfont.getGlyphOrder()
                x, cs, bx, gs0 = 0, [], [0], []
                for i, p in zip(infos, poss):
                    gs0.append(len(cs))
                    cs += contours_of(gs, names[i.codepoint], x + p.x_offset, p.y_offset)
                    x += p.x_advance; bx.append(x)
                bounds.append(bx); gstart = gs0
                fl = [[on for _, _, on in c] for c in cs]
                if flags is None: flags = fl
                assert fl == flags, (fam, key, "point structure changes with weight")
                per_master.append([[round(v, 1) for x_, y_, _ in c for v in (x_, y_)] for c in cs])
                widths.append(x)
            fam_out["words"][key] = {"flags": flags, "pts": per_master, "adv": widths, "glyphs": len(seq0), "bx": bounds, "gstart": gstart}
        gs = font.getGlyphSet(location={"wght": ax.defaultValue})
        from fontTools.pens.boundsPen import BoundsPen
        def ext(g, i):
            bp = BoundsPen(gs); gs[g].draw(bp); return round(bp.bounds[i])
        fam_out["ext"] = {"ascender": ext("h", 3), "cap": ext("H", 3), "xh": ext("x", 3), "desc": ext("p", 1)}
        fam_out["check650"] = {k: sum(p.x_advance for p in shape(path if not (fam == "Mono" and k == "ar") else D / "FasilaSans[wght].ttf", t, 650)[1]) for k, t in WORDS.items()}
        data[fam.lower()] = fam_out
        print(fam, {k: (v["glyphs"], len(v["flags"]), sum(map(len, v["flags"]))) for k, v in fam_out["words"].items()}, "avar", len(fam_out["avar"]))
    OUT.write_text(json.dumps(data, separators=(",", ":")))
    print(OUT, OUT.stat().st_size // 1024, "KB")


if __name__ == "__main__":
    main(pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2]))
