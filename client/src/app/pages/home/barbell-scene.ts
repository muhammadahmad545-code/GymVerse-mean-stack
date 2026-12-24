import {
  BackSide,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  Group,
  LatheGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  NeutralToneMapping,
  PCFShadowMap,
  PMREMGenerator,
  PerspectiveCamera,
  PlaneGeometry,
  Points,
  RepeatWrapping,
  SRGBColorSpace,
  Scene,
  ShaderMaterial,
  ShadowMaterial,
  Texture,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';

/**
 * A competition barbell, modelled in code at real size (metres): 2.2 m bar, 450 mm bumper plates.
 * Everything that scrolling changes lives in `state`; the scene only draws what `state` says.
 */
export interface BarState {
  /** Camera: an orbit around a point on the bar. Angles in degrees. */
  az: number;
  el: number;
  dist: number;
  tx: number;
  ty: number;
  /** Moves the whole picture on screen, as a share of its width and height. */
  sx: number;
  sy: number;
  /** 0 = off to the side, 1 = on the bar. */
  blue: number;
  yellow: number;
  collar: number;
  /** 0 = on the floor, 1 = locked out. */
  lift: number;
  /** 0 = daylight studio, 1 = lights down. */
  dark: number;
}

const FOV = 30;
const SHAFT_END = 0.655;
const FLANGE = 0.03;
const PLATE_R = 0.225;
/** How far away a plate waits before it slides on. */
const AWAY = 1.5;

interface PlateSpec {
  key: 'red' | 'blue' | 'yellow';
  color: string;
  ink: string;
  width: number;
  text: string;
}
const PLATES: PlateSpec[] = [
  { key: 'red', color: '#cb1a10', ink: '#ffffff', width: 0.065, text: '25 KG' },
  { key: 'blue', color: '#1257b4', ink: '#ffffff', width: 0.054, text: '20 KG' },
  { key: 'yellow', color: '#f2b100', ink: '#151718', width: 0.042, text: '15 KG' },
];

interface Loaded {
  spec: PlateSpec;
  side: 1 | -1;
  rest: number;
  holder: Group;
  spinner: Group;
  shadow: Mesh<PlaneGeometry, MeshBasicMaterial>;
  angle: number;
  speed: number;
}

/** A part of the stage, in pixels. */
export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** Points round the outside of the loaded bar: the two sleeve ends and the rims of the plates. */
function barOutline(raised: number): Vector3[] {
  const points: Vector3[] = [];
  for (const side of [-1, 1]) {
    points.push(new Vector3(side * 1.1, PLATE_R + raised, 0));
    for (const x of [0.69, 0.86]) {
      for (let turn = 0; turn < 12; turn++) {
        const a = (turn / 12) * Math.PI * 2;
        points.push(new Vector3(side * x, PLATE_R + raised + PLATE_R * Math.sin(a), PLATE_R * Math.cos(a)));
      }
    }
  }
  return points;
}

export class BarbellScene {
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(FOV, 1, 0.05, 30);
  private readonly bar = new Group();
  private readonly plates: Loaded[] = [];
  private readonly collars: { mesh: Group; side: 1 | -1; rest: number }[] = [];
  private readonly key: DirectionalLight;
  private readonly floor: ShadowMaterial;
  private readonly dust: Points<BufferGeometry, ShaderMaterial>;
  private readonly trash: { dispose(): void }[] = [];

  private grain?: CanvasTexture;
  private readonly labels = new Map<string, CanvasTexture>();
  private pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  private frame = 0;
  private last = 0;
  private drawn = '';
  private slow = 0;
  private frames = 0;
  private ratio: number;
  private width = 1;
  private height = 1;

  /** Throws when the browser has no hardware WebGL, so the page can show its still version instead. */
  constructor(
    canvas: HTMLCanvasElement,
    readonly state: BarState,
  ) {
    this.renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, failIfMajorPerformanceCaveat: true });
    this.ratio = Math.min(devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(this.ratio);
    this.renderer.toneMapping = NeutralToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;

    this.scene.environment = this.studio();

    this.key = new DirectionalLight('#fffaf2', 2.1);
    this.key.position.set(0.6, 3, 1.1);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(2048, 1024);
    this.key.shadow.radius = 7;
    this.key.shadow.bias = -0.0004;
    this.key.shadow.normalBias = 0.004;
    Object.assign(this.key.shadow.camera, { left: -1.5, right: 1.5, top: 0.9, bottom: -0.9, near: 0.5, far: 6 });
    this.scene.add(this.key);

    this.floor = this.keep(new ShadowMaterial({ opacity: 0.2, color: '#1b1f22' }));
    const ground = new Mesh(this.keep(new PlaneGeometry(14, 14)), this.floor);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.scene.add(ground);

    this.buildBar();
    for (const side of [1, -1] as const) this.loadSide(side);
    this.scene.add(this.bar);
    this.dust = this.makeDust();
    this.scene.add(this.dust);
  }

  /* ---------- What the page calls ---------- */

  /** Lets the graphics driver build its programs in the background, so the page never freezes on the first frame. */
  async prepare(): Promise<void> {
    await this.renderer.compileAsync(this.scene, this.camera);
  }

  resize(width: number, height: number): void {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    // Very sharp, very large screens would cost a lot for detail nobody can see.
    this.ratio = Math.max(1, Math.min(this.ratio, Math.sqrt(3_200_000 / (this.width * this.height))));
    this.renderer.setPixelRatio(this.ratio);
    this.renderer.setSize(this.width, this.height, false);
    this.camera.aspect = this.width / this.height;
    this.drawn = '';
  }

  /** Pointer position, -1 to 1 on both axes. Moving across the bar brushes the plates and spins them. */
  point(x: number, y: number): void {
    const dx = x - this.pointer.tx;
    this.pointer.tx = x;
    this.pointer.ty = y;
    this.push(dx * 3.2);
  }

  /** Gives every plate a turn; the outer ones move a little more, as they do on a real sleeve. */
  push(amount: number): void {
    this.plates.forEach((p, i) => (p.speed += Math.max(-4, Math.min(4, amount)) * (1 + (i % 3) * 0.25)));
  }

  start(): void {
    if (this.frame) return;
    this.last = performance.now();
    this.frame = requestAnimationFrame(this.tick);
  }

  stop(): void {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
  }

  dispose(): void {
    this.stop();
    this.trash.forEach((t) => t.dispose());
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }

  /**
   * The camera distance and screen shift that keep the whole bar inside `box`, given in pixels of a stage
   * `width` by `height`. It never moves closer than the shot asks for.
   */
  frameIn(shot: BarState, box: Box, width: number, height: number): Pick<BarState, 'dist' | 'sx' | 'sy'> {
    const camera = new PerspectiveCamera(FOV, width / height, 0.05, 30);
    const outline = barOutline(shot.lift * 0.95);
    const y = shot.ty + shot.lift * 0.95;
    const rad = Math.PI / 180;
    let dist = shot.dist;
    let left = 0, right = 0, top = 0, bottom = 0;
    for (let pass = 0; pass < 4; pass++) {
      const az = shot.az * rad, el = shot.el * rad;
      camera.position.set(shot.tx + dist * Math.cos(az) * Math.cos(el), y + dist * Math.sin(el), dist * Math.sin(az) * Math.cos(el));
      camera.lookAt(shot.tx, y, 0);
      camera.updateMatrixWorld();
      const seen = outline.map((point) => point.clone().project(camera));
      const xs = seen.map((v) => ((v.x + 1) / 2) * width), ys = seen.map((v) => ((1 - v.y) / 2) * height);
      [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
      const over = Math.max((right - left) / (box.right - box.left), (bottom - top) / (box.bottom - box.top));
      if (over <= 1.005) break;
      dist *= over;
    }
    const within = (wanted: number, low: number, high: number) => Math.min(Math.max(wanted, low), Math.max(low, high));
    return {
      dist,
      sx: within(shot.sx * width, box.left - left, box.right - right) / width,
      sy: within(shot.sy * height, box.top - top, box.bottom - bottom) / height,
    };
  }

  /** Draws one frame straight away. */
  draw(now = 0): void {
    const s = this.state;
    const rad = Math.PI / 180;
    const az = (s.az + this.pointer.x * 5) * rad;
    const el = (s.el - this.pointer.y * 2.5) * rad;
    const y = s.ty + s.lift * 0.95;
    this.camera.position.set(s.tx + s.dist * Math.cos(az) * Math.cos(el), y + s.dist * Math.sin(el), s.dist * Math.sin(az) * Math.cos(el));
    this.camera.lookAt(s.tx, y, 0);
    this.camera.setViewOffset(this.width, this.height, -s.sx * this.width, -s.sy * this.height, this.width, this.height);

    this.bar.position.y = PLATE_R + s.lift * 0.95;
    for (const p of this.plates) {
      const on = p.spec.key === 'red' ? 1 : s[p.spec.key];
      p.holder.visible = p.shadow.visible = on > 0.001;
      p.holder.position.x = p.side * (p.rest + (1 - on) * AWAY);
      p.shadow.position.x = p.holder.position.x;
      // A plate sliding on also rolls: distance divided by radius.
      p.spinner.rotation.x = p.angle + ((1 - on) * AWAY * 0.6) / PLATE_R;
      p.shadow.material.opacity = 0.5 * Math.max(0, 1 - s.lift * 3);
    }
    for (const c of this.collars) {
      c.mesh.visible = s.collar > 0.001;
      c.mesh.position.x = c.side * (c.rest + (1 - s.collar) * 0.9);
    }
    this.scene.environmentIntensity = 1 - s.dark * 0.45;
    this.key.intensity = 2.1 + s.dark * 1.6;
    this.floor.opacity = 0.2 * (1 - s.dark) * (1 - s.lift);
    this.dust.visible = s.dark > 0.02;
    this.dust.material.uniforms['uOpacity'].value = s.dark;
    this.dust.material.uniforms['uTime'].value = now / 1000;
    this.dust.material.uniforms['uSize'].value = this.height * this.ratio * 0.011;
    this.renderer.render(this.scene, this.camera);
  }

  /* ---------- Frame loop ---------- */

  private readonly tick = (now: number): void => {
    this.frame = requestAnimationFrame(this.tick);
    const dt = Math.min((now - this.last) / 1000, 0.05);
    const real = now - this.last;
    this.last = now;

    const k = 1 - Math.exp(-dt * 5);
    this.pointer.x += (this.pointer.tx - this.pointer.x) * k;
    this.pointer.y += (this.pointer.ty - this.pointer.y) * k;
    for (const p of this.plates) {
      // Friction plus a weak pull back to upright, so the lettering always settles readable.
      const home = Math.round(p.angle / (Math.PI * 2)) * Math.PI * 2;
      p.speed += (home - p.angle) * 2.6 * dt;
      p.speed *= Math.exp(-dt * 1.25);
      p.angle += p.speed * dt;
      if (Math.abs(p.speed) < 0.002 && Math.abs(home - p.angle) < 0.002) p.angle = p.speed = 0;
    }

    // Skip drawing while nothing moves, to save battery.
    const s = this.state;
    const look = [s.az, s.el, s.dist, s.tx, s.ty, s.sx, s.sy, s.blue, s.yellow, s.collar, s.lift, s.dark, this.pointer.x, this.pointer.y];
    const key = [...look, ...this.plates.map((p) => p.angle)].map((n) => n.toFixed(4)).join();
    if (key === this.drawn && s.dark < 0.02) {
      this.frames = this.slow = 0;
      return;
    }
    this.drawn = key;
    this.draw(now);

    // On a slow device, draw fewer pixels rather than fewer frames.
    this.frames++;
    if (real > 26) this.slow++;
    if (this.frames >= 45) {
      if (this.slow > 22 && this.ratio > 1) {
        this.ratio = Math.max(1, this.ratio - 0.5);
        this.resize(this.width, this.height);
      }
      this.frames = this.slow = 0;
    }
  };

  /* ---------- Modelling ---------- */

  private keep<T extends { dispose(): void }>(thing: T): T {
    this.trash.push(thing);
    return thing;
  }

  /** Softboxes and black flags around the bar: what makes steel look like steel. */
  private studio(): Texture {
    const room = new Scene();
    const box = new BoxGeometry();
    const plane = new PlaneGeometry();
    const wall = new MeshBasicMaterial({ color: new Color(0.62, 0.63, 0.64), side: BackSide });
    const shell = new Mesh(box, wall);
    shell.scale.set(12, 7, 12);
    shell.position.y = 2.5;
    room.add(shell);
    const panel = (level: number, x: number, y: number, z: number, w: number, h: number) => {
      const m = new Mesh(plane, new MeshBasicMaterial({ color: new Color(level, level, level * 0.985), side: DoubleSide }));
      m.position.set(x, y, z);
      m.scale.set(w, h, 1);
      m.lookAt(0, 0.3, 0);
      room.add(m);
    };
    panel(5, 0, 5.4, 0.5, 6, 2.2);
    panel(4, 5, 2.2, 3.4, 1.1, 4.4);
    panel(3.4, -5, 2, 3, 1.4, 4);
    panel(3.2, 4.6, 2.2, -3.6, 1.6, 4);
    panel(2.4, -4, 2.4, -4, 2.4, 3);
    panel(0.02, 0, 0.9, 5.4, 5, 0.9);
    panel(0.02, 5.4, 0.5, 0, 2.6, 0.9);
    panel(0.03, 0, 0.9, -5.4, 5, 0.9);
    const pmrem = new PMREMGenerator(this.renderer);
    const target = this.keep(pmrem.fromScene(room, 0.018));
    pmrem.dispose();
    box.dispose();
    plane.dispose();
    room.traverse((o) => ((o as Mesh).material as MeshBasicMaterial | undefined)?.dispose());
    return target.texture;
  }

  private paint(size: number, draw: (c: CanvasRenderingContext2D) => void, height = size): CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = height;
    draw(canvas.getContext('2d')!);
    const t = this.keep(new CanvasTexture(canvas));
    t.anisotropy = 8;
    return t;
  }

  private buildBar(): void {
    const steel = { color: '#c9cdcf', metalness: 1 };
    const smooth = this.keep(new MeshStandardMaterial({ ...steel, roughness: 0.2 }));

    // Knurling: the crossed diamond cut that gives grip.
    const diamonds = this.paint(64, (c) => {
      c.fillStyle = '#fff';
      c.fillRect(0, 0, 64, 64);
      c.strokeStyle = '#000';
      c.lineWidth = 9;
      for (const [a, b] of [[0, 64], [64, 0]]) {
        for (const o of [-64, 0, 64]) {
          c.beginPath();
          c.moveTo(o, a);
          c.lineTo(o + 64, b);
          c.stroke();
        }
      }
    });
    diamonds.wrapS = diamonds.wrapT = RepeatWrapping;
    const knurl = (length: number) => {
      const bump = this.keep(diamonds.clone());
      bump.repeat.set(26, Math.round(length / 0.0034));
      return this.keep(new MeshStandardMaterial({ ...steel, color: '#b4babd', roughness: 0.42, bumpMap: bump, bumpScale: 1.6 }));
    };
    const tube = (r: number, from: number, to: number, material: MeshStandardMaterial) => {
      const g = this.keep(new CylinderGeometry(r, r, Math.abs(to - from), 48, 1));
      g.rotateZ(Math.PI / 2);
      const m = new Mesh(g, material);
      m.position.x = (from + to) / 2;
      m.castShadow = m.receiveShadow = true;
      this.bar.add(m);
      return m;
    };

    const grip = knurl(0.38);
    tube(0.014, -0.06, 0.06, knurl(0.12));
    // Fine turned rings along the sleeves.
    const rings = this.paint(8, (c) => {
      c.fillStyle = '#fff';
      c.fillRect(0, 0, 8, 8);
      c.fillStyle = '#777';
      c.fillRect(0, 0, 8, 3);
    });
    rings.wrapS = rings.wrapT = RepeatWrapping;
    rings.repeat.set(1, 190);
    const sleeve = this.keep(new MeshStandardMaterial({ ...steel, roughness: 0.27, bumpMap: rings, bumpScale: 0.6 }));
    const cap = this.keep(new MeshStandardMaterial({ color: '#1a1d1f', roughness: 0.5, metalness: 0.2 }));
    for (const s of [1, -1]) {
      tube(0.014, s * 0.06, s * 0.19, smooth);
      tube(0.0142, s * 0.19, s * 0.57, grip);
      tube(0.014, s * 0.57, s * SHAFT_END, smooth);
      tube(0.036, s * SHAFT_END, s * (SHAFT_END + FLANGE * 0.7), smooth);
      tube(0.031, s * (SHAFT_END + FLANGE * 0.7), s * (SHAFT_END + FLANGE), smooth);
      tube(0.025, s * (SHAFT_END + FLANGE), s * 1.094, sleeve);
      tube(0.0238, s * 1.094, s * 1.1, smooth);
      tube(0.017, s * 1.1, s * 1.1012, cap);
    }
  }

  private loadSide(side: 1 | -1): void {
    const grain = (this.grain ??= this.paint(256, (c) => {
      const img = c.createImageData(256, 256);
      for (let i = 0; i < img.data.length; i += 4) {
        const v = 150 + Math.random() * 90;
        img.data.set([v, v, v, 255], i);
      }
      c.putImageData(img, 0, 0);
    }));
    grain.wrapS = grain.wrapT = RepeatWrapping;
    grain.repeat.set(9, 3);
    const steel = this.keep(new MeshStandardMaterial({ color: '#c4c9cb', metalness: 1, roughness: 0.3, side: DoubleSide }));
    const blob = this.paint(128, (c) => {
      const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
      g.addColorStop(0, 'rgba(15,18,20,1)');
      g.addColorStop(0.5, 'rgba(15,18,20,.45)');
      g.addColorStop(1, 'rgba(15,18,20,0)');
      c.fillStyle = g;
      c.fillRect(0, 0, 128, 128);
    });

    let edge = SHAFT_END + FLANGE;
    for (const spec of PLATES) {
      const h = spec.width / 2;
      // Half of the cross-section, from the hub out to the tread. Close pairs of points keep edges crisp.
      const face: [number, number][] = [
        [0.05, h - 0.001], [0.0835, h - 0.001], [0.085, h - 0.0015], [0.0905, h - 0.0085], [0.092, h - 0.0095],
        [0.1935, h - 0.0095], [0.195, h - 0.0085], [0.2, h - 0.0012], [0.2015, h], [0.216, h], [0.2185, h - 0.0008], [0.2235, h - 0.006], [PLATE_R, h - 0.0095],
      ];
      const profile = [...face, ...[...face].reverse().map(([r, x]): [number, number] => [r, -x])].map(([r, x]) => new Vector2(r, x));
      const body = this.keep(new LatheGeometry(profile, 128));
      body.rotateZ(-Math.PI / 2);
      const rubber = this.keep(
        new MeshPhysicalMaterial({ color: spec.color, roughness: 0.56, bumpMap: grain, bumpScale: 0.35, clearcoat: 0.22, clearcoatRoughness: 0.45, side: DoubleSide }),
      );
      const spinner = new Group();
      const mesh = new Mesh(body, rubber);
      mesh.castShadow = mesh.receiveShadow = true;
      spinner.add(mesh);

      const hub = this.keep(new LatheGeometry([[0.0256, -h], [0.0256, h], [0.028, h + 0.001], [0.049, h + 0.001], [0.0505, h - 0.001], [0.0505, -h]].map(([r, x]) => new Vector2(r, x)), 96));
      hub.rotateZ(-Math.PI / 2);
      const hubMesh = new Mesh(hub, steel);
      hubMesh.castShadow = true;
      spinner.add(hubMesh);

      const letters = this.keep(
        new MeshStandardMaterial({ map: this.lettering(spec), transparent: true, roughness: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }),
      );
      const disc = this.keep(new CircleGeometry(0.1935, 96));
      for (const way of [1, -1]) {
        const label = new Mesh(disc, letters);
        label.position.x = way * (h - 0.0092);
        label.rotation.y = (way * Math.PI) / 2;
        label.receiveShadow = true;
        spinner.add(label);
      }

      const holder = new Group();
      holder.add(spinner);
      this.bar.add(holder);

      const shadow = new Mesh(this.keep(new PlaneGeometry(1, 1)), this.keep(new MeshBasicMaterial({ map: blob, transparent: true, depthWrite: false })));
      shadow.rotation.x = -Math.PI / 2;
      shadow.scale.set(spec.width * 2.1, 0.3, 1);
      shadow.position.y = 0.002;
      this.scene.add(shadow);

      this.plates.push({ spec, side, rest: edge + h, holder, spinner, shadow, angle: 0, speed: 0 });
      edge += spec.width + 0.0015;
    }

    // Spring-loaded collar with a lever.
    const collar = new Group();
    const black = this.keep(new MeshStandardMaterial({ color: '#1d2022', roughness: 0.45, metalness: 0.4 }));
    const ringShape = this.keep(new LatheGeometry([[0.0256, -0.02], [0.0256, 0.02], [0.044, 0.02], [0.047, 0.017], [0.047, -0.017], [0.044, -0.02], [0.0256, -0.02]].map(([r, x]) => new Vector2(r, x)), 64));
    ringShape.rotateZ(Math.PI / 2);
    collar.add(new Mesh(ringShape, black));
    const lever = new Mesh(this.keep(new BoxGeometry(0.018, 0.052, 0.012)), steel);
    lever.position.set(0, 0.03, 0.038);
    lever.rotation.x = -0.5;
    collar.add(lever);
    collar.traverse((o) => (o.castShadow = true));
    this.bar.add(collar);
    this.collars.push({ mesh: collar, side, rest: edge + 0.021 });
  }

  /** Paints the brand and weight around the plate, like the raised lettering on a real one. */
  private lettering(spec: PlateSpec): CanvasTexture {
    const made = this.labels.get(spec.key);
    if (made) return made;
    const size = 1024;
    const t = this.paint(size, (c) => {
      c.fillStyle = spec.ink;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = '800 expanded 158px Saira, Arial, sans-serif';
      const arc = (text: string, middle: number, flip: boolean) => {
        const r = size * 0.371;
        const widths = [...text].map((ch) => c.measureText(ch).width + 7);
        const total = widths.reduce((a, b) => a + b, 0) / r;
        let a = middle - ((flip ? -1 : 1) * total) / 2;
        [...text].forEach((ch, i) => {
          const step = widths[i] / r;
          a += ((flip ? -1 : 1) * step) / 2;
          c.save();
          c.translate(size / 2 + Math.cos(a) * r, size / 2 + Math.sin(a) * r);
          c.rotate(a + (flip ? -1 : 1) * (Math.PI / 2));
          c.fillText(ch, 0, 0);
          c.restore();
          a += ((flip ? -1 : 1) * step) / 2;
        });
      };
      arc('GYMVERSE', -Math.PI / 2, false);
      arc(spec.text, Math.PI / 2, true);
    });
    t.colorSpace = SRGBColorSpace;
    this.labels.set(spec.key, t);
    return t;
  }

  /** Lifting chalk hanging in the light. */
  private makeDust(): Points<BufferGeometry, ShaderMaterial> {
    const count = 90;
    const at = new Float32Array(count * 3);
    const seed = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      at.set([(Math.random() - 0.5) * 4.6, Math.random() * 2.6, (Math.random() - 0.5) * 2.4], i * 3);
      seed[i] = Math.random();
    }
    const g = this.keep(new BufferGeometry());
    g.setAttribute('position', new BufferAttribute(at, 3));
    g.setAttribute('seed', new BufferAttribute(seed, 1));
    const m = this.keep(
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { uTime: { value: 0 }, uOpacity: { value: 0 }, uSize: { value: 8 } },
        vertexShader: `
          attribute float seed; uniform float uTime; uniform float uSize; varying float vA;
          void main() {
            vec3 p = position;
            p.x += sin(uTime * 0.13 + seed * 40.0) * 0.16;
            p.y = mod(p.y + uTime * (0.012 + seed * 0.03), 2.6);
            p.z += cos(uTime * 0.11 + seed * 25.0) * 0.14;
            vec4 mv = modelViewMatrix * vec4(p, 1.0);
            gl_Position = projectionMatrix * mv;
            gl_PointSize = uSize * (0.5 + seed * seed * 2.2) * 4.0 / -mv.z;
            vA = (0.05 + (1.0 - seed) * 0.16) * smoothstep(0.0, 0.4, p.y) * (1.0 - smoothstep(2.0, 2.6, p.y));
          }`,
        fragmentShader: `
          uniform float uOpacity; varying float vA;
          void main() {
            float d = length(gl_PointCoord - 0.5);
            gl_FragColor = vec4(vec3(0.96, 0.95, 0.92), smoothstep(0.5, 0.0, d) * vA * uOpacity);
          }`,
      }),
    );
    const points = new Points(g, m);
    points.frustumCulled = false;
    return points;
  }
}
