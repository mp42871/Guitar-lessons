/* ---------- hand: joint angles in, bone turns out. The poses were solved and checked ahead of time ---------- */
const HD = window.HAND2, HSC = HD.scale;
const un = (s, T) => new T(Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer);
const handGroup = new THREE.Group(); world.add(handGroup);
const FING = ['index', 'middle', 'ring', 'pinky'], FIDX = { index: 6, middle: 10, ring: 14, pinky: 18 };
const SKINS = ['#f1cdb4', '#deac92', '#c08a66', '#8f5e41', '#5d3c2a'];
const HJ = {}, HA = {};
for (const k in HD.joints) HJ[k] = new V3(...HD.joints[k]).multiplyScalar(HSC);
for (const k in HD.axes) HA[k] = HD.axes[k].map(a => new V3(...a));
const BACK = new V3(0, 0, 1);
const qv = v => { const a = v.length(); return a < 1e-9 ? new Q() : new Q().setFromAxisAngle(v.clone().divideScalar(a), a); };
const qa = (ax, a) => new Q().setFromAxisAngle(ax, a);
const originOf = b => (b === 'palm' || b === 'forearm') ? HJ.wrist : HJ[b];
function fk(x) {
  const R = {}, P = {};
  const rel = (b, par) => HJ[b].clone().sub(originOf(par)).applyQuaternion(R[par]).add(P[par]);
  R.palm = qv(new V3(x[3], x[4], x[5])); P.palm = new V3(x[0], x[1], x[2]);
  R.forearm = R.palm.clone().multiply(qv(new V3(x[29], x[30], x[31])).invert()); P.forearm = P.palm.clone();
  for (const f of FING) {
    const i = FIDX[f], b0 = f + '0', c = f === 'ring' ? x[22] : f === 'pinky' ? x[23] : 0;
    P[b0] = rel(b0, 'palm'); R[b0] = R.palm.clone().multiply(qa(HA[b0][1], c));
    for (let k = 1; k < 4; k++) {
      const b = f + k, par = f + (k - 1); P[b] = rel(b, par); R[b] = R[par].clone();
      if (k === 1) R[b].multiply(qa(BACK, x[i]));
      R[b].multiply(qa(HA[b][1], x[i + k]));
    }
    P[f + 'T'] = rel(f + 'T', f + '3');
  }
  const [d, fl] = HA.thumb1, n = new V3().crossVectors(d, fl);
  P.thumb1 = rel('thumb1', 'palm'); R.thumb1 = R.palm.clone().multiply(qv(fl.clone().multiplyScalar(x[24]).addScaledVector(n, x[25]).addScaledVector(d, x[26])));
  for (let k = 2; k < 4; k++) { const b = 'thumb' + k, par = 'thumb' + (k - 1); P[b] = rel(b, par); R[b] = R[par].clone().multiply(qa(HA[b][1], x[25 + k])); }
  P.thumbT = rel('thumbT', 'thumb3');
  return { R, P };
}

/* the drawn hand */
const waitTex = [];
function skinTex(name, srgb) {
  const t = new THREE.Texture(); t.flipY = false; t.anisotropy = Math.min(8, maxAniso); if (srgb) t.encoding = THREE.sRGBEncoding;
  const bytes = Uint8Array.from(atob(window.HAND2_SKIN[name]), c => c.charCodeAt(0));
  waitTex.push(createImageBitmap(new Blob([bytes], { type: 'image/jpeg' }), { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }).then(b => { t.image = b; t.needsUpdate = true; }));
  return t;
}
const skinMat = new THREE.MeshPhysicalMaterial({ map: skinTex('color', true), normalMap: skinTex('normal'), roughnessMap: skinTex('rough'), roughness: 1, metalness: 0, envMapIntensity: 0.55, specularIntensity: 0.85 });
const TINT_BASE = new THREE.Color('#deac92'), skinU = { uTint: { value: new THREE.Color(1, 1, 1) }, uKey: { value: new V3() }, uGain: { value: 1.0 } };
function setSkin(hex) { const c = new THREE.Color(hex); skinU.uTint.value.setRGB(c.r / TINT_BASE.r, c.g / TINT_BASE.g, c.b / TINT_BASE.b); }
skinMat.onBeforeCompile = sh => {
  Object.assign(sh.uniforms, skinU);
  sh.vertexShader = 'attribute vec3 aLight;varying vec3 vLight;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvLight = aLight;');
  sh.fragmentShader = 'varying vec3 vLight;uniform vec3 uTint;uniform vec3 uKey;uniform float uGain;\n' + sh.fragmentShader
    .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      float nailMask = smoothstep(0.37, 0.29, roughnessFactor);
      diffuseColor.rgb *= mix(uTint, sqrt(uTint), nailMask * 0.7);`)
    .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
      material.specularF90 = 0.3; // skin has a soft edge sheen, not a glassy one`)
    .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      // soft light was worked out ahead of time (it includes light passing through the skin); fine creases tilt it a little
      vec3 kd = normalize((viewMatrix * vec4(uKey, 0.0)).xyz);
      float tilt = dot(normal, kd) - dot(geometryNormal, kd);
      vec3 fine = clamp(1.0 + tilt * vec3(0.85, 1.25, 1.35), 0.35, 1.7);
      float open = smoothstep(0.10, 0.52, dot(vLight, vec3(0.35, 0.4, 0.25)));
      reflectedLight.directDiffuse = vec3(0.0);
      reflectedLight.indirectDiffuse = diffuseColor.rgb * mix(vec3(dot(vLight, vec3(0.4, 0.4, 0.2))), vLight, 0.8) * fine * uGain;
      reflectedLight.directSpecular *= open * open * smoothstep(0.15, 0.62, dot(geometryNormal, normalize(vViewPosition))); // the back light must not shine through the hand's edges
      reflectedLight.indirectSpecular *= open;`);
};
let bones = {}, handMesh = null, lightAttr = null, lightVid = null, LIGHT = {}, ownF = null, sleeve = null;
function buildHand() {
  const n = HD.count, p16 = un(HD.pos, Uint16Array), n8 = un(HD.nor, Int8Array), vid = un(HD.vid, Uint16Array), uv16 = un(HD.uv, Uint16Array), si0 = un(HD.si, Uint8Array), sw0 = un(HD.sw, Uint8Array), m = vid.length;
  const pos = new Float32Array(m * 3), nor = new Float32Array(m * 3), uv = new Float32Array(m * 2), si = new Uint8Array(m * 4), sw = new Uint8Array(m * 4);
  for (let i = 0; i < m; i++) {
    const v = vid[i];
    for (let k = 0; k < 3; k++) { pos[3 * i + k] = (HD.lo[k] + (HD.hi[k] - HD.lo[k]) * p16[3 * v + k] / 65535) * HSC; nor[3 * i + k] = n8[3 * v + k] / 127; }
    uv[2 * i] = uv16[2 * i] / 65535; uv[2 * i + 1] = uv16[2 * i + 1] / 65535;
    for (let k = 0; k < 4; k++) { si[4 * i + k] = si0[4 * v + k]; sw[4 * i + k] = sw0[4 * v + k]; }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4, true));
  lightAttr = new THREE.BufferAttribute(new Float32Array(m * 3), 3); lightAttr.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aLight', lightAttr); lightVid = vid;
  g.setIndex(new THREE.BufferAttribute(un(HD.idx, Uint16Array), 1));
  // which finger each point belongs to, so its light can follow that finger
  const fi = HD.bones.map(b => FING.findIndex(f => b.startsWith(f) && b[f.length] !== '0')); ownF = new Float32Array(n * 4);
  for (let v = 0; v < n; v++) for (let k = 0; k < 4; k++) { const f = fi[si0[4 * v + k]]; if (f >= 0) ownF[4 * v + f] += sw0[4 * v + k] / 255; }
  for (const c in HD.light) { LIGHT[c] = {}; for (const s in HD.light[c]) { const q = un(HD.light[c][s], Uint8Array), a = new Float32Array(q.length); for (let i = 0; i < a.length; i++) { const t = q[i] / 255; a[i] = t * t * HD.lightMax; } LIGHT[c][s] = a; } }
  const list = HD.bones.map(b => { const o = new THREE.Bone(); o.name = b; bones[b] = o; handGroup.add(o); return o; });
  const inv = HD.bones.map(b => { const o = originOf(b.endsWith('h') ? b.slice(0, -1) : b); return new THREE.Matrix4().makeTranslation(-o.x, -o.y, -o.z); });
  handMesh = new THREE.SkinnedMesh(g, skinMat); handMesh.frustumCulled = false; handMesh.castShadow = true; handMesh.receiveShadow = false;
  handGroup.add(handMesh); handMesh.bind(new THREE.Skeleton(list, inv), new THREE.Matrix4());
  buildSleeve();
}
function applyPose(x) {
  const { R, P } = fk(x);
  for (const b of HD.base) { bones[b].position.copy(P[b]); bones[b].quaternion.copy(R[b]); }
  for (const b of HD.half) { const h = bones[b + 'h']; h.position.copy(P[b]); h.quaternion.copy(R[HD.parent[b]]).slerp(R[b], 0.5); }
}
// light on the skin: a blend of the chords being left and reached, finger by finger
const lightNow = {};
function showLight(st) {
  const out = lightAttr.array, W = Object.entries(st.w).filter(e => e[1] > 0.001), pr = FING.map(f => st.p[f] || 0), mean = (pr[0] + pr[1] + pr[2]) / 3, n = HD.count, key = JSON.stringify([W, pr]);
  if (key === lightNow.key) return; lightNow.key = key; pr[3] = mean;
  const buf = lightNow.buf || (lightNow.buf = new Float32Array(n * 3)); buf.fill(0);
  for (const [c, w] of W) {
    const a = LIGHT[c].lifted, b = LIGHT[c].pressed;
    for (let v = 0, j = 0; v < n; v++) {
      const o = 4 * v, own = ownF[o] + ownF[o + 1] + ownF[o + 2] + ownF[o + 3], m = ownF[o] * pr[0] + ownF[o + 1] * pr[1] + ownF[o + 2] * pr[2] + ownF[o + 3] * pr[3] + (1 - own) * mean;
      for (let k = 0; k < 3; k++, j++) buf[j] += w * (a[j] + (b[j] - a[j]) * m);
    }
  }
  for (let i = 0, j = 0; i < lightVid.length; i++) { const v = 3 * lightVid[i]; out[j++] = buf[v]; out[j++] = buf[v + 1]; out[j++] = buf[v + 2]; }
  lightAttr.needsUpdate = true;
}
/* a denim cuff over the forearm */
function buildSleeve() {
  const wr = HJ.wrist, ax = HJ.forearm.clone().sub(wr).normalize(), sx = new V3(1, 0, 0).addScaledVector(ax, -ax.x).normalize(), sz = new V3().crossVectors(sx, ax);
  const pos = handMesh.geometry.attributes.position, v = new V3(), at = s0 => {
    let a = [9, -9, 9, -9]; for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).sub(wr); if (Math.abs(v.dot(ax) - s0) < 0.5) { const p = v.dot(sx), q = v.dot(sz); a = [Math.min(a[0], p), Math.max(a[1], p), Math.min(a[2], q), Math.max(a[3], q)]; } } return a; };
  const S0 = 8.2, A = at(S0), B = at(14), NR = 120, NA = 96, p = [], uv = [], ix = [];
  const fold = (u, th) => 0.10 * Math.sin(3 * th + 5 * u) * Math.min(1, u * 3) + 0.13 * Math.sin(17 * u + 1.6 * Math.sin(2 * th + 1) + th) * Math.min(1, u * 2.2);
  const prof = [[0.55, 0.05], [0.05, 0.02], [-0.02, 0.10], [0.0, 0.22]];      // the turned edge of the cuff
  for (let i = 0; i <= NR; i++) {
    const e = i < 3, u = e ? 0 : (i - 3) / (NR - 3), s = S0 + (e ? prof[i][0] : u * 62), gap = e ? prof[i][1] : 0.26 + 2.1 * u, t = clamp((s - S0) / (14 - S0), 0, 1.7);
    for (let j = 0; j <= NA; j++) {
      const th = 2 * Math.PI * j / NA, L = k => A[k] + (B[k] - A[k]) * t, cx = (L(0) + L(1)) / 2, cz = (L(2) + L(3)) / 2, f = gap + (e ? 0 : fold(u, th)) + (Math.abs(u * 62 - 3.1) < 0.12 && !e ? -0.05 : 0);
      const q = wr.clone().addScaledVector(ax, s).addScaledVector(sx, cx + ((L(1) - L(0)) / 2 + f) * Math.cos(th)).addScaledVector(sz, cz + ((L(3) - L(2)) / 2 + f) * Math.sin(th));
      p.push(q.x, q.y, q.z); uv.push(j / NA * 5, s / 4.2);
    }
  }
  for (let i = 0; i < NR; i++) for (let j = 0; j < NA; j++) { const a = i * (NA + 1) + j, b = a + NA + 1; ix.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals();
  sleeve = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: denimTex, bumpMap: denimBump, bumpScale: 0.05, roughness: 0.92, side: THREE.DoubleSide, envMapIntensity: 0.45 }));
  sleeve.castShadow = true; // it doesn't take the neck's hard shadow: that drew a sharp band across the arm
  sleeve.material.color.set('#c4c8d0'); sleeve.position.copy(wr).negate(); bones.forearm.add(sleeve);
}
const weave = (light, dark, base) => (g, w, h) => { g.fillStyle = base; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 4) for (let x = 0; x < w; x += 4) { g.fillStyle = ((x + y) / 4) % 3 < 1 ? light : dark; g.globalAlpha = 0.35 + rnd() * 0.5; g.fillRect(x, y, 4, 3); } g.globalAlpha = 1; };
const denimTex = canvasTex(256, 256, weave('#9fb2c8', '#33496a', '#44597a')), denimBump = canvasTex(256, 256, weave('#ffffff', '#404040', '#808080'), false);
const POSES = HD.poses;

