# Chase notes, round after the 12:09 REVISE

Chosen: 1 (blocker), 3 (hull colour, attempt), 12 (gpucheck). Left for later: 2, 4-11, 13-16.

Changed (scenes/chase/entry.ts):
- Finding 1: the 28-30 s wide shot camera was at 16 m, inside the 20-78 m towers. Now rel(0,105,45) looking at rel(0,40,-200): above the towers, horizon and sun in view. Shot .anim/chase/out/chase-640x360-28.13.png; anim look: sky gradient, pale-yellow striped sun, horizon, camera clear of towers.
- Finding 3 (attempt): hero hull/trim split moved (trim only at |x|>0.9 of the wing span or z>0.8 of the tail, was 0.72 / 0.6). anim look on chase-640x360-2.5.png still says the main hull is grey-lavender with blue panels, cream only on one wing: NOT fixed. Cause not found; not lighting-confirmed.
- Finding 12: gpucheck rerun after the edit: all frames ok, 0.0-0.1% differing pixels (t=28.13 luma sw 0.596 gpu 0.595).
