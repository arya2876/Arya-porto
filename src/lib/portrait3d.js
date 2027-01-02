import { clampTexture, createMesh, imageTexture } from './gl';

/*
 * Potret 3D hero. Fotonya dipasang di lembar relief (kepala dan helm menonjol ke depan) yang
 * dibuat di Blender (blender/hero_photo.py), jadi ada kedalaman saat badannya menoleh. Cahaya
 * studio sudah ada di foto; di sini hanya disesuaikan dengan arah barunya.
 *
 * Satuannya lebar foto, titik nol di sumbu putar. PIVOT dan DIST sama dengan di hero_photo.py.
 */
const PHOTO = [1284, 2046];
const PIVOT = [650 / PHOTO[0], 640 / PHOTO[0]];

const VERTEX = `#version 300 es
const vec2 PIVOT = vec2(${PIVOT});
const float DIST = 4.0;
in vec3 position;
in vec3 normal;
in vec2 uv;
uniform vec2 uTurn;     // menoleh, menunduk (radian)
uniform float uScale;   // model disimpan dalam -1..1
uniform vec4 uFrame;    // kotak kanvas di foto: kiri, atas, lebar, tinggi
out vec2 vUv;
out vec3 vNormal;
out vec3 vRestNormal;

vec3 turn(vec3 p) {
  vec2 c = cos(uTurn), s = sin(uTurn);
  p = vec3(p.x, p.y * c.y - p.z * s.y, p.y * s.y + p.z * c.y);
  return vec3(p.x * c.x + p.z * s.x, p.y, p.z * c.x - p.x * s.x);
}
vec2 onPhoto(vec3 p) { return PIVOT + p.xy * vec2(1.0, -1.0) * DIST / (DIST - p.z); }

void main() {
  vec3 p = turn(position * uScale);
  float w = (DIST - p.z) / DIST;
  vec2 at = (onPhoto(p) - uFrame.xy) / uFrame.zw;
  gl_Position = vec4((at * vec2(2.0, -2.0) + vec2(-1.0, 1.0)) * w, -p.z * 0.5 * w, w);
  vUv = uv;
  vRestNormal = normal;
  vNormal = turn(normal);
}`;

/* Arah lampu utama di foto: kiri atas, sedikit di depan. */
const KEY = [-0.411, 0.685, 0.603];

const SURFACE = `
in vec2 vUv;
in vec3 vNormal;
in vec3 vRestNormal;
out vec4 color;
uniform sampler2D uMap;
uniform vec3 uKey;      // arah lampu utama, bergeser sedikit mengikuti kursor
const vec3 KEY = vec3(${KEY});

float light(vec3 n, vec3 key) {
  return 0.55 + 0.9 * max(dot(n, key), 0.0) + 0.25 * max(dot(n, vec3(0.759, 0.158, 0.632)), 0.0);
}

void main() {
  color = texture(uMap, vUv, -0.5);
  if (color.a < 0.01) discard;
  // Cahaya lama dibagi keluar, yang baru dikalikan; akar supaya perubahannya tetap halus.
  float lit = light(normalize(vNormal), uKey) / light(normalize(vRestNormal), KEY);
  color.rgb = min(color.rgb * sqrt(clamp(lit, 0.6, 1.5)), color.a);
}`;

/* Helm kaca: r = garis, g = isi yang menebal ke tepi, a = siluet (garis tepinya dibuat COMPOSITE). */
const GHOST = `
in vec2 vUv;
in vec3 vNormal;
out vec4 color;
uniform float uScan;    // garis pindai, 0 = ubun-ubun, 1 = dagu
uniform float uTrace;   // 1 = garis ciri (bukaan visor, ventilasi, engsel)

float lines(float v) {
  float w = fwidth(v), d = abs(fract(v - 0.5) - 0.5);
  return (1.0 - smoothstep(w * 0.3, w * 1.3, d)) * (1.0 - smoothstep(0.16, 0.42, w));
}

void main() {
  float behind = uScan - vUv.y;
  float trail = behind > 0.0 ? exp(-behind * 5.0) : 0.0;
  float front = 1.0 - smoothstep(0.0, fwidth(vUv.y) * 1.6, abs(behind));
  float edge = 1.0 - clamp(normalize(vNormal).z, 0.0, 1.0);
  float wire = max(lines(vUv.x * 72.0), lines(vUv.y * 44.0)) * trail * trail;
  color = vec4(max(uTrace * (0.5 + 0.5 * trail), max(wire * 0.34, front * 0.85)), edge * edge * edge * (0.45 + 0.4 * trail) + trail * 0.07, 0.0, 1.0);
}`;

/* x = helm padat, y = pita kaca di sekelilingnya, z = garis batasnya. uLock menyapu helm dari
   atas ke bawah dengan tepi melengkung. */
const MASK = `
// B-spline bikubik: kisi simulasinya kasar, tanpa ini tepinya tampak bersudut.
float inkAt(vec2 at) {
  vec2 size = vec2(textureSize(uInk, 0));
  vec2 p = at * size - 0.5, f = fract(p), base = p - f + 0.5;
  vec2 f2 = f * f, f3 = f2 * f;
  vec2 w0 = (1.0 - f) * (1.0 - f) * (1.0 - f) / 6.0, w3 = f3 / 6.0;
  vec2 w1 = (4.0 - 6.0 * f2 + 3.0 * f3) / 6.0, w2 = 1.0 - w0 - w1 - w3;
  vec2 g0 = w0 + w1, g1 = w2 + w3;
  vec2 a = (base - 1.0 + w1 / g0) / size, b = (base + 1.0 + w3 / g1) / size;
  return g0.y * (g0.x * texture(uInk, a).r + g1.x * texture(uInk, vec2(b.x, a.y)).r)
    + g1.y * (g0.x * texture(uInk, vec2(a.x, b.y)).r + g1.x * texture(uInk, b).r);
}

vec3 reveal(vec2 at) {
  float curve = at.y + sin(at.x * 3.14159) * sin(uLock * 3.14159) * 0.22;
  float wipe = 0.5 + (uLock * 1.9 - 0.45 - (1.0 - curve)) * 1.5;
  float ink = max(inkAt(at), wipe);
  float soft = max(fwidth(ink), 1e-4) * 0.75;
  float solid = smoothstep(0.5 - soft, 0.5 + soft, ink);
  return vec3(solid, smoothstep(0.30 - soft, 0.30 + soft, ink) * (1.0 - solid), 1.0 - smoothstep(soft, soft * 3.0, abs(ink - 0.5)));
}`;

const COMPOSITE = `
in vec2 vUv;
out vec4 color;
uniform sampler2D uBare;
uniform sampler2D uWorn;
uniform sampler2D uGhost;
uniform sampler2D uInk;
uniform float uLock;
uniform float uGray;    // 0..1, duotone
uniform float uGlass;   // kuat helm kaca
uniform float uPen;     // tebal garis tepinya, piksel
uniform float uPaper;   // 1 = latar halaman terang
${MASK}

/* Garis tepi setebal uPen di sepanjang siluet; gelap di atas warna terang, terang di atas yang lain. */
vec4 glass(vec4 under, vec3 mask) {
  vec4 ghost = texture(uGhost, vUv);
  vec2 pen = uPen / vec2(textureSize(uGhost, 0));
  float cover = ghost.a;
  for (int i = 0; i < 8; i++) {
    float turn = float(i) * 0.785398;
    cover += texture(uGhost, vUv + vec2(cos(turn), sin(turn)) * pen).a;
  }
  cover /= 9.0;
  float contour = smoothstep(0.15, 0.9, 4.0 * cover * (1.0 - cover));
  float paper = min(min(under.r, under.g), under.b) + (1.0 - under.a) * uPaper;
  vec3 ink = mix(vec3(0.95, 0.97, 1.0), vec3(0.06, 0.09, 0.16), smoothstep(0.68, 0.86, paper));
  float alpha = max(contour * 0.55, ghost.r * 0.6) + ghost.g * 0.42;
  alpha = clamp(alpha * (1.0 + 0.5 * mask.y), 0.0, 1.0) * (1.0 - mask.x) * uGlass;
  return vec4(ink * alpha, alpha);
}

void main() {
  vec3 mask = reveal(vUv);
  // Pita kaca membiaskan wajah sedikit mengikuti lereng tintanya.
  vec2 texel = 1.0 / vec2(textureSize(uInk, 0));
  vec2 bend = vec2(inkAt(vUv + vec2(texel.x, 0.0)), inkAt(vUv + vec2(0.0, texel.y))) - inkAt(vUv);
  vec4 bare = texture(uBare, vUv - clamp(bend * 0.1, -0.006, 0.006) * mask.y);
  vec4 worn = texture(uWorn, vUv);

  color = mix(bare, worn, max(mask.x, mask.y * 0.3));
  vec4 pane = glass(color, mask);
  color = pane + color * (1.0 - pane.a);
  color.rgb = mix(color.rgb, vec3(0.9, 0.95, 1.0) * color.a, mask.z * 0.55 * (1.0 - uGray));

  float luma = dot(color.rgb, vec3(0.299, 0.587, 0.114));
  vec3 duotone = vec3(0.05, 0.08, 0.15) * color.a + vec3(0.78, 0.8, 0.8) * luma;
  color.rgb = mix(color.rgb, duotone, uGray);
}`;

const LAYOUT = (gl) => ({
  stride: 16,
  attributes: [[3, gl.SHORT, 0], [3, gl.BYTE, 8], [2, gl.UNSIGNED_SHORT, 12]],
});

/** Baca hero-photo.glb (tata letaknya ditulis write_glb() di blender/hero_photo.py). */
const readModel = (gl, buffer) => {
  const view = new DataView(buffer);
  const length = view.getUint32(12, true);
  const gltf = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 20, length)));
  const bytes = (index) => {
    const { byteOffset, byteLength } = gltf.bufferViews[gltf.accessors[index].bufferView];
    return buffer.slice(28 + length + byteOffset, 28 + length + byteOffset + byteLength);
  };
  const meshes = {};
  gltf.nodes.forEach(({ name, mesh }) => {
    const { attributes, indices } = gltf.meshes[mesh].primitives[0];
    meshes[name] = createMesh(gl, {
      ...LAYOUT(gl),
      vertices: bytes(attributes.POSITION),
      indices: new Uint16Array(bytes(indices), 0, gltf.accessors[indices].count),
    });
  });
  return { meshes, scale: gltf.nodes[0].scale[0] };
};

/** Foto datar, untuk gambar dari dashboard yang tidak punya model. */
const flatModel = (gl) => {
  const scale = 2;
  const vertices = new ArrayBuffer(64);
  const view = new DataView(vertices);
  [[0, 0], [1, 0], [0, 1], [1, 1]].forEach(([u, v], i) => {
    const at = i * 16;
    view.setInt16(at, ((u - PIVOT[0]) / scale) * 32767, true);
    view.setInt16(at + 2, ((PIVOT[1] - (v * PHOTO[1]) / PHOTO[0]) / scale) * 32767, true);
    view.setInt8(at + 10, 127);
    view.setUint16(at + 12, u * 65535, true);
    view.setUint16(at + 14, v * 65535, true);
  });
  const sheet = createMesh(gl, { ...LAYOUT(gl), vertices, indices: new Uint16Array([0, 2, 1, 1, 2, 3]) });
  return { meshes: { Photo: sheet, Worn: sheet }, scale };
};

/** Buffer gambar dengan antialias; `resolve()` memindahkannya ke `texture`. */
const layer = (gl) => {
  const texture = clampTexture(gl, gl.LINEAR);
  const output = gl.createFramebuffer();
  const input = gl.createFramebuffer();
  const paint = gl.createRenderbuffer();
  const depth = gl.createRenderbuffer();
  const samples = Math.min(4, gl.getParameter(gl.MAX_SAMPLES));
  let width = 0;
  let height = 0;
  return {
    texture,
    begin(w, h) {
      if (w !== width || h !== height) {
        [width, height] = [w, h];
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        gl.bindFramebuffer(gl.FRAMEBUFFER, output);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
        gl.bindFramebuffer(gl.FRAMEBUFFER, input);
        [[paint, gl.RGBA8, gl.COLOR_ATTACHMENT0], [depth, gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT]].forEach(([buffer, format, slot]) => {
          gl.bindRenderbuffer(gl.RENDERBUFFER, buffer);
          gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, format, w, h);
          gl.framebufferRenderbuffer(gl.FRAMEBUFFER, slot, gl.RENDERBUFFER, buffer);
        });
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, input);
      gl.viewport(0, 0, w, h);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    },
    resolve() {
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, input);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, output);
      gl.blitFramebuffer(0, 0, width, height, 0, 0, width, height, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
    },
  };
};

/** Unduh modelnya; dipanggil sebelum ada konteks WebGL. */
export const loadPortrait = async () => {
  const response = await fetch('/models/hero-photo.glb');
  if (!response.ok) throw new Error(`hero-photo.glb: ${response.status}`);
  return response.arrayBuffer();
};

const SCAN = 7.5; // detik dari satu sapuan garis pindai ke sapuan berikutnya

/**
 * `face`/`helmet` = kedua gambar; `buffer` = hasil loadPortrait, atau null untuk
 * menampilkan gambarnya datar tanpa helm kaca (efek cairannya tetap sama).
 */
export const createPortrait = (stage, { face, helmet, buffer }) => {
  const { gl, canvas, program } = stage;
  const model = buffer ? readModel(gl, buffer) : flatModel(gl);
  const surface = program(SURFACE, VERTEX);
  const [bare, worn] = [['Photo', face], ['Worn', helmet]].map(([name, image]) => ({
    mesh: model.meshes[name],
    map: imageTexture(gl, image),
  }));
  const ghost = buffer && program(GHOST, VERTEX);
  const compose = program(COMPOSITE);
  const [bareLayer, wornLayer, ghostLayer] = [layer(gl), layer(gl), layer(gl)];

  /**
   * `frame` = kotak kanvas di foto (kiri, atas, lebar, tinggi; dalam lebar foto), `turn` =
   * menoleh dan menunduk (radian), `light` = arah kursor -1..1, `dark` = latar halaman gelap.
   */
  return ({ ink, frame, turn, light, lock, gray, time, dark }) => {
    const { width, height } = canvas;
    const pose = { uTurn: buffer ? turn : [0, 0], uScale: model.scale, uFrame: frame };
    const key = buffer ? [KEY[0] + light[0] * 0.5, KEY[1] - light[1] * 0.3, KEY[2]] : KEY;
    const uKey = key.map((value) => value / Math.hypot(...key));
    const paint = (target, { mesh, map }) => {
      target.begin(width, height);
      surface({ ...pose, uKey, uMap: map }, mesh);
      target.resolve();
    };

    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);

    if (lock < 0.999) paint(bareLayer, bare);
    paint(wornLayer, worn);

    const glass = buffer && lock < 0.999 ? 1 - gray : 0;
    if (glass > 0.01) {
      gl.enable(gl.CULL_FACE);
      gl.cullFace(gl.BACK);
      ghostLayer.begin(width, height);
      const scan = { ...pose, uScan: ((time / SCAN) % 1) * 1.9 - 0.1 };
      ghost({ ...scan, uTrace: 0 }, model.meshes.Ghost);
      ghost({ ...scan, uTrace: 1 }, model.meshes.Lines);
      ghostLayer.resolve();
    }

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, width, height);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    compose({
      uBare: bareLayer.texture,
      uWorn: wornLayer.texture,
      uGhost: ghostLayer.texture,
      uInk: ink,
      uLock: lock,
      uGray: gray,
      uGlass: glass,
      uPen: (width / frame[2] / PHOTO[0]) * 1.9,
      uPaper: dark ? 0 : 1,
    });
  };
};
