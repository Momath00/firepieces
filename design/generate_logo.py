"""Génère le logo FirePieces (SVG vectorisé, compatible Illustrator)."""
import sys, json
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.recordingPen import DecomposingRecordingPen as _DRP
RecordingPen = None
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen

font_path, out_dir = sys.argv[1], sys.argv[2]
font = instantiateVariableFont(TTFont(font_path), {"wght": 700})
gs = font.getGlyphSet(); cmap = font.getBestCmap(); hmtx = font["hmtx"]
upm = font["head"].unitsPerEm
SIZE = 40.0                     # corps du texte en px
scale = SIZE / upm
TRACK = -0.02 * upm             # léger resserrement
BASE = 46.0                     # ligne de base (y)
X0 = 75.0                       # début du texte après le pictogramme

def contours(rec):
    out, cur = [], []
    for op, args in rec.value:
        cur.append((op, args))
        if op in ("closePath", "endPath"):
            out.append(cur); cur = []
    return out

def path_of(ops, dx):
    pen = SVGPathPen(None)
    tp = TransformPen(pen, (scale, 0, 0, -scale, dx, BASE))
    for op, args in ops:
        getattr(tp, op)(*args)
    return pen.getCommands()

def bounds(ops):
    bp = BoundsPen(None)
    for op, args in ops: getattr(bp, op)(*args)
    return bp.bounds

parts = {"Fire": [], "Pieces": []}
x = X0; dot = None
for word in ("Fire", "Pieces"):
    for ch in word:
        g = cmap[ord(ch)]
        rec = _DRP(gs); gs[g].draw(rec)
        cs = contours(rec)
        if ch == "i" and dot is None:  # 1er « i » (Fire) : point remplacé par une goutte
            cs.sort(key=lambda c: bounds(c)[1])
            dotc = cs.pop()
            b = bounds(dotc)
            dot = (x + (b[0] + b[2]) / 2 * scale, BASE - b[3] * scale, BASE - b[1] * scale, (b[2]-b[0])*scale)
        parts[word].append("".join(path_of(c, x) for c in cs))
        x += hmtx[g][0] * scale + TRACK * scale
width = x

# Goutte à la place du point du i (pointe vers le haut)
cx, top, bottom, w = dot
r = w * 0.62
cy = bottom - r
tip = cy - r * 2.05
drop = (f"M{cx:.2f},{tip:.2f} C{cx + r*0.55:.2f},{cy - r*1.15:.2f} {cx + r:.2f},{cy - r*0.55:.2f} {cx + r:.2f},{cy:.2f} "
        f"A{r:.2f},{r:.2f} 0 1 1 {cx - r:.2f},{cy:.2f} C{cx - r:.2f},{cy - r*0.55:.2f} {cx - r*0.55:.2f},{cy - r*1.15:.2f} {cx:.2f},{tip:.2f} Z")

# --- Pictogramme : écrou hexagonal + flamme ajourée d'une goutte -----------
import math
VERTS = [(32 + 29 * math.cos(math.radians(a)), 32 + 29 * math.sin(math.radians(a))) for a in (-90, -30, 30, 90, 150, 210)]

def rounded(points, r):
    """Polygone à coins arrondis (courbes quadratiques), comme un congé Illustrator."""
    n = len(points); d = ""
    for i in range(n):
        p0, p1, p2 = points[i - 1], points[i], points[(i + 1) % n]
        def toward(a, b, t):
            L = math.dist(a, b); return (a[0] + (b[0] - a[0]) * t / L, a[1] + (b[1] - a[1]) * t / L)
        a, b = toward(p1, p0, r), toward(p1, p2, r)
        d += ("M" if i == 0 else "L") + f"{a[0]:.2f},{a[1]:.2f} Q{p1[0]:.2f},{p1[1]:.2f} {b[0]:.2f},{b[1]:.2f} "
    return d + "Z"

HEX = rounded(VERTS, 6)
C = (32, 32)
v = VERTS
TOP = f"M{v[0][0]:.2f},{v[0][1]:.2f} L{v[1][0]:.2f},{v[1][1]:.2f} L32,32 L{v[5][0]:.2f},{v[5][1]:.2f} Z"
RIGHT = f"M32,32 L{v[1][0]:.2f},{v[1][1]:.2f} L{v[2][0]:.2f},{v[2][1]:.2f} L{v[3][0]:.2f},{v[3][1]:.2f} Z"
FLAME = ("M32,13 C36.6,20.4 45,25.6 45,36.4 C45,44.2 39.2,50 32,50 C24.8,50 19,44.2 19,36.4 "
         "C19,31.2 21.4,27.2 24.6,24.4 C25,28.4 26.6,30.8 28.8,32 C28,25.2 29.4,18.6 32,13 Z "
         "M32,31.5 C29.6,35 27.6,37.6 27.6,40.6 C27.6,43.2 29.6,45.2 32,45.2 C34.4,45.2 36.4,43.2 36.4,40.6 "
         "C36.4,37.6 34.4,35 32,31.5 Z")

mark_defs = """<linearGradient id="fp-g" x1="14" y1="6" x2="50" y2="58" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#FF7A45"/><stop offset=".55" stop-color="#E42D10"/><stop offset="1" stop-color="#A81C0A"/>
    </linearGradient>"""

def mark_group(flame_fill="#FFFFFF", hex_fill="url(#fp-g)", inner="#FFFFFF"):
    return f"""<g id="pictogramme">
    <clipPath id="fp-clip"><path d="{HEX}"/></clipPath>
    <path d="{HEX}" fill="{hex_fill}"/>
    <g clip-path="url(#fp-clip)">
      <path id="face-haut" d="{TOP}" fill="#FFFFFF" fill-opacity=".16"/>
      <path id="face-droite" d="{RIGHT}" fill="#000000" fill-opacity=".14"/>
    </g>
    <path d="{FLAME}" fill="{flame_fill}" fill-rule="evenodd"/>
  </g>"""

def logo(fire_color, parts_color, drop_fill, mono=None):
    defs = "" if mono else f"<defs>{mark_defs}</defs>"
    mg = mark_group() if not mono else mark_group(flame_fill="#FFFFFF" if mono=="white-bg" else mono, hex_fill=mono if mono!="white-bg" else "#000")
    if mono:
        mg = mark_group(flame_fill="none", hex_fill=mono, inner=mono)
        mg = mg.replace('fill="none" fill-rule="evenodd"', f'fill="{mono}" fill-rule="evenodd"')
    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width+4:.0f} 64" width="{(width+4)*2:.0f}" height="128">
  <title>FirePieces</title>
  {defs}
  {mg}
  <g id="logotype">
    <path id="fire" d="{''.join(parts['Fire'])}" fill="{fire_color}"/>
    <path id="pieces" d="{''.join(parts['Pieces'])}" fill="{parts_color}"/>
    <path id="goutte" d="{drop}" fill="{drop_fill}"/>
  </g>
</svg>
"""

mark_svg = f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="512" height="512">
  <title>FirePieces</title>
  <defs>{mark_defs}</defs>
  {mark_group()}
</svg>
"""
import os
os.makedirs(out_dir, exist_ok=True)
open(f"{out_dir}/firepieces-mark.svg", "w").write(mark_svg)
open(f"{out_dir}/firepieces-logo.svg", "w").write(logo("#0B0F17", "#E42D10", "url(#fp-g)"))
open(f"{out_dir}/firepieces-logo-white.svg", "w").write(logo("#FFFFFF", "#FF5A36", "url(#fp-g)"))
json.dump({"hex": HEX, "top": TOP, "right": RIGHT, "flame": FLAME, "fire": "".join(parts["Fire"]), "pieces": "".join(parts["Pieces"]),
           "drop": drop, "width": round(width + 4)}, open(f"{out_dir}/paths.json", "w"))
print("width", width, "dot", dot)
