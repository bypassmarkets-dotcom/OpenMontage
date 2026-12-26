# น้องวัง (Nong Wang), 3D presenter

Original stylised presenter for educational videos, built entirely from code. No downloaded assets.

| File | Purpose |
|---|---|
| `design.json` | name and palette; edit a hex value and rebuild |
| `build_presenter.py` | mesh, rig, face controls, poses, lighting, renders |
| `sheet/` | design sheet (HTML to PNG/PDF, Kanit from `projects/wang-sam-mo`) |

## Build

Tested with Blender 4.5.18 LTS and 5.2.6 through the `bpy` wheel. The `blender -b` form uses the same argument
handling but has not been run.

```bash
uv venv --python 3.11 .venv && uv pip install --python .venv/bin/python bpy==4.5.18
.venv/bin/python build_presenter.py --render none                 # out/nong-wang.blend only
.venv/bin/python build_presenter.py --render turn,faces,poses     # transparent PNG stills
.venv/bin/python build_presenter.py --render demo --scale 0.5     # 150-frame rig test, RGBA PNG sequence
node sheet/render_sheet.js                                        # after --render all
blender -b -P build_presenter.py -- --render hero                 # with a Blender install
```

Renders use Cycles, film transparent, 30 fps, Khronos PBR Neutral view transform. `clip_camera()` is a fixed 9:16
overlay camera with the feet 60 px above the bottom edge of a 1920 px frame.

## Rig

`NongWang_Rig`: 43 bones. Arms and fingers are FK, legs are IK (`foot_ik.L/R`, `knee_pole.L/R`), and `hair` can be
keyed for overlap. Face controls are custom properties on the armature object, 0 to 1 (`look_x`, `look_y` are -1 to 1):

- eyes: `blink_L` `blink_R` `eye_wide` `squint` `look_x` `look_y`
- brows: `brow_up` `brow_up_L` `brow_angry` `brow_sad`
- mouth: `smile` `grin` `sad` `mouth_side`; visemes `vis_A` `vis_E` `vis_O` `vis_U` `vis_M` `vis_F`

Use one mouth shape at full strength at a time. `EXPRESSIONS` and `POSES` in the script hold ready-made presets.
If drivers do not run in the Blender UI, allow "Auto Run Python Scripts" for the file.

## Known limits

- No arm IK, no GLB export, no automatic lip sync yet; visemes are keyed by hand or from a timing file.
- About 340k triangles: intended for offline rendering, not real time.
