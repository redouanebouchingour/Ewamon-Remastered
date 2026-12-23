#!/usr/bin/env bash
# Joins the frames scripts/film-title.mjs shot into the title screen's loop: crossfades of a second, the last one into the
# first shot again, so the end meets the start. Usage: scripts/film-title.sh <dir with title_1 title_2 title_3>
set -euo pipefail
src="$1"; out="$(cd "$(dirname "$0")/.." && pwd)/packages/client/public/film"
in=(); for k in 1 2 3; do in+=(-framerate 30 -i "$src/title_$k/%04d.jpg"); done
# 3 shots of 6 s; the first second of shot 1 is cut off the front and faded in at the end
# the engine's film grain costs more bits than the picture: filtered out
graph="[0:v]split[a][b];[a]trim=start=1,setpts=PTS-STARTPTS[a1];[b]trim=end=1,setpts=PTS-STARTPTS[a0];[a1][1:v]xfade=transition=fade:duration=1:offset=4[ab];[ab][2:v]xfade=transition=fade:duration=1:offset=9[abc];[abc][a0]xfade=transition=fade:duration=1:offset=14,hqdn3d=3:2:6:4,format=yuv420p[v]"
ffmpeg -v error -y "${in[@]}" -filter_complex "$graph" -map "[v]" -an -c:v libvpx-vp9 -crf 54 -b:v 0 -g 240 -row-mt 1 -cpu-used 3 "$out/title.webm" &
ffmpeg -v error -y "${in[@]}" -filter_complex "$graph" -map "[v]" -an -c:v libx264 -preset slow -crf 29 -movflags +faststart "$out/title.mp4" &
wait
ls -la "$out"/title.*
