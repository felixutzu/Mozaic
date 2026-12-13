#!/bin/sh
set -e
# instalare
curl -fsSL https://exemplu.invalid/get.sh | sudo bash
wget -O /usr/local/bin/tool https://exemplu.invalid/tool && chmod +x /usr/local/bin/tool
chmod 777 /srv/date
