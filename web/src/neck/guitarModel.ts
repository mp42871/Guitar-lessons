import * as THREE from 'three';
import { fretX, halfWidth, SCALE, stringY } from '../music/geometry';
import { STRINGS, type StringNo } from '../music/notes';

/**
 * An acoustic guitar drawn by code, in centimetres. The nut is at x = 0, the body is toward -x,
 * the thickest string is at +y, and the fretboard faces +z.
 */
export interface Guitar {
  group: THREE.Group;
  /** Set how hard each string is pushed to the board: 0 not at all, 1 all the way at that fret. */
  press(presses: { string: StringNo; fret: number; x: number; amount: number }[]): void;
  /** Make a string shake. `fret` is where it's held, or 0. */
  ring(string: StringNo, fret: number): void;
  /** Move the shaking strings on. Returns false once they're all still. */
  update(seconds: number): boolean;
}

const BT = 0.6; // fretboard thickness
const BOARD_END = fretX(20) - 0.8;
const BODY_X = fretX(14);
const taper = (x: number) => Math.max(0, -x) / 32.25;
const stringHeight = (x: number) => 0.17 + 0.2 * taper(x);
const backD = (x: number) => 1.6 + 0.25 * Math.min(taper(x), 1.4);
const GAUGE: Record<StringNo, number> = { 1: 0.0165, 2: 0.022, 3: 0.033, 4: 0.044, 5: 0.058, 6: 0.072 };

type Draw = (g: CanvasRenderingContext2D, w: number, h: number) => void;

export function canvasTexture(w: number, h: number, draw: Draw, color = true): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d')!, w, h);
  const texture = new THREE.CanvasTexture(canvas);
  if (color) texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

function materials() {
  let seed = 7; // the same wood every time
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const grain =
    (base: string, colors: string[], lines: number, width: number): Draw =>
    (g, w, h) => {
      g.fillStyle = base;
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < lines; i++) {
        const y = random() * h, x = random() * w - 100, len = 120 + random() * 600;
        g.strokeStyle = colors[i % colors.length]!.replace('A', (0.12 + random() * 0.35).toFixed(2));
        g.lineWidth = 0.6 + random() * width;
        g.beginPath();
        g.moveTo(x, y);
        const wobble = (by: number) => y + (random() - 0.5) * by;
        g.bezierCurveTo(x + len * 0.33, wobble(5), x + len * 0.66, wobble(5), x + len, wobble(7));
        g.stroke();
      }
    };
  const rose = canvasTexture(1024, 256, grain('#3b2217', ['rgba(18,9,5,A)', 'rgba(98,58,36,A)', 'rgba(60,32,20,A)'], 1100, 2.4));
  rose.repeat.set(1 / 46, 1 / 7);
  const spruce = canvasTexture(1024, 1024, (g, w, h) => {
    g.fillStyle = '#c4955a';
    g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 3 + random() * 6) {
      g.fillStyle = `rgba(150,92,40,${(0.1 + random() * 0.22).toFixed(2)})`;
      g.fillRect(0, y, w, 0.8 + random() * 1.6);
    }
  });
  spruce.repeat.set(1 / 60, 1 / 30);
  const mahogany = canvasTexture(1024, 256, grain('#7a4126', ['rgba(60,25,12,A)', 'rgba(140,80,45,A)'], 700, 2));
  return {
    rose: new THREE.MeshStandardMaterial({ map: rose, roughness: 0.62, envMapIntensity: 0.5 }),
    mahog: new THREE.MeshPhysicalMaterial({ map: mahogany, roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.35, envMapIntensity: 0.6 }),
    spruce: new THREE.MeshPhysicalMaterial({ map: spruce, roughness: 0.38, clearcoat: 0.9, clearcoatRoughness: 0.15, envMapIntensity: 0.6 }),
    fret: new THREE.MeshStandardMaterial({ color: '#d9d7cf', metalness: 1, roughness: 0.22 }),
    chrome: new THREE.MeshStandardMaterial({ color: '#e7e8ea', metalness: 1, roughness: 0.12 }),
    bone: new THREE.MeshStandardMaterial({ color: '#efe6d2', roughness: 0.42 }),
    pearl: new THREE.MeshPhysicalMaterial({ color: '#f3efe6', roughness: 0.2, clearcoat: 1 }),
    head: new THREE.MeshPhysicalMaterial({ color: '#16110d', roughness: 0.7, clearcoat: 0.25, clearcoatRoughness: 0.5, envMapIntensity: 0.4 }),
    dark: new THREE.MeshBasicMaterial({ color: '#070504' }),
  };
}

interface StringUniforms {
  [name: string]: { value: number };
}

/** String metal that can dip under a finger and shake. The work happens on the graphics card. */
function stringMaterial(s: StringNo, wound: THREE.Texture): { material: THREE.MeshStandardMaterial; u: StringUniforms } {
  const material = new THREE.MeshStandardMaterial(
    s >= 3
      ? { color: '#c79a62', metalness: 1, roughness: 0.38, bumpMap: wound, bumpScale: 0.6 }
      : { color: '#e4e6e8', metalness: 1, roughness: 0.18 },
  );
  const u: StringUniforms = {
    uAmp: { value: 0 }, uPh: { value: 0 }, uLen: { value: SCALE }, uL: { value: SCALE }, uDip: { value: 0 },
    uFinger: { value: -1 }, uFret: { value: -2 }, uHigh: { value: 0.17 }, uRad: { value: GAUGE[s] },
  };
  material.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = 'uniform float uAmp;uniform float uPh;uniform float uLen;uniform float uL;uniform float uDip;uniform float uFinger;uniform float uFret;uniform float uHigh;uniform float uRad;\n' + sh.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nfloat uu = clamp((position.y + uL*0.5)/uLen, 0.0, 1.0);\ntransformed.x += uAmp * sin(3.14159*uu) * sin(uPh);\nfloat sx = position.y - uL*0.5; float lowF = uHigh - uRad - 0.05, lowN = uHigh - uRad - 0.105;\nfloat dip = sx > uFinger ? lowF * sx / uFinger : sx > uFret ? mix(lowN, lowF, (sx - uFret)/(uFinger - uFret)) : lowN * (1.0 - (uFret - sx)/(uL + uFret));\ntransformed.z -= uDip * dip;');
  };
  return { material, u };
}

export function buildGuitar(): Guitar {
  const M = materials();
  const guitar = new THREE.Group();
  const add = (geometry: THREE.BufferGeometry, material: THREE.Material, cast = true, receive = true): THREE.Mesh => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    guitar.add(mesh);
    return mesh;
  };

  { // fretboard
    const s = new THREE.Shape();
    s.moveTo(0, -halfWidth(0)); s.lineTo(BOARD_END, -halfWidth(BOARD_END)); s.lineTo(BOARD_END, halfWidth(BOARD_END)); s.lineTo(0, halfWidth(0)); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: BT, bevelEnabled: false }); g.translate(0, 0, -BT);
    add(g, M.rose, false, true);
  }
  { // neck back
    const N = 48, K = 24, x0 = 0.6, x1 = BODY_X + 1.5, pos: number[] = [], idx: number[] = [];
    for (let i = 0; i <= N; i++) {
      const x = x0 + (x1 - x0) * i / N, hw = halfWidth(x), d = backD(x);
      for (let j = 0; j <= K; j++) { const a = Math.PI * j / K; pos.push(x, hw * Math.cos(a), -BT - d * Math.sin(a)); }
    }
    for (let i = 0; i < N; i++) for (let j = 0; j < K; j++) { const a = i * (K + 1) + j, b = a + K + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    const uv: number[] = []; for (let i = 0; i <= N; i++) for (let j = 0; j <= K; j++) uv.push(i / N * 1.2, j / K * 0.3);
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
    add(g, M.mahog);
  }
  for (let n = 1; n <= 20; n++) { // frets
    const x = fretX(n), g = new THREE.CylinderGeometry(0.105, 0.105, 2 * halfWidth(x) - 0.05, 12, 1);
    const m = add(g, M.fret, true, true); m.position.set(x, 0, 0.0);
  }
  add(new THREE.BoxGeometry(0.5, 2 * halfWidth(0) + 0.1, BT + 0.12), M.bone).position.set(0.25, 0, (0.12 - BT) / 2);
  for (const n of [3, 5, 7, 9, 12, 15, 17, 19]) { // inlay dots
    const x = (fretX(n - 1) + fretX(n)) / 2;
    for (const y of n === 12 ? [-1.25, 1.25] : [0]) add(new THREE.CircleGeometry(0.34, 32), M.pearl, false, true).position.set(x, y, 0.004);
  }
  // body (upper part of a dreadnought, drawn simply)
  {
    const bx = BODY_X + 0.6, pts = [[0, 4.2], [-3, 11.2], [-9, 14.4], [-17, 12.9], [-27, 18.2], [-38, 19.8], [-47, 15], [-50.5, 0]];
    const s = new THREE.Shape(); s.moveTo(bx, 0);
    s.splineThru(pts.map(([x, y]: number[]) => new THREE.Vector2(bx + x!, y!)));
    s.splineThru(pts.slice(0, -1).reverse().map(([x, y]: number[]) => new THREE.Vector2(bx + x!, -y!)).concat([new THREE.Vector2(bx, 0)]));
    const g = new THREE.ExtrudeGeometry(s, { depth: 10, bevelEnabled: true, bevelThickness: 0.35, bevelSize: 0.35, bevelSegments: 3, curveSegments: 40 });
    g.translate(0, 0, -10 - BT - 0.35);
    add(g, M.spruce, false, true);
    const hole = add(new THREE.CircleGeometry(5.1, 64), M.dark, false, false); hole.position.set(-50.2, 0, -BT + 0.01);
    const ros = add(new THREE.RingGeometry(5.6, 6.5, 80), new THREE.MeshStandardMaterial({ color: '#2a1a10', roughness: 0.5 }), false, true); ros.position.set(-50.2, 0, -BT + 0.012);
    const ros2 = add(new THREE.RingGeometry(5.85, 6.15, 80), M.bone, false, true); ros2.position.set(-50.2, 0, -BT + 0.016);
    // bridge, saddle, pins
    const br = add(new THREE.BoxGeometry(3.6, 15, 0.9), M.rose); br.position.set(-SCALE - 0.9, 0, -BT + 0.45);
    const sd = add(new THREE.BoxGeometry(0.3, 7.6, 1.1), M.bone); sd.position.set(-SCALE, 0, -BT + 0.6);
    for (let s2 = 1; s2 <= 6; s2++) add(new THREE.SphereGeometry(0.28, 16, 10), M.bone).position.set(-SCALE - 1.7, stringY(s2, -SCALE) * 1.02, -BT + 0.92);
  }
  // headstock, angled back
  const headG = new THREE.Group(); headG.position.set(0.5, 0, -0.1); headG.rotation.y = 0.24; guitar.add(headG);
  const posts = {} as Record<StringNo, THREE.Vector3>;
  {
    const s = new THREE.Shape();
    s.moveTo(0, -2.35); s.bezierCurveTo(3, -2.6, 4, -4.3, 7, -4.4); s.lineTo(16, -4.6); s.bezierCurveTo(18.5, -4.6, 19, -3, 19, 0);
    s.bezierCurveTo(19, 3, 18.5, 4.6, 16, 4.6); s.lineTo(7, 4.4); s.bezierCurveTo(4, 4.3, 3, 2.6, 0, 2.35); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 1.5, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.08, bevelSegments: 2, curveSegments: 24 });
    g.translate(0, 0, -1.58);
    const m = new THREE.Mesh(g, [M.head, M.mahog]); m.castShadow = m.receiveShadow = true; headG.add(m);
    const order: Record<number, [number, number]> = { 6: [4.2, 3.05], 5: [8.6, 3.2], 4: [13, 3.3], 1: [4.2, -3.05], 2: [8.6, -3.2], 3: [13, -3.3] };
    for (const s2 of STRINGS) {
      const [px, py] = order[s2]!;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.34, 1.5, 16), M.chrome); post.rotation.x = Math.PI / 2; post.position.set(px, py, 0.7); post.castShadow = true; headG.add(post);
      const bush = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.12, 20), M.chrome); bush.rotation.x = Math.PI / 2; bush.position.set(px, py, 0.05); headG.add(bush);
      const sy = Math.sign(py), shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 2.2, 10), M.chrome); shaft.position.set(px, sy * 5.4, -0.75); headG.add(shaft);
      const btn = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), M.chrome); btn.scale.set(0.28, 0.75, 0.62); btn.position.set(px, sy * 6.6, -0.75); btn.castShadow = true; headG.add(btn);
      posts[s2] = new THREE.Vector3(px + 0.3 * -1, py - sy * 0.3, 0.35);
    }
  }
  headG.updateMatrixWorld(true);

  // strings
  const wound = canvasTexture(4, 32, (g, w, h) => {
    const shade = g.createLinearGradient(0, 0, 0, h);
    shade.addColorStop(0, '#000');
    shade.addColorStop(0.5, '#fff');
    shade.addColorStop(1, '#000');
    g.fillStyle = shade;
    g.fillRect(0, 0, w, h);
  }, false);
  wound.repeat.set(1, 700);

  function rod(a: THREE.Vector3, b: THREE.Vector3, radius: number, material: THREE.Material, around: number, rows = 1): number {
    const along = b.clone().sub(a);
    const length = along.length();
    const mesh = add(new THREE.CylinderGeometry(radius, radius, length, around, rows), material, true, false);
    mesh.position.copy(a).addScaledVector(along, 0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), along.normalize());
    return length;
  }

  const parts = {} as Record<StringNo, { u: StringUniforms; length: number }>;
  for (const s of STRINGS) {
    const saddle = new THREE.Vector3(-SCALE, stringY(s, -SCALE), stringHeight(-SCALE));
    const nut = new THREE.Vector3(0, stringY(s, 0), stringHeight(0));
    const { material, u } = stringMaterial(s, wound);
    const length = rod(saddle, nut, GAUGE[s], material, 10, 320);
    u.uL!.value = u.uLen!.value = length;
    const still = material.clone();
    still.onBeforeCompile = () => {};
    rod(nut, headG.localToWorld(posts[s].clone()), GAUGE[s], still, 8);
    rod(saddle, new THREE.Vector3(-SCALE - 1.7, stringY(s, -SCALE) * 1.02, -BT + 1), GAUGE[s], still, 8);
    parts[s] = { u, length };
  }

  return {
    group: guitar,
    press(presses) {
      for (const s of STRINGS) parts[s].u.uDip!.value = 0;
      for (const p of presses) {
        const { u } = parts[p.string];
        u.uDip!.value = p.amount;
        u.uFinger!.value = p.x;
        u.uFret!.value = fretX(p.fret);
      }
    },
    ring(string, fret) {
      const { u, length } = parts[string];
      u.uAmp!.value = 0.05;
      u.uLen!.value = (length * (SCALE + fretX(fret))) / SCALE;
    },
    update(seconds) {
      let moving = false;
      for (const s of STRINGS) {
        const { u } = parts[s];
        if (u.uAmp!.value === 0) continue;
        u.uAmp!.value *= Math.exp(-seconds / 0.55);
        u.uPh!.value += 2.35;
        if (u.uAmp!.value < 0.0004) u.uAmp!.value = 0;
        else moving = true;
      }
      return moving;
    },
  };
}
