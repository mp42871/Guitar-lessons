"""Put the new hand into the example lesson page"""
import re
L = '/tmp/claude-0/s/939347365559/scratchpad/lesson3d/'; s = open(L+'site/index.html').read()
a = s.index('/* ---------- hand ---------- */'); b = s.index('/* ---------- moving the hand'); s = s[:a]+open('hand.js').read()+s[b:]
def rep(o, n, cnt=1):
    global s
    assert s.count(o) >= 1, o[:80]; assert cnt == 0 or s.count(o) == cnt, (s.count(o), o[:80]); s = s.replace(o, n)
rep('!window.HAND_GLB', '!window.HAND2 || !window.HAND2_SKIN'); rep('<script src="hand-data.js"></script>', '<script src="hand-data.js"></script>\n<script src="skin-data.js"></script>'); rep('!THREE.GLTFLoader || ', '')
s = re.sub(r'<script src="[^"]*GLTFLoader\.js"[^>]*></script>\n', '', s)
# one key light in the same place as the baked light
rep("key.position.set(-22, 30, 44); key.target.position.set(-8, -1, 0);", "key.position.set(-19, 19, 42); key.target.position.set(-7.5, -1.5, 0);")
# poses carry the light with them
a = s.index('let poses = POSES'); b = s.index('let SPEED = 0.75;'); s = s[:a]+'''let poses = POSES, curX = null, curL = null, seg = null, queue = [], cur = 'G';
const ease = u => u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
const last_ = () => queue.length ? queue[queue.length - 1] : seg;
const endX = () => queue.length ? queue[queue.length - 1].x : seg ? seg.to : curX;
const endL = () => queue.length ? queue[queue.length - 1].l : seg ? seg.toL : curL;
const lightOf = (name, on) => ({ w: { [name]: 1 }, p: { index: on, middle: on, ring: on } });
function moveTo(x, dur, onStart, l) { queue.push({ x: x.slice(), dur, onStart, l: l || endL() }); }
function withFinger(base, name, f, lifted) {
  const x = base.slice(), src = poses[name][lifted ? 'lifted' : 'pressed'], i = FIDX[f];
  for (let k = 0; k < 4; k++) x[i + k] = src[i + k];
  return x;
}
const withPress = (l, name, f) => ({ w: { [name]: 1 }, p: Object.assign({}, l.p, { [f]: 1 }) });
function mixLight(a, b, e) {
  const w = {}, p = {}; for (const k in a.w) w[k] = a.w[k] * (1 - e); for (const k in b.w) w[k] = (w[k] || 0) + b.w[k] * e;
  for (const f of ['index', 'middle', 'ring']) p[f] = a.p[f] + (b.p[f] - a.p[f]) * e;
  return { w, p };
}
function pressStrings(x, l) { // the string dips under a finger that is close to the board
  const down = {}; for (const c in l.w) { const ch = CHORDS[c]; for (const f in ch.press) { const [st, n] = ch.press[f], d = l.w[c] * l.p[f]; if (d > (down[st] ? down[st].d : 0.02)) down[st] = { d, n, x: fretX(n) + 0.92 }; } }
  for (const st in strings) { const u = strings[st].mat.userData.u, q = down[st]; u.uDip.value = q ? clamp((q.d - 0.8) / 0.2, 0, 1) : 0; if (q) { u.uFinger.value = q.x; u.uFret.value = fretX(q.n); } }
}
function showPose(x, l) { applyPose(x); showLight(l); pressStrings(x, l); }
'''+s[b:]
rep("moveTo(withFinger(endX(), name, f), 700 * slow(), () => { activeFinger(f); if (ping) setTimeout(() => pingString(name, CHORDS[name].press[f][0]), 520 * slow()); });",
    "moveTo(withFinger(endX(), name, f), 700 * slow(), () => { activeFinger(f); if (ping) setTimeout(() => pingString(name, CHORDS[name].press[f][0]), 520 * slow()); }, withPress(endL(), name, f));")
rep("function lift() { moveTo(poses[cur].lifted, 450 * slow()); }", "function lift() { moveTo(poses[cur].lifted, 450 * slow(), null, lightOf(cur, 0)); }")
rep("setTimeout(() => pingString(to, CHORDS[to].press[lead][0]), 760 * slow()); });", "setTimeout(() => pingString(to, CHORDS[to].press[lead][0]), 760 * slow()); }, withPress(lightOf(to, 0), to, lead));")
rep("moveTo(poses[a].lifted, beat * 0.25);", "moveTo(poses[a].lifted, beat * 0.25, null, lightOf(a, 0));")
rep("beat * 0.45, () => setChord(b));", "beat * 0.45, () => setChord(b), withPress(lightOf(b, 0), b, lead));")
rep("moveTo(poses[b].pressed, beat * 0.3);", "moveTo(poses[b].pressed, beat * 0.3, null, lightOf(b, 1));")
rep("moveTo(poses[name][pressed ? 'pressed' : 'lifted'], 500);", "moveTo(poses[name][pressed ? 'pressed' : 'lifted'], 500, null, lightOf(name, pressed ? 1 : 0));")
rep("skinMat.color.set(c); nailMat.color.set(c).lerp(NAIL_TINT, 0.38);", "setSkin(c);"); rep("nailMat.color.set(SKINS[1]).lerp(NAIL_TINT, 0.38);\n", "")
rep("seg = { from: curX.slice(), to: q.x, t0: now, dur: reduce ? 1 : q.dur };", "seg = { from: curX.slice(), to: q.x, fromL: curL, toL: q.l, t0: now, dur: reduce ? 1 : q.dur };")
rep("showPose(curX);\n      if (u >= 1) seg = null;", "curL = u >= 1 ? seg.toL : mixLight(seg.fromL, seg.toL, e);\n      showPose(curX, curL);\n      if (u >= 1) seg = null;")
rep("  renderer.render(scene, camera);\n  requestAnimationFrame(frame);", "  skinU.uKey.value.copy(key.position).sub(key.target.position).applyQuaternion(world.quaternion).normalize();\n  renderer.render(scene, camera);\n  requestAnimationFrame(frame);")
# strings: enough points to vibrate and to dip under a fingertip
rep("new THREE.CylinderGeometry(r, r, L, seg, 1)", "new THREE.CylinderGeometry(r, r, L, seg, rows || 1)"); rep("function rod(a, b, r, mat, seg = 10) {", "function rod(a, b, r, mat, seg = 10, rows = 1) {"); rep("const main = rod(a, b, r, mat, 10);", "const main = rod(a, b, r, mat, 10, 320);")
rep("uLen: { value: 1 }, uL: { value: 1 } };", "uLen: { value: 1 }, uL: { value: 1 }, uDip: { value: 0 }, uFinger: { value: 0 }, uFret: { value: 0 }, uHigh: { value: 0.17 }, uRad: { value: 0.03 } };")
rep("uniform float uL;\\n'", "uniform float uL;uniform float uDip;uniform float uFinger;uniform float uFret;uniform float uHigh;uniform float uRad;\\n'")
rep("transformed.x += uAmp * sin(3.14159*uu) * sin(uPh);');", "transformed.x += uAmp * sin(3.14159*uu) * sin(uPh);\\nfloat sx = position.y - uL*0.5; float lowF = uHigh - uRad - 0.05, lowN = uHigh - uRad - 0.105;\\nfloat dip = sx > uFinger ? lowF * sx / uFinger : sx > uFret ? mix(lowN, lowF, (sx - uFret)/(uFinger - uFret)) : lowN * (1.0 - (uFret - sx)/(uL + uFret));\\ntransformed.z -= uDip * dip;');")
rep("mat.userData.u.uL.value = main.L;", "mat.userData.u.uL.value = main.L; mat.userData.u.uRad.value = r;")
rep("angle: { p: [14, 9, 25], t: [-8.5, -1.2, 0.5] }", "angle: { p: [9.5, 6.5, 24.5], t: [-7.0, -2.0, 0.3] }"); rep("front: { p: [-7.5, -2, 47], t: [-7.5, -1, 0] }", "front: { p: [-7.0, -2.5, 38], t: [-7.0, -2.6, 0] }")
rep("player: { p: [12, -26, 30], t: [-7, 0, 0.5], turn: true }", "player: { p: [6, -19, 26], t: [-7, -0.6, 0.5], turn: true }"); rep("close: { p: [5, 6, 13], t: [-8.5, -0.3, 1] }", "close: { p: [4.5, 3.6, 15], t: [-7.0, -1.2, 0.9] }")
rep("const FRET_BACK = 0.95;", "const FRET_BACK = 0.92, STAGGER = { D: { index: 1.45, middle: 0.7 } }; // two fingers in one fret sit staggered"); rep("const target = (s, n) => { const x = fretX(n) + FRET_BACK;", "const target = (s, n, back = FRET_BACK) => { const x = fretX(n) + back;")
rep("const p = target(...ch.press[f]);", "const p = target(...ch.press[f], (STAGGER[name] || {})[f]);")
rep("x: fretX(n) + 0.92 }", "x: fretX(n) + ((STAGGER[c] || {})[f] || FRET_BACK) }")
rep("new THREE.DirectionalLight('#a9c0ff', 0.9)", "new THREE.DirectionalLight('#d3def5', 0.5)")
s = s.replace('</style>', '/* badge plate */ #badge{background:rgba(16,24,38,.72);border-radius:12px;padding:2px 14px 4px}\n</style>', 1)
rep("key.shadow.mapSize.set(2048, 2048);", "key.shadow.mapSize.set(3072, 2368);"); rep("{ left: -26, right: 26, top: 22, bottom: -22, near: 10, far: 130 }", "{ left: -42, right: 36, top: 22, bottom: -38, near: 10, far: 150 }")
# start-up
a = s.index("setChord('G');\ntry {"); b = s.index("requestAnimationFrame(frame);\n})();"); s = s[:a]+'''setChord('G');
Promise.resolve().then(() => { buildHand(); return Promise.all(waitTex); }).then(() => {
  curX = poses.G.lifted.slice(); curL = lightOf('G', 0); showPose(curX, curL);
  window.__hand = { applyX: (x, l) => { queue = []; seg = null; curX = x.slice(); curL = l || curL; showPose(curX, curL); }, lightOf, camera, controls, fk, setView, snapTo, play, stop, setSkin, SKINS, skinMat, skinU, renderer, scene, key, handMesh, bones, get poses() { return poses; }, get cur() { return cur; }, get busy() { return !!seg || queue.length > 0; } };
  ready = true; statusEl.hidden = true;
  markStep(0);
  // show the finished G straight away, one finger at a time, without sound
  for (const f of CHORDS.G.order) place('G', f, false);
  whenIdle(() => activeFinger(null), token);
}).catch(e => { say('The hand could not be drawn: ' + e.message); console.error(e); });
'''+s[b:]
s = re.sub(r'(<p class="credit">).*?(</p>)', r'\1Hand: shape based on MakeHuman (CC0), then re-jointed, sculpted, painted and lit for this app. 3D engine: three.js, MIT license. The guitar is drawn by code.\2', s, flags=re.S)
rep("The hand positions for G, C and D were worked out ahead of time by the posing code and saved with the lesson, as the design describes. The lesson only plays them back, so it opens quickly and every fingertip is exactly on its string and fret.", "Code worked out where every joint goes for G, C and D, checked that each fingertip lands on its string and fret, and calculated how soft light falls on the skin. The lesson plays that back live, so you can turn the hand to see it from any side.")
open('site/index.html', 'w').write(s); print('page', len(s)//1024, 'KB', [w for w in ('HAND_GLB', 'nailMat', 'sleevePivot', 'solveChord', 'HS ', 'contact(') if w in s])
