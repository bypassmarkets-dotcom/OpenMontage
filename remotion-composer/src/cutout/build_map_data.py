"""Rebuild mapData.json from the OSM data already in projects/wang-sam-mo. Run: python3 build_map_data.py"""
import json
import math
from pathlib import Path

HERE = Path(__file__).parent
PROJECT = HERE / "../../../projects/wang-sam-mo"


def thin(pts, tol):
    """Douglas-Peucker."""
    if len(pts) < 3:
        return pts
    (x1, y1), (x2, y2) = pts[0], pts[-1]
    length = math.hypot(x2 - x1, y2 - y1)
    ds = [
        abs((y2 - y1) * x - (x2 - x1) * y + x2 * y1 - y2 * x1) / length if length > 1e-8 else math.hypot(x - x1, y - y1)
        for x, y in pts[1:-1]
    ]
    i = max(range(len(ds)), key=ds.__getitem__)
    return [pts[0], pts[-1]] if ds[i] < tol else thin(pts[: i + 2], tol)[:-1] + thin(pts[i + 1 :], tol)


def thin_ring(ring, tol):
    half = len(ring) // 2
    return thin(ring[: half + 1], tol)[:-1] + thin(ring[half:], tol)


def join(ways):
    """OSM multipolygon members are open pieces; chain them into closed rings, drop what never closes."""
    ways, rings = [list(w) for w in ways], []
    while ways:
        ring = ways.pop()
        while ring[0] != ring[-1]:
            for i, w in enumerate(ways):
                if w[0] == ring[-1] or w[-1] == ring[-1]:
                    ways.pop(i)
                    ring += (w if w[0] == ring[-1] else w[::-1])[1:]
                    break
            else:
                break
        if ring[0] == ring[-1]:
            rings.append(ring)
    return rings


def area(p):
    return abs(sum(p[i - 1][0] * p[i][1] - p[i][0] * p[i - 1][1] for i in range(len(p)))) / 2


rnd = lambda pts: [[round(x, 4), round(y, 4)] for x, y in pts]
pts = lambda g: [(n["lon"], n["lat"]) for n in g]

scene = json.loads((PROJECT / "web/data/map.json").read_text(encoding="utf-8"))
water = []
for e in json.loads((PROJECT / "data/water_geom.json").read_text(encoding="utf-8"))["elements"]:
    if e.get("tags", {}).get("natural") != "water":
        continue
    if e["type"] == "way":
        water += join([pts(e["geometry"])])
    else:
        water += join([pts(m["geometry"]) for m in e["members"] if m.get("role") != "inner" and m.get("geometry")])

out = {
    "credit": "© OpenStreetMap contributors (ODbL)",
    "district": rnd(thin_ring(scene["district"][0], 0.0012)),
    "streams": [{"name": w["name"], "pts": rnd(thin(w["pts"], 0.001))} for w in scene["waterLines"] if w["name"]],
    "water": [rnd(thin_ring(r, 0.0008)) for r in water if area(r) > 3e-5],
}
(HERE / "mapData.json").write_text(json.dumps(out, ensure_ascii=False), encoding="utf-8")
print(len(out["water"]), "lakes", [round(area(r) * 1e4, 1) for r in out["water"]])
