#!/usr/bin/env python3
"""Bake the satellite look's textures into web/sat/. Needs numpy scipy pillow rasterio curl, about 2.5 GB in the cache folder.

  python3 studio/bake_sat.py <cache-dir>

Imagery: Copernicus Sentinel-2 L2A, 2025-01-02, with 2025-01-15 west of that day's swath. Terrain: AWS Terrain Tiles.
"""
import io, json, math, subprocess, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import numpy as np, rasterio, rasterio.features
from PIL import Image, ImageDraw
from rasterio.transform import from_bounds
from rasterio.warp import Resampling, reproject
from scipy import ndimage as nd

HERE = Path(__file__).resolve().parent; WEB = HERE.parent / "web"; DST = WEB / "sat"; DST.mkdir(exist_ok=True)
CACHE = Path(sys.argv[1]); CACHE.mkdir(exist_ok=True)
OUT = dict(w=102.55, s=16.35, e=104.10, n=18.00); IN = dict(w=103.27, s=16.77, e=103.71, n=17.27)
KX, KZ, VEX, SUN_AZ, SUN_EL = 106.5, 110.6, 6, 312, 30
SCENES = {"UD": "02", "UE": "02", "TD": "02", "TE": "02", "TD15": "15", "TE15": "15"}
URL = "https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/48/Q/{t}/2025/1/S2A_48Q{t}_202501{d}_0_L2A/{b}.tif"


def tif(k, b):
    f = CACHE / f"{k}_{b}.tif"
    if not f.exists(): subprocess.run(["curl", "-sf", "--retry", "3", "-o", f, URL.format(t=k[:2], d=SCENES[k], b=b)], check=True)
    return f


def size(box, w): return round(w * (box["n"] - box["s"]) * KZ / ((box["e"] - box["w"]) * KX)), w


def warp(box, w, band, n, scenes, res=Resampling.average):
    h, w = size(box, w); T = from_bounds(box["w"], box["s"], box["e"], box["n"], w, h)
    def one(k):
        d = np.full((n, h, w), np.nan, np.float32)
        with rasterio.open(tif(k, band)) as r:
            for i in range(n): reproject(rasterio.band(r, i + 1), d[i], src_nodata=0, dst_nodata=np.nan, dst_transform=T, dst_crs="EPSG:4326", resampling=res)
        return d
    with ThreadPoolExecutor(3) as ex: ds = list(ex.map(one, scenes))
    first = [d for k, d in zip(scenes, ds) if SCENES[k] == "02"]; fill = [d for k, d in zip(scenes, ds) if SCENES[k] != "02"]
    def merge(l):
        m = l[0]
        for d in l[1:]: m = np.where(np.isnan(m), d, m)
        return m
    a = merge(first)
    if fill:  # match the second date to the first where they overlap, then feather the seam
        b = merge(fill); ok = ~np.isnan(a[0]) & ~np.isnan(b[0])
        if res != Resampling.nearest:
            for i in range(n): b[i] = (b[i] - np.nanmean(b[i][ok])) * np.nanstd(a[i][ok]) / np.nanstd(b[i][ok]) + np.nanmean(a[i][ok])
            k = np.clip(nd.distance_transform_edt(~np.isnan(a[0])) / (w * .03), 0, 1); k = np.where(np.isnan(b[0]), 1, k)
            a = np.where(np.isnan(a), b, np.where(np.isnan(b), a, a * k + b * (1 - k)))
        else: a = np.where(np.isnan(a), b, a)
    print(band, a.shape, "missing", round(float(np.isnan(a[0]).mean()), 4)); return np.nan_to_num(a)


def dem(box, w):
    z = 12 if box is IN else 11; n = 2 ** z
    X = lambda l: (l + 180) / 360 * n; Y = lambda l: (1 - math.asinh(math.tan(math.radians(l))) / math.pi) / 2 * n
    x0, x1, y0, y1 = int(X(box["w"])), int(X(box["e"])), int(Y(box["n"])), int(Y(box["s"]))
    M = np.zeros(((y1 - y0 + 1) * 256, (x1 - x0 + 1) * 256), np.float32)
    def g(q):
        i, j = q; raw = urllib.request.urlopen(f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{i}/{j}.png").read()
        a = np.asarray(Image.open(io.BytesIO(raw)).convert("RGB")).astype(np.float32)
        M[(j - y0) * 256:(j - y0 + 1) * 256, (i - x0) * 256:(i - x0 + 1) * 256] = a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
    with ThreadPoolExecutor(16) as ex: list(ex.map(g, [(i, j) for i in range(x0, x1 + 1) for j in range(y0, y1 + 1)]))
    h, w = size(box, w); lon = np.linspace(box["w"], box["e"], w); lat = np.linspace(box["n"], box["s"], h)
    return nd.map_coordinates(nd.gaussian_filter(M, 1.3 if box is IN else .7), np.meshgrid([(Y(l) - y0) * 256 - .5 for l in lat], (lon + 180) / 360 * n * 256 - x0 * 256 - .5, indexing="ij"), order=1, mode="nearest").astype(np.float32)


def light(H, box):
    km = (box["e"] - box["w"]) * KX / H.shape[1]; z = H * VEX / 1000
    dist = np.unique(np.round(np.geomspace(1, 9 / km, 22)).astype(int))
    def horizon(az):
        dx, dy, m = np.sin(az), -np.cos(az), np.zeros_like(z)
        for k in dist:
            iy, ix = int(round(dy * k)), int(round(dx * k)); p = np.pad(z, ((max(-iy, 0), max(iy, 0)), (max(-ix, 0), max(ix, 0))), mode="edge")
            s = p[max(iy, 0):max(iy, 0) + z.shape[0], max(ix, 0):max(ix, 0) + z.shape[1]]; np.maximum(m, (s - z) / (np.hypot(iy, ix) * km), out=m)
        return np.arctan(m)
    with ThreadPoolExecutor(4) as ex:
        ao = np.mean([1 - np.sin(h) for h in ex.map(horizon, np.linspace(0, 2 * np.pi, 16, endpoint=False))], 0)
        sh = np.mean([np.clip((np.radians(SUN_EL - 4) - h) / np.radians(5) + .5, 0, 1) for h in ex.map(horizon, np.radians(np.linspace(SUN_AZ - 12, SUN_AZ + 12, 5)))], 0)
    gy, gx = np.gradient(z, km); L = np.sqrt(gx ** 2 + gy ** 2 + 1); a, e = np.radians(SUN_AZ), np.radians(SUN_EL)
    nl = (-gx * np.sin(a) * np.cos(e) + np.sin(e) + gy * np.cos(a) * np.cos(e)) / L / np.sin(e)
    return ao, nd.gaussian_filter(sh, 1), nl


def bake(nm, box, w_sat, w_dem, scenes):
    H = dem(box, w_dem); H.astype("<f4").tofile(DST / f"dem_{nm}.bin"); ao, sh, nl = light(H, box)
    tci = warp(box, w_sat, "TCI", 3, scenes).clip(0, 255); Image.fromarray(np.moveaxis(tci, 0, -1).astype(np.uint8)).save(DST / f"sat_{nm}.jpg", quality=92)
    nir = warp(box, w_sat // 2, "B08", 1, scenes)[0]; wat = nd.gaussian_filter((warp(box, w_sat // 2, "SCL", 1, scenes, Resampling.nearest)[0] == 6).astype(np.float32), .8)
    rs = lambda a: np.asarray(Image.fromarray(a.astype(np.float32)).resize((H.shape[1], H.shape[0]), Image.BILINEAR))
    r = rs(tci[0]); i = rs(nir) / 20; v = (i - r) / (i + r + 1); p, q = np.percentile(v, 20), np.percentile(v, 97)
    veg = nd.gaussian_filter(np.clip((v - p) / (q - p), 0, 1), 1.2)
    for f, c in (("lit", (ao, sh, rs(wat))), ("veg", (veg, nl / 2.5, 0 * veg))): Image.fromarray((np.dstack(c).clip(0, 1) * 255).astype(np.uint8)).save(DST / f"{f}_{nm}.png")
    return list(H.shape)


def lines(sh):
    """Signed distance to the district border, distance to tambon borders, distance to and position along the stream (km)."""
    s = (HERE.parents[2] / "wsm-community/scripts/source/wsm-geo.js").read_text(encoding="utf-8"); g = json.loads(s[s.index("{"):].rstrip().rstrip(";"))
    d = json.loads((WEB / "data/map.json").read_text(encoding="utf-8")); SS = 2; h, w = sh[0] * SS, sh[1] * SS; km = (IN["e"] - IN["w"]) * KX / w
    px = lambda r: [((x - IN["w"]) / (IN["e"] - IN["w"]) * w, (IN["n"] - y) / (IN["n"] - IN["s"]) * h) for x, y in r]
    edt = nd.distance_transform_edt; soft = lambda a: nd.gaussian_filter(a, 1.5)[::SS, ::SS]
    im = Image.new("L", (w, h)); ImageDraw.Draw(im).polygon(px(max(d["district"], key=len)), fill=255)
    m = nd.gaussian_filter((np.asarray(im) > 0).astype(np.float32), 2.2) > .5; sd = soft((edt(~m) - edt(m)) * km)
    im = Image.new("L", (w, h), 255); D = ImageDraw.Draw(im); ids = Image.new("L", (sh[1], sh[0])); DI = ImageDraw.Draw(ids)
    for k, t in enumerate(g["tambons"]):
        D.line(px(t["c"] + t["c"][:1]), fill=0, width=2); DI.polygon([(x / SS, y / SS) for x, y in px(t["c"])], fill=(k + 1) * 30)
    td = soft(edt(np.asarray(im) > 0) * km); ids.save(DST / "tambon.png")
    segs = [l["pts"] for l in d["waterLines"] if l["name"] == "ลำพันชาด"]; path = segs.pop(max(range(len(segs)), key=lambda i: max(p[1] for p in segs[i])))
    path = path if path[0][1] > path[-1][1] else path[::-1]
    while segs:  # join pieces end to end, north (upstream) to south
        i, r, gap = min(((i, r, math.dist(path[-1], s[-1 if r else 0])) for i, s in enumerate(segs) for r in (0, 1)), key=lambda q: q[2])
        assert gap < .002, "stream pieces do not join"; s = segs.pop(i); path += s[::-1] if r else s
    P = np.array(px(path)); L = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]; u = np.linspace(0, L[-1], int(L[-1] * 2))
    X, Y = np.interp(u, L, P[:, 0]), np.interp(u, L, P[:, 1]); X, Y = nd.gaussian_filter1d(X, 6), nd.gaussian_filter1d(Y, 6)
    mask = np.ones((h, w), bool); al = np.zeros((h, w), np.float32); mask[Y.astype(int), X.astype(int)] = False; al[Y.astype(int), X.astype(int)] = u / u[-1]
    dist, (iy, ix) = edt(mask, return_indices=True)
    np.dstack([sd, td, soft(dist * km), al[iy, ix][::SS, ::SS]]).astype("<f2").tofile(DST / "lines.bin")
    return [t["code"] for t in g["tambons"]], round(L[-1] * km, 1)


if __name__ == "__main__":
    meta = dict(OUT=OUT, IN=IN, VEX=VEX)
    with ThreadPoolExecutor(6) as ex: list(ex.map(lambda q: tif(*q), [(k, b) for k in SCENES for b in ("TCI", "B08", "SCL")]))
    meta["outShape"] = bake("out", OUT, 4096, 1500, list(SCENES)); meta["inShape"] = bake("in", IN, 4096, 1800, ["UD", "UE"])
    meta["tambons"], km = lines(meta["inShape"]); (DST / "meta.json").write_text(json.dumps(meta)); print("stream km", km)
