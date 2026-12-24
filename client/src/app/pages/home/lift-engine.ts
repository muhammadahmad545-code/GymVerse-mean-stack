import { BarState, BarbellScene, Box } from './barbell-scene';

/** Where the camera stands on a wide screen and on a tall one. */
const WIDE: BarState = { az: 68, el: -5, dist: 3.15, tx: 0.12, ty: 0.225, sx: 0, sy: 0.17 };
const TALL: BarState = { az: 38, el: -6, dist: 3.5, tx: 0.3, ty: 0.225, sx: 0.02, sy: -0.2 };

export interface LiftParts {
  stage: HTMLElement;
  canvas: HTMLCanvasElement;
  words: HTMLElement;
}

/**
 * Draws the barbell beside the words. The bar holds still; scrolling and the mouse spin its plates.
 * Returns a function that removes everything.
 */
export async function startLift({ stage, canvas, words }: LiftParts): Promise<() => void> {
  // The plates carry lettering, so the typeface has to be there before they are painted.
  await Promise.race([document.fonts.load('800 expanded 100px Saira', 'GYMVERSE 0123456789KG'), new Promise((r) => setTimeout(r, 2500))]);

  const state = { ...WIDE };
  const scene = new BarbellScene(canvas, state);
  try {
    await scene.prepare();
  } catch (error) {
    scene.dispose();
    throw error;
  }

  /** Pulls the camera back and moves the picture as far as this screen needs to keep the bar off the words. */
  const frame = () => {
    const width = stage.clientWidth, height = stage.clientHeight;
    const shot = matchMedia('(min-aspect-ratio: 1/1)').matches ? WIDE : TALL;
    const at = words.getBoundingClientRect();
    const top = at.top - stage.getBoundingClientRect().top, bottom = top + at.height;
    // The bar goes under the words where they sit high, and over them where they sit low (phones).
    const box: Box = top + bottom < height ? { left: 16, top: bottom + 16, right: width - 16, bottom: height - 8 } : { left: -width * 0.2, top: 8, right: width * 1.2, bottom: top - 12 };
    Object.assign(state, shot, scene.frameIn(shot, box, width, height));
    scene.resize(width, height);
    scene.draw();
  };
  const resized = new ResizeObserver(frame);
  resized.observe(stage);
  resized.observe(words);
  frame();

  // It only draws while a good part of it is on screen, which spares the battery and the graphics card.
  let near = false;
  const seen = new IntersectionObserver(
    ([e]) => {
      near = e.isIntersecting;
      if (near && !document.hidden) scene.start();
      else scene.stop();
    },
    { rootMargin: '0px 0px -25% 0px' },
  );
  seen.observe(stage);
  const hidden = () => (document.hidden ? scene.stop() : near && scene.start());
  document.addEventListener('visibilitychange', hidden);

  // Scrolling nudges the plates round, which is how a phone gets the same play as a mouse.
  let last = scrollY;
  const scrolled = () => {
    const moved = scrollY - last;
    last = scrollY;
    if (near) scene.push(moved / 150);
  };
  addEventListener('scroll', scrolled, { passive: true });
  const move = (e: PointerEvent) => {
    if (e.pointerType === 'mouse') scene.point((e.clientX / innerWidth) * 2 - 1);
  };
  stage.addEventListener('pointermove', move, { passive: true });
  // A first turn, so it is clear at once that this is a real object.
  scene.push(-3.4);

  return () => {
    stage.removeEventListener('pointermove', move);
    removeEventListener('scroll', scrolled);
    document.removeEventListener('visibilitychange', hidden);
    seen.disconnect();
    resized.disconnect();
    scene.dispose();
  };
}
