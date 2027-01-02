import { clampTexture } from './gl';

/* Kecepatan dalam "tinggi kanvas per detik"; warna (tinta) 0..1. */
const ADVECT = `
in vec2 vUv;
out vec4 color;
uniform sampler2D uVelocity;
uniform sampler2D uField;
uniform vec2 uFrom;
uniform vec2 uTo;
uniform vec4 uPush;     // yang ditambahkan kuas
uniform float uAspect;
uniform float uDelta;
uniform float uKeep;    // sisa setelah satu langkah
uniform float uFade;    // dikurangi tiap langkah
uniform float uRadius;
uniform float uInk;     // 1 = tinta (ambil yang terbesar), 0 = kecepatan (dijumlah)

void main() {
  vec2 at = vUv - uDelta * texture(uVelocity, vUv).xy / vec2(uAspect, 1.0);
  // Sedikit melebur dengan tetangganya: tanpa ini tepinya bergerigi saat kursor cepat.
  vec2 t = 1.0 / vec2(textureSize(uField, 0));
  vec4 near = texture(uField, at + vec2(t.x, 0.0)) + texture(uField, at - vec2(t.x, 0.0))
    + texture(uField, at + vec2(0.0, t.y)) + texture(uField, at - vec2(0.0, t.y));
  vec4 field = mix(texture(uField, at), near * 0.25, 0.3) * uKeep;

  vec2 p = (vUv - uFrom) * vec2(uAspect, 1.0);
  vec2 path = (uTo - uFrom) * vec2(uAspect, 1.0);
  float along = clamp(dot(p, path) / max(dot(path, path), 1e-7), 0.0, 1.0);
  vec2 away = (p - path * along) / uRadius;
  float brush = exp(-dot(away, away));

  color = mix(field + uPush * brush, max(field - uFade, uPush * brush), uInk);
}`;

const DIVERGENCE = `
in vec2 vUv;
out vec4 color;
uniform sampler2D uVelocity;

void main() {
  ivec2 p = ivec2(gl_FragCoord.xy), last = textureSize(uVelocity, 0) - 1;
  float l = p.x > 0 ? texelFetch(uVelocity, p - ivec2(1, 0), 0).x : 0.0;
  float r = p.x < last.x ? texelFetch(uVelocity, p + ivec2(1, 0), 0).x : 0.0;
  float b = p.y > 0 ? texelFetch(uVelocity, p - ivec2(0, 1), 0).y : 0.0;
  float t = p.y < last.y ? texelFetch(uVelocity, p + ivec2(0, 1), 0).y : 0.0;
  color = vec4(0.5 * (r - l + t - b), 0.0, 0.0, 1.0);
}`;

const NEIGHBOURS = `
in vec2 vUv;
out vec4 color;
uniform sampler2D uPressure;
uniform sampler2D uOther;
float at(ivec2 p) { return texelFetch(uPressure, clamp(p, ivec2(0), textureSize(uPressure, 0) - 1), 0).x; }
#define NEAR ivec2 p = ivec2(gl_FragCoord.xy); \\
  float l = at(p - ivec2(1, 0)), r = at(p + ivec2(1, 0)), b = at(p - ivec2(0, 1)), t = at(p + ivec2(0, 1));
`;

const PRESSURE = `${NEIGHBOURS}
void main() {
  NEAR
  color = vec4((l + r + b + t - texelFetch(uOther, p, 0).x) * 0.25, 0.0, 0.0, 1.0);
}`;

const PROJECT = `${NEIGHBOURS}
void main() {
  NEAR
  color = vec4(texelFetch(uOther, p, 0).xy - 0.5 * vec2(r - l, t - b), 0.0, 1.0);
}`;

const ROWS = 128;
const PRESSURE_STEPS = 12;

/**
 * Simulasi cairan kecil (stable fluids): kursor mendorong air dan meninggalkan
 * tinta, tinta ikut hanyut lalu memudar. `texture` berisi tintanya di kanal merah.
 */
export const createFluid = ({ gl, program }, aspect) => {
  if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) {
    throw new Error('tekstur float tidak didukung');
  }
  const rows = aspect > 1 ? ROWS : Math.round(ROWS * 1.4);
  const columns = Math.round(rows * aspect);

  const buffer = () => {
    const texture = clampTexture(gl, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, columns, rows, 0, gl.RGBA, gl.HALF_FLOAT, null);
    const target = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, target);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    return { texture, target };
  };
  /** Sepasang buffer: baca dari `.front`, tulis ke belakang, lalu ditukar. */
  const pair = () => {
    let back = buffer();
    const self = {
      front: buffer(),
      write(draw, uniforms) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, back.target);
        draw(uniforms);
        [self.front, back] = [back, self.front];
      },
    };
    return self;
  };

  const advect = program(ADVECT);
  const diverge = program(DIVERGENCE);
  const relax = program(PRESSURE);
  const project = program(PROJECT);
  const velocity = pair();
  const pressure = pair();
  const ink = pair();
  const divergence = pair();

  return {
    get texture() {
      return ink.front.texture;
    },
    /** `from`/`to` = lintasan kuas (0..1, y ke atas), `force` 0..1. */
    step({ from, to, force, delta }) {
      gl.disable(gl.BLEND);
      gl.disable(gl.DEPTH_TEST);
      gl.viewport(0, 0, columns, rows);
      const limit = (v) => Math.max(-3, Math.min(3, v));
      const brush = { uFrom: from, uTo: to, uAspect: aspect, uDelta: delta };

      velocity.write(advect, {
        ...brush,
        uVelocity: velocity.front.texture,
        uField: velocity.front.texture,
        uPush: [limit(((to[0] - from[0]) * aspect) / delta) * force * 0.55, limit((to[1] - from[1]) / delta) * force * 0.55, 0, 0],
        uKeep: 0.985,
        uFade: 0,
        uRadius: 0.11,
        uInk: 0,
      });
      divergence.write(diverge, { uVelocity: velocity.front.texture });
      for (let i = 0; i < PRESSURE_STEPS; i += 1) {
        pressure.write(relax, { uPressure: pressure.front.texture, uOther: divergence.front.texture });
      }
      velocity.write(project, { uPressure: pressure.front.texture, uOther: velocity.front.texture });
      ink.write(advect, {
        ...brush,
        uVelocity: velocity.front.texture,
        uField: ink.front.texture,
        uPush: [force, 0, 0, 1],
        uKeep: 0.992,
        uFade: 0.0055,
        uRadius: 0.185,
        uInk: 1,
      });
    },
  };
};
