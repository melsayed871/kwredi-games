#!/bin/bash
# Turn a song into a seamless game loop: start at FROM, repeat every PERIOD seconds (a whole number of bars).
# The music just after the loop end is crossfaded into the start, and the loudness is set with one fixed gain.
#   scripts/make_loop.sh song.mp3 24.822 52.3637 music/menu.mp3
set -euo pipefail
SRC="$1"; FROM="$2"; P="$3"; OUT="$4"; X=1.2; LUFS=-16
END=$(awk -v a="$FROM" -v p="$P" -v x="$X" 'BEGIN{printf "%.5f", a+p+x}'); ALL=$(awk -v p="$P" -v x="$X" 'BEGIN{printf "%.5f", p+x}')
F="[0:a]aresample=44100,atrim=${FROM}:${END},asetpts=PTS-STARTPTS,asplit=3[a][b][c];\
[a]atrim=0:${X},asetpts=PTS-STARTPTS[head];[b]atrim=${X}:${P},asetpts=PTS-STARTPTS[mid];[c]atrim=${P}:${ALL},asetpts=PTS-STARTPTS[tail];\
[tail][head]acrossfade=d=${X}:c1=qsin:c2=qsin[join];[join][mid]concat=n=2:v=0:a=1"
I=$(ffmpeg -hide_banner -nostats -nostdin -threads 1 -i "$SRC" -filter_complex "$F,ebur128=framelog=quiet[o]" -map "[o]" -f null - 2>&1 | awk '$1=="I:"{v=$2} END{print v}')
G=$(awk -v t="$LUFS" -v i="$I" 'BEGIN{printf "%.2f", t-i}')
ffmpeg -hide_banner -loglevel error -nostdin -y -threads 1 -i "$SRC" -filter_complex "$F,volume=${G}dB[o]" -map "[o]" -map_metadata -1 -c:a libmp3lame -b:a 112k "$OUT"
echo "$OUT gain ${G} dB $(ffprobe -v error -show_entries format=duration,size -of csv=p=0 "$OUT")"
