import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, NgZone, afterNextRender, computed, inject, input, viewChild } from '@angular/core';
import { reducedMotion } from './motion';

const VERTEX = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;

/**
 * Lights the photo like a statue. Brightness stands in for height, which gives each pixel a slope;
 * a warm lamp and a red lamp then move across those slopes. The body itself is never reshaped.
 */
const FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D photo; uniform vec2 size, picture, focus, lamp; uniform float time, exposure, detail, murk, depth;
out vec4 colour;
float lum(vec3 c){ return dot(c, vec3(.3, .59, .11)); }
// Measured against a photo 1900 px long, so the small phone version is lit the same way.
float grain(){ return max(picture.x, picture.y) / 1900.; }
float high(vec2 uv){ float d = log2(grain()); return lum(textureLod(photo, uv, max(0., 2.6 + d)).rgb) * .35 + lum(textureLod(photo, uv, max(0., 4.6 + d)).rgb) * .65; }
float hash(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
void main(){
  vec2 at = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y) / size;
  float fit = max(size.x / picture.x, size.y / picture.y) * (1.02 + .012 * sin(time * .55));
  vec2 shown = size / (picture * fit);
  vec2 uv = (1. - shown) * focus + at * shown;
  // The photo minus a softer copy of itself brings the fine skin detail forward.
  // A photo with camera grain has negative detail, which smooths the grain instead.
  float near = max(0., log2(1. / fit));
  vec3 soft = textureLod(photo, uv, near + 1.4).rgb;
  vec3 c = clamp(soft + (textureLod(photo, uv, near).rgb - soft) * (1. + detail), 0., 1.);
  // One photo turns blocky in deep shadow, so its shadows use a much softer copy.
  // Only where everything around is dark too, or the edge of the body would glow.
  vec3 wash = textureLod(photo, uv, near + 4.5).rgb;
  c = mix(c, wash, murk * (1. - max(smoothstep(.05, .14, lum(soft)), smoothstep(.045, .085, lum(wash))))) * exposure;
  float l = lum(c);
  vec2 e = 6. * grain() / picture;
  vec2 slope = vec2(high(uv + vec2(e.x, 0.)) - high(uv - vec2(e.x, 0.)), high(uv + vec2(0., e.y)) - high(uv - vec2(0., e.y)));
  vec3 n = normalize(vec3(-slope * depth, 1.));
  float wide = size.x / size.y;
  vec2 way = (lamp - at) * vec2(wide, 1.);
  float key = max(dot(n, normalize(vec3(way, .42))), 0.) / (1. + dot(way, way) * 1.6);
  vec2 back = (vec2(1.) - lamp - at) * vec2(wide, 1.);
  float rim = pow(max(dot(n, normalize(vec3(back, .1))), 0.), 2.4) / (1. + dot(back, back) * .8);
  c = mix(vec3(l), c, .72);
  vec3 lit = c * (.34 + 1.5 * key) + vec3(1., .09, .04) * rim * smoothstep(.02, .5, l) * .13 * step(3., depth);
  lit += vec3(1., .93, .86) * pow(key, 7.) * smoothstep(.4, .9, l) * .22;
  // Chalk dust drifting through the light.
  for (float i = 1.; i < 4.; i++) {
    vec2 g = at * vec2(wide, 1.) * (7. + i * 5.) + vec2(sin(time * .13 + i) * .6, time * (.1 + .05 * i));
    vec2 id = floor(g); float h = hash(id + i * 17.);
    vec2 q = fract(g) - .5 - (vec2(hash(id + 3.1), hash(id + 7.7)) - .5) * .7;
    lit += step(.8, h) * smoothstep(.05, .0, length(q)) * (.05 + .3 * key) * (.6 + .4 * sin(time + h * 40.));
  }
  // Never darker than the page, so the edges of the photo disappear into it.
  colour = vec4(max(lit, vec3(.043, .047, .051)), 1.);
}`;

/** A photo of real muscle under a lamp that follows the mouse, and wanders by itself on touch screens. */
@Component({
  selector: 'app-muscle',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true' },
  template: `<img #img [src]="'assets/images/muscle-' + photo() + '-' + widths()[1] + '.webp'" [srcset]="srcset()" [sizes]="sizes()" alt="" [style.object-position]="focus()[0] * 100 + '% ' + focus()[1] * 100 + '%'"
      [attr.loading]="eager() ? 'eager' : 'lazy'" [attr.fetchpriority]="eager() ? 'high' : null" decoding="async" /><canvas #canvas></canvas>`,
})
export class Muscle {
  readonly photo = input.required<'lats' | 'front' | 'back' | 'arm' | 'curl' | 'legs' | 'grip'>();
  /** Which part stays in view when the frame crops the photo: 0 to 1 across, 0 to 1 down. */
  readonly focus = input<[number, number]>([0.5, 0.5]);
  /** How wide the photo itself is drawn, which is wider than its frame when the frame is tall. */
  readonly sizes = input('100vw');
  readonly eager = input(false);
  readonly widths = computed(() => ({ lats: [1100, 1700, 2500], front: [1100, 1700, 2500], back: [1200, 2000, 3200], curl: [1000, 1700, 2600], arm: [800, 1300, 2000], legs: [800, 1300, 2000], grip: [800, 1300, 2000] })[this.photo()]);
  readonly srcset = computed(() => this.widths().map((w) => `assets/images/muscle-${this.photo()}-${w}.webp ${w}w`).join(', '));

  private readonly host = inject(ElementRef<HTMLElement>).nativeElement as HTMLElement;
  private readonly img = viewChild.required<ElementRef<HTMLImageElement>>('img');
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');

  constructor() {
    const zone = inject(NgZone);
    let stop = (): void => undefined;
    let gone = false;
    inject(DestroyRef).onDestroy(() => {
      gone = true;
      stop();
    });
    afterNextRender(() => {
      const saver = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
      if (reducedMotion() || saver || typeof IntersectionObserver !== 'function') return;
      zone.runOutsideAngular(() => {
        // The photo shows first; the lamp switches on when the photo is near the screen and has loaded.
        const near = new IntersectionObserver(
          async ([entry]) => {
            if (!entry.isIntersecting) return;
            near.disconnect();
            try {
              // Unpacked away from the main thread, so a large photo never freezes the page.
              await this.img().nativeElement.decode();
              const file = await (await fetch(this.img().nativeElement.currentSrc)).blob();
              const picture = await createImageBitmap(file);
              if (!gone) stop = this.light(picture);
              picture.close();
            } catch {
              /* the plain photo stays */
            }
          },
          { rootMargin: '200px' },
        );
        near.observe(this.host);
        stop = () => near.disconnect();
      });
    });
  }

  private light(picture: ImageBitmap): () => void {
    const canvas = this.canvas().nativeElement;
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'low-power', failIfMajorPerformanceCaveat: true });
    if (!gl) return () => undefined;
    const program = gl.createProgram()!;
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return () => undefined;
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.bindAttribLocation(program, 0, 'p');
    gl.vertexAttribPointer(gl.getAttribLocation(program, 'p'), 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, picture);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const at = (name: string) => gl.getUniformLocation(program, name);
    const where = { size: at('size'), focus: at('focus'), lamp: at('lamp'), time: at('time') };
    // Pale studio light needs turning down to sit in a dark room.
    gl.uniform1f(at('exposure'), { lats: 0.72, front: 0.88, back: 0.98, arm: 1.12, curl: 0.62, legs: 0.92, grip: 0.74 }[this.photo()]);
    gl.uniform1f(at('detail'), { lats: -0.15, front: 0, back: -0.55, arm: 0.45, curl: 0.3, legs: 0.3, grip: 0.3 }[this.photo()]);
    // These two were already lit from the side, so they need far less added relief and no red light.
    gl.uniform1f(at('depth'), ['lats', 'front'].includes(this.photo()) ? 2.2 : 7);
    gl.uniform1f(at('murk'), this.photo() === 'arm' ? 1 : 0);
    gl.uniform2f(at('picture'), picture.width, picture.height);

    let frame = 0;
    let last = 0;
    let seen = false;
    let mouse: [number, number] | null = null;
    const lamp: [number, number] = [0.8, 0.1];
    const resize = () => {
      const scale = Math.min(devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(this.host.clientWidth * scale));
      canvas.height = Math.max(1, Math.round(this.host.clientHeight * scale));
      gl.viewport(0, 0, canvas.width, canvas.height);
    };
    const draw = (now: number) => {
      frame = requestAnimationFrame(draw);
      // Slow light needs no more than 40 frames a second.
      if (now - last < 24) return;
      last = now;
      const t = now / 1000;
      const goal = mouse ?? [0.5 + 0.42 * Math.sin(t * 0.5), 0.34 + 0.26 * Math.cos(t * 0.37)];
      lamp[0] += (goal[0] - lamp[0]) * 0.055;
      lamp[1] += (goal[1] - lamp[1]) * 0.055;
      const [fx, fy] = this.focus();
      gl.uniform2f(where.size, canvas.width, canvas.height);
      gl.uniform2f(where.focus, fx, fy);
      gl.uniform2f(where.lamp, lamp[0], lamp[1]);
      gl.uniform1f(where.time, t % 1000);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      canvas.classList.add('is-lit');
    };
    const play = () => {
      cancelAnimationFrame(frame);
      if (seen && !document.hidden) frame = requestAnimationFrame(draw);
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || !seen) return;
      const r = this.host.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width;
      const y = (e.clientY - r.top) / r.height;
      mouse = x > -0.6 && x < 1.6 && y > -0.2 && y < 1.2 ? [x, y] : null;
    };
    const lost = (e: Event) => {
      e.preventDefault();
      cancelAnimationFrame(frame);
      seen = false;
      canvas.classList.remove('is-lit');
    };
    const sized = new ResizeObserver(resize);
    const watch = new IntersectionObserver(([entry]) => {
      seen = entry.isIntersecting && !gl.isContextLost();
      play();
    });
    resize();
    sized.observe(this.host);
    watch.observe(this.host);
    addEventListener('pointermove', move, { passive: true });
    document.addEventListener('visibilitychange', play);
    canvas.addEventListener('webglcontextlost', lost);
    return () => {
      cancelAnimationFrame(frame);
      sized.disconnect();
      watch.disconnect();
      removeEventListener('pointermove', move);
      document.removeEventListener('visibilitychange', play);
      canvas.removeEventListener('webglcontextlost', lost);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    };
  }
}
