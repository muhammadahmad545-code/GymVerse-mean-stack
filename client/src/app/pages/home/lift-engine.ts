import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { BarState, BarbellScene, Box } from './barbell-scene';

gsap.registerPlugin(ScrollTrigger);

type Shot = Partial<BarState>;

/** Camera and bar for each part of the story: hero, three steps, then the lift. */
const WIDE: Shot[] = [
  { az: -34, el: 9, dist: 1.12, tx: 0.74, ty: 0.225, sx: 0.17, sy: 0.02 },
  { az: 58, el: 9, dist: 1.95, tx: 0.72, ty: 0.225, sx: 0.2, sy: 0.12 },
  { az: 50, el: 8, dist: 1.8, tx: 0.76, ty: 0.225, sx: 0.2, sy: 0.12 },
  { az: 42, el: 8, dist: 1.65, tx: 0.8, ty: 0.225, sx: 0.2, sy: 0.12 },
  { az: 68, el: -5, dist: 3.15, tx: 0.12, ty: 0.225, sx: 0, sy: 0.17 },
];
const TALL: Shot[] = [
  { az: -30, el: 8, dist: 1.62, tx: 0.72, ty: 0.225, sx: 0.12, sy: 0.3 },
  { az: 52, el: 9, dist: 2.1, tx: 0.74, ty: 0.225, sx: 0.14, sy: -0.17 },
  { az: 45, el: 8, dist: 2.1, tx: 0.78, ty: 0.225, sx: 0.12, sy: -0.17 },
  { az: 38, el: 8, dist: 2.1, tx: 0.8, ty: 0.225, sx: 0.1, sy: -0.17 },
  { az: 38, el: -6, dist: 3.5, tx: 0.3, ty: 0.225, sx: 0.02, sy: -0.2 },
];

export interface LiftParts {
  root: HTMLElement;
  stage: HTMLElement;
  canvas: HTMLCanvasElement;
  night: HTMLElement;
  finale: HTMLElement;
  /** The words of the hero and of each step, in order. */
  copy: HTMLElement[];
}

/** Starts the 3D scene and ties it to scrolling. Returns a function that removes everything. */
export async function startLift(parts: LiftParts): Promise<() => void> {
  const { root, stage, canvas, night, finale, copy } = parts;
  // The plates carry lettering, so the typeface has to be there before they are painted.
  await Promise.race([document.fonts.load('800 expanded 100px Saira', 'GYMVERSE 0123456789KG'), new Promise((r) => setTimeout(r, 2500))]);

  const state = { ...(WIDE[0] as BarState), blue: 0, yellow: 0, collar: 0, lift: 0, dark: 0 };
  const scene = new BarbellScene(canvas, state);
  try {
    await scene.prepare();
  } catch (error) {
    scene.dispose();
    throw error;
  }
  /** Each shot, moved and pulled back as far as this screen needs to keep the bar off the words. */
  const framed = (shots: Shot[]): Shot[] => {
    const width = stage.clientWidth, height = stage.clientHeight;
    return shots.map((shot, i) => {
      const last = i === shots.length - 1;
      const holder = last ? finale : copy[i];
      const words = holder.querySelector<HTMLElement>('[data-words]');
      if (!words) return shot;
      const at = words.getBoundingClientRect(), panel = holder.getBoundingClientRect();
      // Across, from the edge of the stage (the words sit in a centred column); down, from the top of their own panel.
      const left = at.left - stage.getBoundingClientRect().left, top = at.top - panel.top;
      const right = left + at.width, bottom = top + at.height;
      let box: Box;
      if (last) {
        // The bar goes under the words where they sit high, and over them where they sit low (phones).
        box = top + bottom < height ? { left: 16, top: bottom + 16, right: width - 16, bottom: height - 8 } : { left: -width * 0.2, top: 8, right: width * 1.2, bottom: top - 12 };
      } else if (right < width * 0.62) {
        // The first shot is a close-up, free to run off the far edge; it only has to clear the headline.
        box = i ? { left: right + 56, top: 24, right: width - 16, bottom: height - 24 } : { left: right + 24, top: -height, right: width * 2, bottom: height * 2 };
      } else {
        box = i ? { left: 8, top: 8, right: width - 8, bottom: top - 12 } : { left: -width, top: bottom + 16, right: width * 2, bottom: height * 2 };
      }
      return { ...shot, ...scene.frameIn({ ...state, ...shot, lift: last ? 1 : 0 }, box, width, height) };
    });
  };
  let media = gsap.matchMedia();

  const choreograph = (designed: Shot[]) => {
    Object.assign(state, { blue: 0, yellow: 0, collar: 0, lift: 0, dark: 0 });
    const shots = framed(designed);
    Object.assign(state, shots[0]);
    const tl = gsap.timeline({
      defaults: { ease: 'power2.inOut', duration: 1 },
      scrollTrigger: { trigger: root, start: 'top top', end: 'bottom bottom', scrub: 0.7, invalidateOnRefresh: true },
    });
    shots.slice(1).forEach((shot, i) => tl.to(state, shot, i));
    tl.to(state, { blue: 1, duration: 0.62, ease: 'power3.out' }, 1.36)
      .to(state, { yellow: 1, duration: 0.55, ease: 'power3.out' }, 2.28)
      .to(state, { collar: 1, duration: 0.3, ease: 'power3.out' }, 2.7)
      .to(state, { lift: 1, duration: 0.62, ease: 'power3.inOut' }, 3.34)
      .to(state, { dark: 1, duration: 0.45, ease: 'power1.inOut' }, 3.12)
      .to(night, { opacity: 1, duration: 0.45, ease: 'power1.inOut' }, 3.12)
      .fromTo(finale, { opacity: 0 }, { opacity: 1, duration: 0.3, ease: 'none' }, 3.5);
    // Words leave before the camera moves and arrive once it settles, so they never cross a plate.
    copy.forEach((el, i) => {
      if (i) tl.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.18, ease: 'none' }, i - 0.22);
      tl.to(el, { opacity: 0, duration: 0.14, ease: 'none' }, i + 0.2);
    });
  };
  const arrange = () => {
    media.add('(min-aspect-ratio: 1/1)', () => choreograph(WIDE));
    media.add('(max-aspect-ratio: 1/1)', () => choreograph(TALL));
  };
  arrange();

  // Scrolling nudges the plates round too, which is how a phone gets the same play as a mouse.
  const roll = ScrollTrigger.create({ trigger: root, start: 'top bottom', end: 'bottom top', onUpdate: (t) => scene.push(t.getVelocity() / 9000) });

  // The framing depends on the screen's size, so it is worked out again after a real change (not a phone's sliding address bar).
  let framedFor = [stage.clientWidth, stage.clientHeight];
  let again = 0;
  const size = () => {
    scene.resize(stage.clientWidth, stage.clientHeight);
    scene.draw();
    clearTimeout(again);
    if (framedFor[0] === stage.clientWidth && Math.abs(framedFor[1] - stage.clientHeight) < 120) return;
    again = window.setTimeout(() => {
      framedFor = [stage.clientWidth, stage.clientHeight];
      media.revert();
      media = gsap.matchMedia();
      arrange();
      ScrollTrigger.refresh();
    }, 250);
  };
  const resized = new ResizeObserver(size);
  resized.observe(stage);
  size();

  // It holds still until it fills a good part of the screen, so the section above keeps the graphics card to itself.
  let near = false;
  const seen = new IntersectionObserver(
    ([e]) => {
      near = e.isIntersecting;
      if (near && !document.hidden) scene.start();
      else scene.stop();
    },
    { rootMargin: '0px 0px -40% 0px' },
  );
  seen.observe(root);
  const hidden = () => (document.hidden ? scene.stop() : near && scene.start());
  document.addEventListener('visibilitychange', hidden);

  const move = (e: PointerEvent) => {
    if (e.pointerType === 'mouse') scene.point((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1);
  };
  root.addEventListener('pointermove', move, { passive: true });
  // A first turn, so it is clear at once that this is a real object.
  scene.push(-3.4);

  return () => {
    root.removeEventListener('pointermove', move);
    document.removeEventListener('visibilitychange', hidden);
    seen.disconnect();
    resized.disconnect();
    clearTimeout(again);
    roll.kill();
    media.revert();
    scene.dispose();
  };
}
