#!/bin/sh
set -eu
docker run --rm --init --network none --memory 2g --cpus 2 --shm-size=256m \
  --tmpfs /state:uid=1000,gid=1000 --tmpfs /data/home:uid=1000,gid=1000 \
  -v "$PWD/tests:/app/tests:ro" "${1:-mozaic-preview:local}" sh tests/check.sh
