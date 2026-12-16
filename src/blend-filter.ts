/**
 * The screen side of blend modes. Pixi's own ones turn black over empty canvas, so this
 * follows the standard formula, the same the 2D canvas uses for thumbnails and exports.
 */
import { BlendModeFilter } from 'pixi.js';
import { BLENDS, type Blend } from './blend';

export function blendFilter(blend: Blend): BlendModeFilter {
  const { f } = BLENDS.find(b => b.id === blend)!;
  const filter = new BlendModeFilter({
    gl: {
      functions: `float mixed(float b, float s) { ${f} }`,
      main: `
        vec3 cs = front.a > 0.0 ? front.rgb / front.a : vec3(0.0);
        vec3 cb = back.a > 0.0 ? back.rgb / back.a : vec3(0.0);
        vec3 both = vec3(mixed(cb.r, cs.r), mixed(cb.g, cs.g), mixed(cb.b, cs.b));
        finalColor = vec4(front.rgb * (1.0 - back.a) + front.a * back.a * both + (1.0 - front.a) * back.rgb, blendedAlpha) * uBlend;
      `,
    },
    gpu: { functions: '', main: '' }, // the renderer is always WebGL
  });
  filter.resolution = 'inherit';
  filter.antialias = 'inherit';
  return filter;
}
