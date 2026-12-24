import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { Chord, Finger } from '../music/chords';
import { FRET_BACK, fretX, stringY } from '../music/geometry';
import { STRINGS, type StringNo } from '../music/notes';
import { chordDots, type Dot, DOT_SIZE, FINGER_COLORS, tweenDots } from './dots';
import { buildGuitar, canvasTexture, type Guitar } from './guitarModel';

export type NeckView = 'front' | 'player' | 'angled';

export interface ScreenDot {
  finger: Finger;
  x: number;
  y: number;
}

const LIFT = 1.1; // how far a lifted finger is from the board
const INK = '#121a2b';
const CREAM = '#f4e7cc';

// Camera place and target, in cm. In "player" the guitar is turned, so you look down over the top of the neck.
const VIEWS: Record<NeckView, { from: [number, number, number]; to: [number, number, number]; turned?: true }> = {
  front: { from: [-5.7, -0.5, 18], to: [-5.7, 0, 0] },
  player: { from: [-4, -10, 15.5], to: [-6, 0, 0], turned: true },
  angled: { from: [4, 5.5, 17], to: [-5.6, -0.2, 0] },
};

const ease = (u: number) => (u < 0.5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2);

function label(text: string, { fill, ring, cross, ink = INK }: { fill?: string; ring?: string; cross?: string; ink?: string }): THREE.SpriteMaterial {
  const map = canvasTexture(128, 128, (g) => {
    if (fill) {
      g.fillStyle = fill;
      g.beginPath();
      g.arc(64, 64, 61, 0, 7);
      g.fill();
    }
    if (ring) {
      g.strokeStyle = ring;
      g.lineWidth = 13;
      g.beginPath();
      g.arc(64, 64, 54, 0, 7);
      g.stroke();
    }
    if (cross) {
      g.strokeStyle = cross;
      g.lineWidth = 15;
      g.beginPath();
      g.moveTo(24, 24);
      g.lineTo(104, 104);
      g.moveTo(104, 24);
      g.lineTo(24, 104);
      g.stroke();
    }
    g.fillStyle = ink;
    g.font = '600 82px Barlow, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, 64, 69);
  });
  return new THREE.SpriteMaterial({ map, transparent: true, depthTest: false, depthWrite: false, toneMapped: false });
}

function sprite(material: THREE.SpriteMaterial, size: number, order: number): THREE.Sprite {
  const s = new THREE.Sprite(material);
  s.scale.setScalar(size);
  s.renderOrder = order;
  return s;
}

/** The 3D guitar neck and its finger dots. It only draws when something has changed. */
export class NeckScene {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(30, 2, 1, 600);
  private controls: OrbitControls;
  private world = new THREE.Group();
  private guitar: Guitar = buildGuitar();
  private dots = {} as Record<Finger, { sprite: THREE.Sprite; down: THREE.SpriteMaterial; up: THREE.SpriteMaterial }>;
  private ends = {} as Record<StringNo, THREE.Sprite>;
  private open = label('', { ring: CREAM });
  private muted = label('', { cross: CREAM });
  private barre: THREE.Mesh | null = null;

  private chord: Chord | null = null;
  private now: Dot[] = [];
  private change: { from: Dot[]; to: Dot[]; began: number; ms: number } | null = null;
  private view: NeckView = 'front';
  private leftHanded = false;
  private camMove: { p: THREE.Vector3; t: THREE.Vector3; q: THREE.Quaternion; began: number } | null = null;
  private frame = 0;
  private last = 0;
  private resizing: ResizeObserver;

  constructor(
    private holder: HTMLElement,
    private options: { reduceMotion: boolean; onSettled(dots: ScreenDot[]): void; onLost(): void },
  ) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); // throws if 3D is unavailable
    const r = this.renderer;
    r.setPixelRatio(Math.min(devicePixelRatio, 2));
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 0.92;
    r.shadowMap.enabled = true;
    r.domElement.addEventListener('webglcontextlost', this.lost);
    holder.prepend(r.domElement);

    const generator = new THREE.PMREMGenerator(r);
    const room = new RoomEnvironment();
    this.scene.environment = generator.fromScene(room, 0.04).texture;
    room.dispose();
    generator.dispose();

    this.scene.add(this.world, new THREE.HemisphereLight('#c9d6ff', '#3a2618', 0.8));
    this.addLights();
    this.world.add(this.guitar.group);
    this.addMarks();

    this.controls = new OrbitControls(this.camera, r.domElement);
    this.controls.enablePan = false;
    this.controls.enableZoom = false; // so the wheel still scrolls the page
    this.controls.addEventListener('change', this.wake);
    this.controls.addEventListener('start', () => (this.camMove = null));
    this.controls.addEventListener('end', () => this.wake());

    this.resizing = new ResizeObserver(() => this.resize());
    this.resizing.observe(holder);
    document.addEventListener('visibilitychange', this.wake);
    this.resize();
  }

  private addLights(): void {
    const light = (color: string, strength: number, x: number, y: number, z: number) => {
      const l = new THREE.DirectionalLight(color, strength * Math.PI);
      l.position.set(x, y, z);
      this.world.add(l);
      return l;
    };
    const key = light('#ffeedd', 2.3, -19, 19, 42);
    key.target.position.set(-7.5, -1.5, 0);
    this.world.add(key.target);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    Object.assign(key.shadow.camera, { left: -42, right: 36, top: 22, bottom: -38, near: 10, far: 150 });
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.03;
    light('#d3def5', 0.5, 18, -24, -30);
    light('#ffd9c2', 0.35, 30, -10, 30);
  }

  private addMarks(): void {
    for (const finger of [1, 2, 3, 4] as const) {
      const color = FINGER_COLORS[finger];
      const down = label(String(finger), { fill: color, ink: INK });
      const up = label(String(finger), { fill: INK, ring: color, ink: color });
      const s = sprite(down, DOT_SIZE, 5);
      this.guitar.group.add(s);
      this.dots[finger] = { sprite: s, down, up };
    }
    for (const s of STRINGS) {
      const end = sprite(this.open, 0.62, 4);
      end.position.set(1.3, stringY(s, 0), 0.5);
      const number = sprite(label(String(s), { ink: '#c9c4b8' }), 0.7, 4);
      number.position.set(2.5, stringY(s, 0) * 1.1, 0.4);
      this.guitar.group.add(end, number);
      this.ends[s] = end;
    }
  }

  setChord(chord: Chord, ms: number): void {
    const to = chordDots(chord);
    const first = this.chord === null;
    this.chord = chord;
    for (const s of STRINGS) {
      const muted = chord.muted.includes(s);
      this.ends[s].visible = muted || chord.open.includes(s);
      this.ends[s].material = muted ? this.muted : this.open;
    }
    this.removeBarre();
    if (first || this.options.reduceMotion) {
      this.change = null;
      this.now = to;
    } else {
      this.change = { from: this.now, to, began: performance.now(), ms };
    }
    this.wake();
  }

  setLeftHanded(leftHanded: boolean): void {
    // Mirrors where things are. The numbers are sprites, so they stay readable.
    this.leftHanded = leftHanded;
    this.guitar.group.scale.x = leftHanded ? -1 : 1;
    this.setView(this.view, true);
  }

  setView(view: NeckView, instantly = false): void {
    this.view = view;
    const { from, to, turned } = VIEWS[view];
    const side = this.leftHanded ? -1 : 1;
    const q = new THREE.Quaternion();
    if (turned) q.setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI);
    const t = new THREE.Vector3(to[0] * side, to[1], to[2]).applyQuaternion(q);
    const away = new THREE.Vector3(from[0] * side, from[1], from[2]).sub(new THREE.Vector3(to[0] * side, to[1], to[2]));
    away.multiplyScalar(Math.max(1, 2.1 / this.camera.aspect));
    const p = t.clone().add(away);
    if (instantly || this.options.reduceMotion) {
      this.camera.position.copy(p);
      this.controls.target.copy(t);
      this.world.quaternion.copy(q);
      this.controls.update();
      this.camMove = null;
    } else this.camMove = { p, t, q, began: performance.now() };
    this.wake();
  }

  ring(strings: StringNo[]): void {
    if (this.options.reduceMotion || !this.chord) return;
    const { press, barre } = this.chord;
    for (const s of strings) {
      const barred = barre && s <= barre.from && s >= barre.to ? barre.fret : 0;
      this.guitar.ring(s, Math.max(press.find((p) => p.string === s)?.fret ?? 0, barred));
    }
    this.wake();
  }

  dispose(): void {
    cancelAnimationFrame(this.frame);
    this.frame = -1;
    this.resizing.disconnect();
    document.removeEventListener('visibilitychange', this.wake);
    this.controls.dispose();
    this.scene.environment?.dispose();
    this.scene.traverse((o) => {
      if (o instanceof THREE.Mesh || o instanceof THREE.Sprite) {
        o.geometry.dispose();
        for (const m of [o.material].flat() as (THREE.Material & { map?: THREE.Texture | null; bumpMap?: THREE.Texture | null })[]) {
          m.map?.dispose();
          m.bumpMap?.dispose();
          m.dispose();
        }
      }
      if (o instanceof THREE.DirectionalLight) o.dispose();
    });
    for (const m of [this.open, this.muted, ...Object.values(this.dots).flatMap((d) => [d.down, d.up])]) {
      m.map?.dispose();
      m.dispose();
    }
    this.renderer.domElement.removeEventListener('webglcontextlost', this.lost);
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }

  private lost = (event: Event): void => {
    event.preventDefault();
    this.options.onLost();
  };

  private resize(): void {
    const { clientWidth: w, clientHeight: h } = this.holder;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.setView(this.view, true);
  }

  private wake = (): void => {
    if (this.frame !== 0 || document.hidden) return;
    this.last = performance.now();
    this.frame = requestAnimationFrame(this.draw);
  };

  private draw = (time: number): void => {
    this.frame = 0;
    let busy = this.guitar.update(Math.min(0.05, Math.max(0, time - this.last) / 1000));
    this.last = time;
    if (this.change) {
      const u = Math.min(1, Math.max(0, (time - this.change.began) / this.change.ms));
      this.now = tweenDots(this.change.from, this.change.to, u);
      if (u >= 1) this.change = null;
      else busy = true;
    }
    if (this.camMove) {
      const u = Math.min(1, Math.max(0, (time - this.camMove.began) / 900));
      const step = u >= 1 ? 1 : 0.02 + 0.16 * ease(u);
      this.camera.position.lerp(this.camMove.p, step);
      this.controls.target.lerp(this.camMove.t, step);
      this.world.quaternion.slerp(this.camMove.q, step);
      this.controls.update();
      if (u >= 1) this.camMove = null;
      else busy = true;
    }
    this.placeDots();
    this.renderer.render(this.scene, this.camera);
    if (busy) this.wake();
    else this.options.onSettled(this.screenDots());
  };

  private placeDots(): void {
    if (!this.chord) return;
    for (const d of this.now) {
      const { sprite: s, down, up } = this.dots[d.finger];
      s.visible = d.visible;
      s.position.set(d.x, d.y, 0.3 + LIFT * d.lift);
      s.material = d.lift > 0.5 ? up : down;
    }
    const pressing = (finger: Finger) => {
      const d = this.now[finger - 1]!;
      return !this.change && d.visible ? 1 - d.lift : 0;
    };
    const { press, barre } = this.chord;
    const presses = press.map((p) => ({ ...p, x: this.now[p.finger - 1]!.x, amount: pressing(p.finger) }));
    if (barre) {
      for (const string of STRINGS) {
        if (string <= barre.from && string >= barre.to && !press.some((p) => p.string === string)) {
          presses.push({ string, fret: barre.fret, finger: 1, x: fretX(barre.fret) + FRET_BACK, amount: pressing(1) });
        }
      }
      if (!this.change && !this.barre) this.addBarre(barre.fret, barre.from, barre.to);
    }
    this.guitar.press(presses);
  }

  private addBarre(fret: number, from: StringNo, to: StringNo): void {
    const x = fretX(fret) + FRET_BACK;
    const r = DOT_SIZE / 2;
    const top = stringY(from, x);
    const bottom = stringY(to, x);
    const shape = new THREE.Shape();
    shape.absarc(x, top, r, 0, Math.PI, false);
    shape.absarc(x, bottom, r, Math.PI, 2 * Math.PI, false);
    const material = new THREE.MeshBasicMaterial({ color: FINGER_COLORS[1], depthTest: false, toneMapped: false, transparent: true, side: THREE.DoubleSide });
    this.barre = new THREE.Mesh(new THREE.ShapeGeometry(shape, 24), material);
    this.barre.position.z = 0.3;
    this.barre.renderOrder = 4.5;
    this.guitar.group.add(this.barre);
  }

  private removeBarre(): void {
    if (!this.barre) return;
    this.barre.removeFromParent();
    this.barre.geometry.dispose();
    (this.barre.material as THREE.Material).dispose();
    this.barre = null;
  }

  private screenDots(): ScreenDot[] {
    const { clientWidth: w, clientHeight: h } = this.holder;
    return this.now
      .filter((d) => d.visible)
      .map((d) => {
        const v = this.dots[d.finger].sprite.getWorldPosition(new THREE.Vector3()).project(this.camera);
        return { finger: d.finger, x: ((v.x + 1) / 2) * w, y: ((1 - v.y) / 2) * h };
      });
  }
}
