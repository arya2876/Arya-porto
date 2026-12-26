/** Utilitas WebGL2 kecil yang dipakai ContourCanvas dan HelmetReveal. */

const VERTEX = `#version 300 es
in vec2 position;
out vec2 vUv;
void main() {
  vUv = position * 0.5 + 0.5;
  gl_Position = vec4(position, 0.0, 1.0);
}`;

/** Gradient noise 3D, hasil kira-kira -1..1. Disisipkan ke fragment shader. */
export const NOISE = `
vec3 hash3(ivec3 q) {
  uvec3 v = uvec3(q) * 1664525u + 1013904223u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  v ^= v >> 16u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  return vec3(v) * (2.0 / 4294967295.0) - 1.0;
}
float corner(ivec3 i, vec3 f, ivec3 o) { return dot(hash3(i + o), f - vec3(o)); }
float noise(vec3 p) {
  ivec3 i = ivec3(floor(p));
  vec3 f = fract(p);
  vec3 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(
    mix(mix(corner(i, f, ivec3(0,0,0)), corner(i, f, ivec3(1,0,0)), u.x),
        mix(corner(i, f, ivec3(0,1,0)), corner(i, f, ivec3(1,1,0)), u.x), u.y),
    mix(mix(corner(i, f, ivec3(0,0,1)), corner(i, f, ivec3(1,0,1)), u.x),
        mix(corner(i, f, ivec3(0,1,1)), corner(i, f, ivec3(1,1,1)), u.x), u.y),
    u.z);
}`;

const compile = (gl, type, source) => {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) {
    throw new Error(gl.getShaderInfoLog(shader));
  }
  return shader;
};

/**
 * Canvas dibuat di dalam effect (bukan lewat JSX) supaya aman dari mount ganda
 * StrictMode. Mengembalikan null kalau WebGL2 tidak ada atau hanya emulasi CPU;
 * pemanggil harus punya tampilan cadangan.
 */
export const createGL = (host) => {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    antialias: false,
    depth: false,
    failIfMajorPerformanceCaveat: true,
  });
  if (!gl) return null;
  host.appendChild(canvas);

  const quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);

  /** Program satu layar penuh; `draw(uniforms)` menerima angka, array 2-4, atau tekstur. */
  const program = (fragment) => {
    const prog = gl.createProgram();
    gl.attachShader(prog, compile(gl, gl.VERTEX_SHADER, VERTEX));
    gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, `#version 300 es\nprecision highp float;\n${fragment}`));
    gl.bindAttribLocation(prog, 0, 'position');
    gl.linkProgram(prog);
    const locations = {};
    const at = (name) => (locations[name] ??= gl.getUniformLocation(prog, name));

    return (uniforms) => {
      gl.useProgram(prog);
      let unit = 0;
      Object.entries(uniforms).forEach(([name, value]) => {
        if (value instanceof WebGLTexture) {
          gl.activeTexture(gl.TEXTURE0 + unit);
          gl.bindTexture(gl.TEXTURE_2D, value);
          gl.uniform1i(at(name), unit);
          unit += 1;
        } else if (Array.isArray(value)) gl[`uniform${value.length}fv`](at(name), value);
        else gl.uniform1f(at(name), value);
      });
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
  };

  const resize = (maxRatio = 1.5) => {
    const ratio = Math.min(window.devicePixelRatio || 1, maxRatio);
    const width = Math.max(1, Math.round(host.clientWidth * ratio));
    const height = Math.max(1, Math.round(host.clientHeight * ratio));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    return ratio;
  };

  const dispose = () => {
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    canvas.remove();
  };

  return { gl, canvas, program, resize, dispose };
};
