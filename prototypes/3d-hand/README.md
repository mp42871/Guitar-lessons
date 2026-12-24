# 3D hand prototype

A throwaway prototype, not part of the app. It made the hand in the [example lesson](https://claude.ai/artifact/CPSpHpBLDB7FHXaa2yeLti), and it's kept here so the real hand tool (design document, sections 6.3 and 7) doesn't start from nothing.

The steps, in order:

1. `base.py` cuts a young woman's left hand out of the MakeHuman data (CC0). The result is saved in `base.npz`.
2. `rig.py` moves the joints to where real knuckles are and works out how the skin follows them.
3. `maps.sh` runs `sculpt.py`: nails, knuckle folds, tendons, veins and skin colour.
4. `solve.sh "G" "C" "D"` runs `pose.py`, which places the fingers. `lift.py` makes the lifted version and `setwrist.py` sets the wrist. The finished poses are in `poses/`. They were re-solved from an earlier version of themselves, so to repeat them, start from these files with the `from` option.
5. `bake.py` works out the light on the skin with Blender.
6. `export.py` packs everything for the browser, and `build.py` puts it into the lesson page with `hand.js`.

Checks: `motion.py` (hand through the neck), `fingers.py` (finger through finger), `check-match.js` (browser against solver), `check-flow.js` (whole lesson) and `check-phone.js` (narrow screen).

It needs Python with `bpy`, `numpy`, `scipy` and `pillow`, plus Node with Playwright. The folder paths inside the scripts point at the temporary workspace where it was made, so change those first.
