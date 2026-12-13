#!/bin/sh
set -eu
# injectează helpers.js în fiecare sursă la marcajul //@HELPERS și scrie în lib/tex
cd "$(dirname "$0")"
for f in bule sticla gheata zapada; do
  [ -f $f.src.js ] || continue
  awk -v H=helpers.js -v C=cracks.js '/^\/\/@HELPERS/{while((getline l < H)>0) print l; next} /^\/\/@CRACKS/{while((getline l < C)>0) print l; next}{print}' $f.src.js > ../../../public/lib/tex/$f.js
done
