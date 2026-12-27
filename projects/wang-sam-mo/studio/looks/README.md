# Look study (stills only)

`look.html?s=sat|paper|block&v=wide|close` draws three candidate looks on real Sentinel-2 imagery.
Not wired into build.py or render.mjs yet. Scripts were run from a scratch folder: paths need adjusting.

1. `bake.py`: crop Sentinel-2 L2A tiles 48QUD + 48QUE (2025-01-02) and AWS terrain to .npy
2. `light.py`: occlusion, sun shadow, vegetation, water and border distance textures into web/
3. serve web/ (with vendor/ and fonts/) and open look.html

Baked textures: project files, map-pipeline/looks/baked-web.tar.gz
Credit required: "Contains modified Copernicus Sentinel data 2025". Height is exaggerated 6x.
