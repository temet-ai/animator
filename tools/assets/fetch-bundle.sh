#!/usr/bin/env bash
# Download every model in a Poly Pizza bundle into library/<folder>, recording each model's
# licence (CC0 only when its page says Public Domain and names the author).
#   tools/assets/fetch-bundle.sh City-Kit-0CkvGrBJ0u kenney-city-kit Kenney
set -euo pipefail
b=$1; L="$(cd "$(dirname "$0")/../.." && pwd)/library/$2"; author=$3
mkdir -p "$L"; tmp=$(mktemp -d)
curl -sL -A "Mozilla/5.0" "https://poly.pizza/bundle/$b" -o "$tmp/b.html"
python3 -c "
import re,sys
s=open('$tmp/b.html').read(); seen=set()
for m in re.finditer(r'to=\"/m/([A-Za-z0-9]+)\">([^<]+)<',s):
    if m.group(1) not in seen: seen.add(m.group(1)); print(m.group(1)+'\t'+m.group(2))
" > "$tmp/l.tsv"
: > "$L/index.tsv"
while IFS=$'\t' read -r id name; do
  f=$(echo "$name" | tr 'A-Z ' 'a-z-' | tr -cd 'a-z0-9-')-$id.glb
  page=$(curl -sL -A "Mozilla/5.0" "https://poly.pizza/m/$id")
  url=$(printf '%s' "$page" | grep -oE 'https://static\.poly\.pizza/[0-9a-f-]+\.glb' | head -1 || true)
  lic="?"; [[ "$page" == *"Public Domain"* && "$page" == *"$author"* ]] && lic=CC0
  [[ -n "$url" && ! -s "$L/$f" ]] && curl -sL "$url" -o "$L/$f"
  [[ -s "$L/$f" ]] && printf "%s\t%s\t%s\t%s\n" "$f" "$name" "$lic" "https://poly.pizza/m/$id" >> "$L/index.tsv"
  sleep 0.4
done < "$tmp/l.tsv"
echo "$L: $(wc -l < "$tmp/l.tsv") listed, $(wc -l < "$L/index.tsv") fetched"
