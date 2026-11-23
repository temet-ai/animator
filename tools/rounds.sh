#!/usr/bin/env bash
# Kit rounds on one scene with ONE investigator. Every round after the first is an ask-kit
# --continue follow-up, so the investigator keeps what it read and did (ask-kit resumes the same
# Claude session). Stops at PASS, or when majors plus blockers stop falling (then fix the kit).
#   tools/rounds.sh <scene> <rounds> [--resume]
#   --resume: round 1 continues the last ask too, instead of starting an investigator.
cd "$(dirname "$0")/.."
K=$(ls -d ~/.claude/plugins/cache/temet-ai/ask-kit/*/bin/ask-kit.mjs | sort -V | tail -1)
scene=$1; n=$2
score() { grep -oE "blockers [0-9]+, majors [0-9]+" .anim/$scene/out/review.md | awk '{s+=$2+$4} END{print s+0}'; }
busy() { pgrep -f "ask-kit.mjs ask --domain animator" >/dev/null || [ -f .anim/$scene/out/review.pending ]; }
wait_idle() { sleep 5; while busy; do sleep 15; done; }
wait_idle
prev=$(score); echo "start: majors+blockers $prev"
cont=""; [ "$3" = "--resume" ] && cont="--continue"
for r in $(seq 1 $n); do
  echo "=== round $r $(date +%T) ${cont:-new investigator}"
  if [ -n "$cont" ]; then
    q="Next round on $scene. The new review is .anim/$scene/out/review.md. Fix what it says as kit/roles/scene-builder.md says, then start the review."
  else
    q="Do the next round on the $scene scene (scenes/$scene), as kit/roles/scene-builder.md says."
  fi
  node "$K" ask --domain animator --backend claude --act $cont "$q" 2>&1 | tail -25
  cont="--continue"
  wait_idle
  mkdir -p scenes/$scene/reviews && cp .anim/$scene/out/review.md scenes/$scene/reviews/review-$(date +%H%M).md
  now=$(score)
  echo "--- review: $(tail -1 .anim/$scene/out/review.md), majors+blockers $prev -> $now"
  git add -A scenes/$scene && git commit -qm "$scene: kit round ($now majors and blockers)" || true
  tail -1 .anim/$scene/out/review.md | grep -q "^PASS" && break
  if [ "$now" -ge "$prev" ]; then echo "STOP: no fewer majors and blockers than before; fix the kit"; break; fi
  prev=$now
done
