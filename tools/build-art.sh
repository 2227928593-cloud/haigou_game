#!/bin/sh
# Converts the source art in art/ to the WebP files the game loads. Sizes never change,
# because render.js crops sprites by pixel position.
#
#   sh tools/build-art.sh            every image
#   sh tools/build-art.sh loot seals only these
#
# Needs cwebp (brew install webp, or the libwebp download from Google).
set -e
cd "$(dirname "$0")/.."

# Backgrounds and portraits hide compression well. Sprites and icons are scaled up on
# hard pixel edges, so they get a higher quality. Transparency is always lossless.
convert() {
  case "$1" in
    pier|coldstore|research-lab|cargo-yard|tapes) quality=86 ;;
    *) quality=92 ;;
  esac
  cwebp -quiet -m 6 -sharp_yuv -q "$quality" -alpha_q 100 "art/$1.png" -o "$1.webp"
}

if [ $# -eq 0 ]; then
  # bloodtide.png is the cover. seal.jpg and harbor.jpg were cut from it.
  set -- $(cd art && ls *.png | sed 's/\.png$//' | grep -v '^bloodtide$')
fi
pids=
for name in "$@"; do
  convert "$name" & pids="$pids $!"
  # Four at a time keeps the machine usable.
  set -- $pids; if [ $# -ge 4 ]; then wait "$1"; shift; pids="$*"; fi
done
for pid in $pids; do wait "$pid"; done
ls -l ./*.webp | awk '{ total += $5 } END { printf "%d files, %.1f MB\n", NR, total / 1048576 }'
