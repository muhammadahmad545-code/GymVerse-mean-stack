# Gym pictures

The gym and equipment pictures on the site are our own work, made from the scenes in this folder. The pictures of people are free photos, listed in the main README.

## Rendered pictures (`client/src/assets/images/gym-*.webp`)

`core.glsl` is a small path tracer. `kit.glsl` holds the equipment. `hall.glsl` holds the gym hall.

Copy a scene, put its lines on top, and render the copy from this folder with `NODE_PATH=../../client/node_modules`:

    node render.js my-scene out.png 2400 1615 36 '0.2,2.5,10.5;0.4,1.9,0;1.55;0.04;9.3'

The arguments are scene, output file, width, height, samples, then camera position, target, zoom, blur and focus distance.

| Picture | Scene | Lines | Camera |
| --- | --- | --- | --- |
| Lit floor | kit | `#define S_HERO`, `#define HS 1.9`, `#define WZ (-7.)` | `0.2,2.5,10.5;0.4,1.9,0;1.55;0.04;9.3` |
| Barbell | kit | `#define S_BAR`, `#define HS 2.`, `#define WZ (-9.)` | `3.8,2.6,9.5;0.4,2.6,0;1.5;0.04;9` |
| Kettlebells | kit | `#define S_BELLS`, `#define HS 1.7`, `#define WZ (-6.)` | `0.3,2.5,10.2;0.2,1.75,0;1.6;0.04;9.2` |
| Dumbbell rack | kit | `#define S_RACK`, `#define HS 1.7`, `#define WZ (-9.)` | `-5,3.8,9.5;0.5,3.1,0;1.5;0.04;9.5` |
| Gym hall | hall | `#define HS 5.6`, `#define MAN vec3(5.5,0,-9.)`, `#define MANP vec3(5.5,0,-9.)`, `#define CEILE vec3(5.2,5.1,5.)`, `#define KEYL vec3(16,17.5,20)`, `#define KEYR vec3(34,8,4.5)` | `9,7,34;0,16,-20;.95;0;40` |

The two "lights off" pictures are the same scenes with the ceiling lights turned down.
