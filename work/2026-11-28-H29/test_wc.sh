#!/bin/bash
# Try tools/wiki_charts.py on one page per English-Wikipedia source; outputs go to wc/
cd "$(dirname "$0")/../.." && mkdir -p work/2026-11-28-H29/wc
while IFS= read -r t; do
  [ -z "$t" ] && continue
  f="work/2026-11-28-H29/wc/$(echo "$t" | tr -c 'A-Za-z0-9' '_' | cut -c1-80).json"
  echo "== $t"; timeout 240 python3 tools/wiki_charts.py "$t" --out "$f" 2>&1 | tail -2
done
