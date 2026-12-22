# Gym pictures

The 3D scenes behind `client/src/assets/images/gym-*.webp`. `core.glsl` is a small path tracer, `kit.glsl` holds the equipment and `arm.glsl` the steel arm.

Run from this folder with `NODE_PATH=../../client/node_modules`:

    node render.js arm arm.png 1440 1800 180 '0,0.9,10.5;0.55,0.15,0;1.45;0;10'

The arguments are scene, output file, width, height, samples, then camera position, target, zoom, blur and focus distance.
For the equipment, put these three lines above a copy of `kit.glsl` and render that copy:

| Scene | Lines | Camera |
| --- | --- | --- |
| Lit floor | `#define S_HERO`, `#define HS 1.9`, `#define WZ (-7.)` | `0.2,2.5,10.5;0.4,1.9,0;1.55;0.05;9.3` |
| Barbell | `#define S_BAR`, `#define HS 2.`, `#define WZ (-9.)` | `3.8,2.6,9.5;0.4,2.6,0;1.5;0.05;9` |
| Kettlebells | `#define S_BELLS`, `#define HS 1.7`, `#define WZ (-6.)` | `0.3,2.5,10.2;0.2,1.75,0;1.6;0.05;9.2` |
| Dumbbell rack | `#define S_RACK`, `#define HS 1.7`, `#define WZ (-9.)` | `-5,3.8,9.5;0.5,3.1,0;1.5;0.05;9.5` |
