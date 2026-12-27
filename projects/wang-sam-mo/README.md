# Tour The Wang — อ.วังสามหมอ จ.อุดรธานี · 3D Map (9:16)

A 4:42 vertical (1080×1920, 24 fps) map film built to the supplied Thai voiceover
(`voiceover/uIepDRrA.mp3`, 282.04 s). The visual is a real-terrain 3D model of Wang Sam Mo
district, Udon Thani, with a camera path, timed captions and info cards synced to the recording.

## Deliverable (made locally by the render, not committed)
- `output/wang-sam-mo-3dmap-9x16.mp4` — final H.264/AAC 1080×1920 video with the original voiceover (≈365 MB, too large for plain GitHub — use Releases or Git LFS if you want it in the repo)
- `output/cover.jpg` — cover frame (t = 104 s)
- `previews/` — review frames from the render

## Stills in the repo
`stills/` holds six frames taken from the final MP4 (intro 27 s, layers 72 s, district 104 s, formats 160 s, free 209 s, closing 281 s) and `stills/cover.jpg`. Nothing in the repo is a rendered output that cannot be rebuilt from the code.

## Not committed (kept on the build machine)
`frames/` (6762 JPEG frames, 1.5 GB), `output/` (final MP4), `previews/`, `render/node_modules/`, and `voiceover/` (the creator's recording and its raw transcript). To re-render, drop the recording back in at `voiceover/uIepDRrA.mp3` and run the three commands below.

## What is in the film
| Time | Beat | Map action |
|---|---|---|
| 0:00 | Hook + title | Terrain rises out of the dark; gold district outline; **อ.วังสามหมอ · จ.อุดรธานี** title card |
| 0:06–0:37 | "Our home has stories" / Tour The Wang concept | Orbit over the district; 3 place pins drop in (ที่ว่าการอำเภอ, อ่างเก็บน้ำลำพันชาด, วนอุทยานวังสามหมอ) |
| 0:37–0:56 | What we present | Chips: วิดีโอ, ภาพเคลื่อนไหว, แผนที่ดิจิทัล, แผนที่ 3 มิติ; higher top-down camera |
| 0:56–1:36 | Data layers | Forest grows in (66 s), layer list builds: ภูมิประเทศ, เส้นทางน้ำ, สภาพอากาศ/กลุ่มเมฆ, แสงแดด, นกและสิ่งมีชีวิต; clouds drift, birds circle, sun swings |
| 1:36–2:14 | District reveal | Lam Phan Chat stream draws from its source (NE) down to the reservoir; stats card (727 ตร.กม., 6 ตำบล, 72 หมู่บ้าน, 58,538 คน ปี 2565); history / ชาวผู้ไทย card |
| 2:14–2:58 | Media formats & AI | Chips for outputs and "จากภาพถ่าย → เรื่องราว", "AI ช่วยคิด ออกแบบ สร้างสรรค์" |
| 2:58–3:54 | For everyone | "ทุกคนทำได้", audience chips, "ทำ · ค้นคว้า · ทดลอง · เรียนรู้" |
| 3:54–4:26 | Free & accessible | Giant "ฟรี" badge, "ไม่ต้องมีพื้นฐาน" list, "ทุกคนเข้าถึงได้", how-to question chips, page follow card |
| 4:26–4:42 | Closing | 13 s pause → **TOUR THE WANG · ฟรี ไม่มีค่าใช้จ่าย** title over the whole district |

## Project layout
- `voiceover/` — original upload (untouched), `scripe.txt` transcript
- `data/` — raw downloads: OSM district polygon (Nominatim), OSM water/streams (Overpass), AWS terrain tiles z12
- `web/` — editable scene: `index.html`, `style` inside it, `story.js` (captions, heroes, chips, pins, camera keyframes), `scene.js` (Three.js terrain, shaders, timeline), `fonts/`, `vendor/three/`
- `build_data.mjs` — tiles + OSM → `web/data/map.json`
- `render.mjs` — headless Chromium frame renderer (24 fps, 1080×1920)
- `finish.sh` — ffmpeg mux (frames + voiceover → MP4)
- `sources.md` — fact sources, data licences, flagged approximations and transcript repairs

## Re-render
```bash
cd web && python3 -m http.server 8765 &      # serve the scene
(cd render && npm ci)                         # playwright, three, pngjs, ffmpeg-static
# one-time: npx playwright install chromium   (needs Chromium + system libs)
node fetch_data.mjs && node build_data.mjs   # only to refresh OSM / elevation data (shipped in data/ and web/data/map.json)
cd .. && node render.mjs 0 6762 frames        # frames (restart-safe; skips existing files)
bash finish.sh                                # encode
```
On a normal desktop Chrome the scene can also be previewed live: `index.html?play` (add `?t=104` for a still).

## Studio: new clips from a shot list
`studio/` reuses the same terrain and boundaries for short clips. The original film's page (`index.html`) is unaffected.

| File | Controls |
|---|---|
| `studio/shots/<name>.yaml` | shot order, length in beats (`tempo.bpm`) or `seconds`, camera, titles, layers |
| `studio/themes/<name>.yaml` | brand colours and fonts for map and text |
| `studio/facts.yaml` | the source behind each figure on screen, and place coordinates |

```bash
python3 studio/build.py demo --theme wsm-amber --format 9x16      # 9x16, 16x9 or 1x1; checks the shot list
node studio/render.mjs demo.wsm-amber.9x16                        # output/demo.wsm-amber.9x16.mp4
```
`build.py` refuses a title too long to read in its shot, a number without a source, low-contrast theme colours, and tambon names with under 1 s on screen.
Preview while editing: serve `web/` and open `studio.html?c=demo.wsm-amber.9x16&play`. The audio is a synthesised guide beat, not final music.

**Satellite look.** A theme with `look: sat` (`wsm-cinema`) draws real Sentinel-2 imagery through `web/scene-sat.js` instead of `scene.js`. Bake its textures once; they are not in git:
```bash
python3 studio/bake_sat.py /path/to/cache       # needs numpy scipy pillow rasterio curl; downloads about 2.5 GB
python3 studio/build.py demo --theme wsm-cinema --format 9x16 && node studio/render.mjs demo.wsm-cinema.9x16
```
Heights are exaggerated 6x. Imagery is from January (dry season). Keep the Copernicus credit that the last shot shows.

Camera frames: `region`, `district`, `stream`, `tambon:<name>`, `place:<id>`; distance is worked out per format. `camera.beats` lands the move early and holds the camera still for the rest of the shot.

## Text and timing edits
All words live in `web/story.js` (`captions`, `heroes`, `chips`, `pins`, `kf`). Timings are seconds
on the 282 s recording. Frame grabs of the supplied transcript are cleaned; see `sources.md` for the
three spots that should be checked against the audio.

## Credits & licences
- Map data © OpenStreetMap contributors (ODbL 1.0)
- Satellite imagery: contains modified Copernicus Sentinel data 2025
- Terrain tiles: AWS Open Data "Terrain Tiles" (Mapzen terrarium)
- Font: Kanit (Cadson Demak, SIL Open Font License 1.1)
- Three.js (MIT)
- Voiceover: supplied by the creator (`voiceover/uIepDRrA.mp3`)
