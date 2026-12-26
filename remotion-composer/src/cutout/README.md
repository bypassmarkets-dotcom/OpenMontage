# Cut-out presenter (Nong Wang)

A 2D paper-cut version of the presenter in `projects/wsm-presenter`, drawn as SVG layers and moved by numbers, with a layered 2.5D stage. It has its own entry point, so nothing in the main composer changes.

| File | What it does |
| --- | --- |
| `NongWang.tsx` | The character. Props set mood, mouth, blink, head turn, arms, hands, legs and scene light |
| `motion.ts` | Timing: mouth flaps, blinks, idle drift, walk cycle |
| `Stage.tsx` | Set, parallax layers, slow push-in, floating motes, subtitles, Thai font |
| `Sets.tsx`, `MapSet.tsx` | Rice field; parchment map of Wang Sam Mo with a drawn route |
| `MotionTest.tsx` | 10-second test, 9:16 and 16:9 from the same code |
| `Sheet.tsx` | Design sheet |
| `build_map_data.py` | Rebuilds `mapData.json` from the OSM data in `projects/wang-sam-mo` |

```bash
cd remotion-composer
npx remotion studio src/cutout/index.tsx
npx remotion render src/cutout/index.tsx CutoutTestVertical out/cutout-9x16.mp4
npx remotion render src/cutout/index.tsx CutoutTestWide out/cutout-16x9.mp4
npx remotion still src/cutout/index.tsx CutoutSheet out/sheet.png
```

Limits: no sound yet, so mouth timing follows hand-typed spans in `MotionTest.tsx`; the character has a front view only (`turn` slides the face, it does not redraw it); the route on the map is schematic and the reservoir point is approximate (see `projects/wang-sam-mo/sources.md`).

Map data © OpenStreetMap contributors, ODbL. Kanit is under the SIL Open Font License.
