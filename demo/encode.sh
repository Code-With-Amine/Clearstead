#!/usr/bin/env bash
# Turns the recorded frames into web video. Run after record.mjs.
set -euo pipefail
cd "$(dirname "$0")"
out=../website/public/media
input=(-v error -y -f concat -safe 0 -i frames/list.ffconcat)
ffmpeg "${input[@]}" -vf "fps=30,scale=1920:1080:in_range=pc:out_range=tv,format=yuv420p" -c:v libx264 -preset slow -crf 19 -movflags +faststart -an "$out/clearstead-demo.mp4" &
ffmpeg "${input[@]}" -vf "fps=30,scale=1920:1080:in_range=pc:out_range=tv,format=yuv420p" -c:v libvpx-vp9 -crf 33 -b:v 0 -row-mt 1 -cpu-used 3 -threads 4 -an "$out/clearstead-demo.webm" &
wait
ffmpeg -v error -y -ss 7 -i "$out/clearstead-demo.mp4" -frames:v 1 "$out/clearstead-poster.png"
ls -l "$out"
