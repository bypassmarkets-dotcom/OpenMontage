#!/usr/bin/env bash
# Encode the rendered frames + the supplied voiceover into the final 9:16 MP4.
set -e
cd "$(dirname "$0")"
export LD_LIBRARY_PATH=/tmp/sysroot/usr/lib/x86_64-linux-gnu:/tmp/sysroot/lib/x86_64-linux-gnu
FF=render/node_modules/ffmpeg-static/ffmpeg
mkdir -p output
N=$(ls frames/f_*.jpg | wc -l)
echo "frames: $N"
"$FF" -y -hide_banner -loglevel warning \
  -framerate 24 -start_number 0 -i frames/f_%05d.jpg \
  -i voiceover/uIepDRrA.mp3 \
  -vf "scale=1080:1920:flags=lanczos,unsharp=5:5:0.35:5:5:0.0,format=yuv420p" \
  -c:v libx264 -preset medium -crf 17 -profile:v high -level 4.2 -r 24 -g 48 \
  -c:a aac -b:a 192k -ar 48000 -ac 2 \
  -movflags +faststart -metadata title="Tour The Wang — อ.วังสามหมอ จ.อุดรธานี (3D Map)" \
  output/wang-sam-mo-3dmap-9x16.mp4
echo "encoded"
