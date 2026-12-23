import {
  AmbientLight, CanvasTexture, CircleGeometry, CylinderGeometry, DirectionalLight, ExtrudeGeometry, Group, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, NeutralToneMapping, PMREMGenerator, PerspectiveCamera, RepeatWrapping, SRGBColorSpace, Scene, Shape, TorusGeometry,
  WebGLRenderer,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

/** A rubber hex dumbbell modelled in code. It turns slowly, leans toward the mouse and spins with the page. */
export function startDumbbell(canvas: HTMLCanvasElement, still: boolean): () => void {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, failIfMajorPerformanceCaveat: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.toneMapping = NeutralToneMapping;
  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const env = pmrem.fromScene(room, 0.04);
  scene.environment = env.texture;
  scene.environmentIntensity = 0.55;
  room.dispose();
  pmrem.dispose();

  const camera = new PerspectiveCamera(28, 1, 0.1, 50);
  camera.position.set(0, 0, 11);

  const grid = document.createElement('canvas');
  grid.width = grid.height = 64;
  const pen = grid.getContext('2d')!;
  pen.fillStyle = '#888';
  pen.fillRect(0, 0, 64, 64);
  pen.strokeStyle = '#000';
  pen.lineWidth = 7;
  for (let o = -64; o <= 64; o += 32) {
    pen.beginPath();
    pen.moveTo(o, 0);
    pen.lineTo(o + 64, 64);
    pen.moveTo(o + 64, 0);
    pen.lineTo(o, 64);
    pen.stroke();
  }
  const knurl = new CanvasTexture(grid);
  knurl.wrapS = knurl.wrapT = RepeatWrapping;
  knurl.repeat.set(10, 18);

  const face = document.createElement('canvas');
  face.width = face.height = 256;
  const ink = face.getContext('2d')!;
  ink.fillStyle = '#c6fa28';
  ink.font = '900 96px Saira, sans-serif';
  ink.textAlign = 'center';
  ink.textBaseline = 'middle';
  ink.fillText('GV', 128, 120);
  ink.font = '700 30px Saira, sans-serif';
  ink.fillText('32 KG', 128, 186);
  const label = new CanvasTexture(face);
  label.colorSpace = SRGBColorSpace;

  const rubber = new MeshStandardMaterial({ color: '#15171a', roughness: 0.62, metalness: 0.15 });
  const steel = new MeshStandardMaterial({ color: '#d4d8da', roughness: 0.28, metalness: 1, bumpMap: knurl, bumpScale: 2 });
  const smooth = new MeshStandardMaterial({ color: '#c4c9cb', roughness: 0.18, metalness: 1 });
  const volt = new MeshStandardMaterial({ color: '#c6fa28', roughness: 0.35, metalness: 0.2, emissive: '#3c5200' });
  const sticker = new MeshBasicMaterial({ map: label, transparent: true });

  const hex = new Shape();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    hex[i ? 'lineTo' : 'moveTo'](Math.cos(a) * 1.22, Math.sin(a) * 1.22);
  }
  const head = new ExtrudeGeometry(hex, { depth: 0.95, bevelEnabled: true, bevelSize: 0.14, bevelThickness: 0.14, bevelSegments: 4 });
  head.center();
  const handle = new CylinderGeometry(0.25, 0.25, 2.2, 48, 1, true);
  const collar = new CylinderGeometry(0.4, 0.4, 0.22, 48);
  const ring = new TorusGeometry(0.72, 0.035, 12, 64);
  const disc = new CircleGeometry(0.66, 48);

  const bell = new Group();
  const bar = new Mesh(handle, steel);
  bar.rotation.z = Math.PI / 2;
  bell.add(bar);
  for (const side of [-1, 1]) {
    const weight = new Mesh(head, rubber);
    weight.rotation.y = Math.PI / 2;
    weight.position.x = side * 1.68;
    const neck = new Mesh(collar, smooth);
    neck.rotation.z = Math.PI / 2;
    neck.position.x = side * 1.02;
    const trim = new Mesh(ring, volt);
    trim.rotation.y = Math.PI / 2;
    trim.position.x = side * 2.3;
    const name = new Mesh(disc, sticker);
    name.rotation.y = (side * Math.PI) / 2;
    name.position.x = side * 2.31;
    bell.add(weight, neck, trim, name);
  }
  scene.add(bell);

  const key = new DirectionalLight('#ffffff', 2.4);
  key.position.set(2, 4, 5);
  const rim = new DirectionalLight('#c6fa28', 3.2);
  rim.position.set(-5, -1, -2);
  scene.add(key, rim, new AmbientLight('#ffffff', 0.15));

  let width = 0;
  let height = 0;
  let frame = 0;
  let px = 0, py = 0, tx = 0, ty = 0;
  const draw = (time: number) => {
    px += (tx - px) * 0.06;
    py += (ty - py) * 0.06;
    const scrolled = scrollY / innerHeight;
    bell.rotation.set(0.28 + py * 0.35 + scrolled * 0.9, -0.62 + time * 0.00028 + px * 0.55, 0.32 + Math.sin(time / 2600) * 0.08 - scrolled * 0.6);
    bell.position.y = Math.sin(time / 1400) * 0.14;
    renderer.render(scene, camera);
  };
  const size = () => {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    // Keep the whole dumbbell in view in a narrow box.
    camera.position.z = 11 * Math.max(1, 1.15 / camera.aspect);
    camera.updateProjectionMatrix();
    draw(performance.now());
  };
  const resized = new ResizeObserver(size);
  resized.observe(canvas);
  size();

  const loop = (time: number) => {
    frame = requestAnimationFrame(loop);
    draw(time);
  };
  let near = true;
  const run = () => {
    cancelAnimationFrame(frame);
    frame = 0;
    if (!still && near && !document.hidden) frame = requestAnimationFrame(loop);
  };
  const seen = new IntersectionObserver(([e]) => {
    near = e.isIntersecting;
    run();
  });
  seen.observe(canvas);
  const move = (e: PointerEvent) => {
    tx = (e.clientX / innerWidth) * 2 - 1;
    ty = (e.clientY / innerHeight) * 2 - 1;
  };
  if (!still) addEventListener('pointermove', move, { passive: true });
  document.addEventListener('visibilitychange', run);

  return () => {
    cancelAnimationFrame(frame);
    removeEventListener('pointermove', move);
    document.removeEventListener('visibilitychange', run);
    seen.disconnect();
    resized.disconnect();
    for (const g of [head, handle, collar, ring, disc]) g.dispose();
    for (const m of [rubber, steel, smooth, volt, sticker]) m.dispose();
    knurl.dispose();
    label.dispose();
    env.dispose();
    renderer.dispose();
  };
}
