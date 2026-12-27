#!/usr/bin/env python3
"""Compile a shot list + theme + format into web/studio/<shots>.<theme>.<format>.json, and a guide audio bed.

  python3 studio/build.py demo --theme wsm-amber --format 9x16
"""
import argparse, json, math, re, sys, wave
from pathlib import Path
import yaml

HERE = Path(__file__).resolve().parent
WEB = HERE.parent / "web"
GEO = HERE.parents[2] / "wsm-community/scripts/source/wsm-geo.js"
FORMATS = {  # shift: where the subject sits, fraction of frame. fit: share of the frame it may fill.
    "9x16": dict(width=1080, height=1920, shift=[0, 0.07], fit=[0.92, 0.60]),
    "16x9": dict(width=1920, height=1080, shift=[0.17, 0.0], fit=[0.56, 0.84]),
    "1x1": dict(width=1080, height=1080, shift=[0, 0.10], fit=[0.80, 0.66]),
}
KX, KZ = 106.5, 110.6  # same projection as scene.js
CPS = 14  # Thai characters a viewer reads per second


def load(p): return yaml.safe_load(Path(p).read_text(encoding="utf-8"))
def visible(s): return len(re.sub(r"[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E\s]", "", s))
def bbox(pts): xs, ys = zip(*pts); return min(xs), min(ys), max(xs), max(ys)


def lum(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    c = [x / 12.92 if x <= .03928 else ((x + .055) / 1.055) ** 2.4 for x in c]
    return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]
def contrast(a, b): a, b = sorted((lum(a), lum(b))); return (b + .05) / (a + .05)


def compile_story(shots, theme, fmt, facts):
    geo = json.loads(GEO.read_text(encoding="utf-8").split("=", 1)[1].strip().rstrip(";"))
    stream = [p for l in json.loads((WEB / "data/map.json").read_text(encoding="utf-8"))["waterLines"] if l["name"] == "ลำพันชาด" for p in l["pts"]]
    F, errors, warns = FORMATS[fmt], [], []
    TAN = math.tan(math.radians(theme.get("lens", 42) / 2))
    beat = 60 / shots["tempo"]["bpm"]

    def framing(c):
        name, el, az = c["frame"], math.radians(c.get("el", 40)), math.radians(c.get("az", 0))
        if name == "stream": b = bbox(stream)
        elif name.startswith("tambon:"): b = bbox(next(t["c"] for t in geo["tambons"] if name[7:] in (t["code"], t["name"].replace("ตำบล", ""))))
        elif name.startswith("place:"):
            p, r = facts["places"][name[6:]], c.get("radius_km", 6)
            b = (p["lon"] - r / KX, p["lat"] - r / KZ, p["lon"] + r / KX, p["lat"] + r / KZ)
        else: b = bbox(geo["outline"])
        w, d = (b[2] - b[0]) * KX, (b[3] - b[1]) * KZ
        w, d = abs(w * math.cos(az)) + abs(d * math.sin(az)), abs(d * math.cos(az)) + abs(w * math.sin(az))
        aspect = F["width"] / F["height"]
        dist = max(w / (2 * TAN * aspect * F["fit"][0]), d * math.sin(el) / (2 * TAN * F["fit"][1]))
        dist *= {"region": 1.45}.get(name, 1.0) / c.get("zoom", 1)
        return [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2, round(dist, 2), c.get("el", 40), c.get("az", 0)]

    kf, heroes, pins, tambons, marks, t, prev = [], [], [], [], [], 0.0, None
    fx = {k: 1e6 for k in ("streamStart", "streamEnd", "treesStart", "treesEnd", "cloudsStart", "cloudsEnd", "birdsStart", "birdsEnd", "headerIn")}
    for k in ("streamEnd", "treesEnd", "cloudsEnd", "birdsEnd"): fx[k] += 1
    fx["riseSec"] = 2.0
    for s in shots["shots"]:
        dur = s["seconds"] if "seconds" in s else s["beats"] * beat
        end, cam = t + dur, s["camera"]
        if "from" in cam: start = framing(cam["from"])
        elif prev: start = prev
        else: errors.append(f"{s['id']}: first shot needs camera.from"); start = framing(cam["to"])
        to = framing(cam["to"])
        ease = cam.get("ease", "inout")
        kf.append([round(t, 3), *start, ease])
        if "beats" in cam:  # the move lands early and the camera holds still for the rest of the shot
            if cam["beats"] * beat >= dur: errors.append(f"{s['id']}: camera.beats must be shorter than the shot")
            kf.append([round(t + cam["beats"] * beat, 3), *to, ease])
        kf.append([round(end, 3), *to, ease])
        prev = to
        marks.append(dict(id=s["id"], a=round(t, 3), b=round(end, 3), cut=bool(s.get("cut"))))
        ti = s.get("title")
        if ti:
            bad = set(ti) - {"kicker", "main", "main2", "sub"}
            if bad: errors.append(f"{s['id']}: unknown title field {sorted(map(str, bad))} (text with a comma needs quotes)")
            text = " ".join(str(ti.get(k, "")) for k in ("kicker", "main", "main2", "sub"))
            need = visible(text) / CPS + .5
            if dur - .5 < need: errors.append(f"{s['id']}: title needs {need:.1f}s to read, shot is {dur:.1f}s")
            if re.search(r"\d", text) and not s.get("source"): errors.append(f"{s['id']}: number on screen without `source`")
            first = -1 if t == 0 else round(t + .15, 3)  # the first title is up on frame 0, which is also the thumbnail
            heroes.append(dict(a=first, b=round(end + (9 if s is shots['shots'][-1] else -.1), 3), **ti))  # last title stays up
        if s.get("source") and s["source"] not in facts: errors.append(f"{s['id']}: unknown source {s['source']}")
        L = s.get("layers", {})
        if L.get("stream"): fx["streamStart"], fx["streamEnd"] = t, t + L["stream"] * beat
        if L.get("trees"): fx["treesStart"], fx["treesEnd"] = t, t + L["trees"] * beat
        if L.get("clouds"): fx["cloudsStart"], fx["cloudsEnd"] = t, end
        for pid in L.get("pins", []): pins.append(dict(facts["places"][pid], id=pid, a=t + beat, b=end))
        if L.get("tambons"):
            for i, tb in enumerate(sorted(geo["tambons"], key=lambda x: -sum(p[1] for p in x["c"]) / len(x["c"]))):
                a = t + (i + 1) * beat
                if a + 1 > end: errors.append(f"{s['id']}: tambon {i + 1} has under 1s on screen")
                r = tb["c"]; A = cx = cy = 0
                for (x1, y1), (x2, y2) in zip(r, r[1:] + r[:1]):
                    q = x1 * y2 - x2 * y1; A += q; cx += (x1 + x2) * q; cy += (y1 + y2) * q
                tambons.append(dict(code=tb["code"], ring=r + r[:1], a=a, b=end))
                pins.append(dict(id=tb["code"], kind="area", label=tb["name"].replace("ตำบล", "ต."), lon=cx / (3 * A), lat=cy / (3 * A), a=a, b=end))
        t = end
    if marks[0]["b"] > 4: warns.append("hook is longer than 4s")
    ui = theme["ui"]
    for a, b in (("ink", "bg"), ("dim", "bg"), ("accent", "bg"), ("accentInk", "accent")):
        if contrast(ui[a], ui[b]) < 4.5: errors.append(f"theme: {a} on {b} contrast {contrast(ui[a], ui[b]):.1f} < 4.5")
    return dict(cfg=dict(width=F["width"], height=F["height"], shift=F["shift"], theme=theme["map"], tambons=tambons,
                         look=theme.get("look"), lens=theme.get("lens", 42), shots=marks),
                ui=ui, fonts=theme["fonts"], format=fmt, brand=shots["brand"], fps=shots["fps"], shots=marks, beat=beat,
                story=dict(duration=round(t, 3), captions=shots.get("captions", []), heroes=heroes, chips=[], pins=pins, kf=kf, fx=fx)), errors, warns


def guide_audio(out, d):
    """Synthesised pulse + whoosh on every shot change, so pacing can be judged. Replace with real music/voice."""
    import numpy as np
    sr, dur = 48000, d["story"]["duration"]; n = int(sr * dur); x = np.zeros(n); rng = np.random.default_rng(1)
    def add(at, y):
        i = max(0, int(at * sr)); y = y[:n - i]; x[i:i + len(y)] += y
    tt = np.arange(int(sr * .9)) / sr; scale = [220, 261.63, 329.63, 392, 329.63, 261.63]
    for k in range(int(dur / d["beat"])):
        f = scale[k % 6]; add(k * d["beat"], .22 * np.exp(-tt * 5) * (np.sin(2 * np.pi * f * tt) + .3 * np.sin(4 * np.pi * f * tt)))
        if k % 2 == 0: add(k * d["beat"], .35 * np.exp(-tt * 14) * np.sin(2 * np.pi * (48 + 40 * np.exp(-tt * 30)) * tt))
    m = int(sr * .7); env = np.sin(np.linspace(0, np.pi, m)) ** 3
    for s in d["shots"][1:]: add(s["a"] - .35, .5 * env * np.convolve(rng.normal(size=m), np.ones(24) / 24, "same"))
    x *= np.minimum(1, np.minimum(np.arange(n) / (sr * .05), (n - np.arange(n)) / (sr * .8)))
    with wave.open(str(out), "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes((x / abs(x).max() * .8 * 32767).astype("<i2").tobytes())


if __name__ == "__main__":
    ap = argparse.ArgumentParser(); ap.add_argument("shots"); ap.add_argument("--theme", default="wsm-amber"); ap.add_argument("--format", default="9x16", choices=FORMATS)
    a = ap.parse_args()
    data, errors, warns = compile_story(load(HERE / f"shots/{a.shots}.yaml"), load(HERE / f"themes/{a.theme}.yaml"), a.format, load(HERE / "facts.yaml"))
    for w in warns: print("warn:", w)
    if errors: sys.exit("\n".join("error: " + e for e in errors))
    out = WEB / "studio"; out.mkdir(exist_ok=True); name = f"{a.shots}.{a.theme}.{a.format}"
    (out / f"{name}.json").write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
    guide_audio(out / f"{name}.wav", data)
    print(name, f"{data['story']['duration']}s", " ".join(f"{s['id']}@{s['a']:g}" for s in data["shots"]))
