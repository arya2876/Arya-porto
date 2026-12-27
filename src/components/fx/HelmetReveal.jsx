import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { createGL, NOISE } from '../../lib/gl';
import { gsap, prefersReducedMotion, whileVisible } from '../../lib/motion';
import { useLoading } from '../../context/LoadingContext';
import { usePortfolioContext } from '../../context/PortfolioDataContext';

/* Kolam kecil berisi jejak kursor: tiap langkah memudar sambil hanyut sedikit. */
const TRAIL = `
in vec2 vUv;
out vec4 color;
uniform sampler2D uPrev;
uniform vec2 uFrom;
uniform vec2 uTo;
uniform float uAspect;
uniform float uForce;
uniform float uTime;
${NOISE}

void main() {
  vec2 p = vec2(vUv.x * uAspect, vUv.y);
  vec2 drift = vec2(noise(vec3(p * 5.0, uTime)), noise(vec3(p * 5.0 + 9.0, uTime))) * 0.004;
  vec2 t = 1.0 / vec2(textureSize(uPrev, 0));
  vec2 at = vUv + drift;
  float prev = texture(uPrev, at).r * 0.6 + 0.1 * (
    texture(uPrev, at + vec2(t.x, 0.0)).r + texture(uPrev, at - vec2(t.x, 0.0)).r +
    texture(uPrev, at + vec2(0.0, t.y)).r + texture(uPrev, at - vec2(0.0, t.y)).r);

  vec2 a = uFrom * vec2(uAspect, 1.0);
  vec2 ab = uTo * vec2(uAspect, 1.0) - a;
  float along = clamp(dot(p - a, ab) / max(dot(ab, ab), 1e-6), 0.0, 1.0);
  float brush = uForce * smoothstep(0.29, 0.06, length(p - a - ab * along));

  color = vec4(max(prev - 0.0085, brush), 0.0, 0.0, 1.0);
}`;

/* Wajah <-> helm: jejak + noise dipotong di satu ambang, jadi tepinya seperti cairan. */
const PORTRAIT = `
in vec2 vUv;
out vec4 color;
uniform sampler2D uFace;
uniform sampler2D uHelmet;
uniform sampler2D uTrail;
uniform float uCrop;    // bagian foto yang masuk kanvas, dihitung dari atas
uniform float uAspect;
uniform float uTime;
uniform float uLock;    // 0..1, helm terpasang penuh
uniform float uGray;    // 0..1, duotone
uniform vec3 uRim;
${NOISE}

void main() {
  vec2 uv = vec2(vUv.x, (1.0 - vUv.y) * uCrop);
  vec3 p = vec3(vUv.x * uAspect, vUv.y, uTime * 0.4);
  float wobble = 0.16 * noise(p * vec3(5.0, 5.0, 1.0)) + 0.07 * noise(p * vec3(12.0, 12.0, 1.3));

  float reveal = max(texture(uTrail, vUv).r, uLock * 2.1 - (1.0 - vUv.y) * 1.4) + wobble;
  float helmet = smoothstep(0.45, 0.5, reveal);
  float rim = smoothstep(0.38, 0.47, reveal) * (1.0 - smoothstep(0.48, 0.6, reveal));

  vec4 c = mix(texture(uFace, uv), texture(uHelmet, uv), helmet);
  c.rgb = mix(c.rgb, uRim * c.a, rim * 0.5 * (1.0 - uGray));

  float luma = dot(c.rgb, vec3(0.299, 0.587, 0.114));
  vec3 duotone = vec3(0.05, 0.08, 0.15) * c.a + vec3(0.78, 0.8, 0.8) * luma;
  c.rgb = mix(c.rgb, duotone, uGray);
  color = c;
}`;

const STEP = 1 / 60;
const TRAIL_WIDTH = 150;
const FACE_RATIO = 2046 / 1284; // tinggi : lebar kedua foto

const imageTexture = (gl, image) => {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return texture;
};

const trailBuffer = (gl, width, height) => {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const target = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, target);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
  gl.clearColor(0, 0, 0, 1);
  gl.clear(gl.COLOR_BUFFER_BIT);
  return { texture, target };
};

/**
 * Potret hero: kursor menyapu helm balap ke atas wajah dengan tepi cair, klik/tap
 * memasang atau melepas helm sepenuhnya. Saat didiamkan (atau di layar sentuh)
 * sapuannya jalan sendiri. Tanpa WebGL2 / dengan reduced motion: dua <img> biasa.
 *
 * ref.current.setGray(0..1) dipakai Hero untuk duotone saat potret mengecil.
 */
const HelmetReveal = forwardRef(function HelmetReveal({ alt }, ref) {
  const hostRef = useRef(null);
  const faceRef = useRef(null);
  const helmetRef = useRef(null);
  const state = useRef({ gray: 0, lock: 1 });
  const [locked, setLocked] = useState(false);
  const [live, setLive] = useState(false);
  const { isLoaded } = useLoading();
  const { portrait } = usePortfolioContext();

  useImperativeHandle(ref, () => ({
    setGray: (value) => {
      state.current.gray = value;
      hostRef.current?.style.setProperty('--gray', value);
    },
  }), []);

  // Pembuka: helm terpasang di balik loader, lalu luruh memperlihatkan wajah.
  useEffect(() => {
    if (!isLoaded) return undefined;
    const tween = gsap.to(state.current, {
      lock: locked ? 1 : 0,
      duration: 1.5,
      delay: locked ? 0 : 0.35,
      ease: 'power2.inOut',
    });
    return () => tween.kill();
  }, [isLoaded, locked]);

  useEffect(() => {
    if (prefersReducedMotion()) return undefined;
    const host = hostRef.current;
    let disposed = false;
    let cleanup = () => {};

    Promise.all([faceRef.current.decode(), helmetRef.current.decode()])
      .then(() => {
        const stage = disposed ? null : createGL(host);
        if (!stage) return;
        const { gl, canvas, program } = stage;
        // GPU mencabut konteks (sering di ponsel): kembali ke <img>.
        canvas.addEventListener('webglcontextlost', () => setLive(false));

        const drawTrail = program(TRAIL);
        const drawPortrait = program(PORTRAIT);
        const face = imageTexture(gl, faceRef.current);
        const helmet = imageTexture(gl, helmetRef.current);
        const trailHeight = Math.round((TRAIL_WIDTH * host.clientHeight) / host.clientWidth);
        let front = trailBuffer(gl, TRAIL_WIDTH, trailHeight);
        let back = trailBuffer(gl, TRAIL_WIDTH, trailHeight);

        const pen = { x: 0.5, y: 0.7, fromX: 0.5, fromY: 0.7, force: 0 };
        const mouse = { x: 0, y: 0, inside: false, movedAt: -10 };

        const onMove = (e) => {
          if (e.pointerType === 'touch') return;
          const box = host.getBoundingClientRect();
          mouse.x = (e.clientX - box.left) / box.width;
          mouse.y = 1 - (e.clientY - box.top) / box.height;
          mouse.inside = mouse.x > -0.05 && mouse.x < 1.05 && mouse.y > 0 && mouse.y < 1.05;
          mouse.movedAt = performance.now() / 1000;
        };
        window.addEventListener('pointermove', onMove, { passive: true });

        let pending = 0;
        const stop = whileVisible(host, (time, delta) => {
          const aspect = host.clientWidth / host.clientHeight;
          const crop = Math.min(1, host.clientHeight / (host.clientWidth * FACE_RATIO));

          // Kursor diam > 3 dtk: "tangan hantu" menyapu pelan di sekitar kepala.
          const idle = !mouse.inside || time - mouse.movedAt > 3;
          const headY = 1 - 0.2 / crop;
          const goal = idle
            ? { x: 0.5 + Math.sin(time * 0.9) * 0.17, y: headY + Math.sin(time * 1.7) * (0.075 / crop) }
            : mouse;
          const force = idle ? 0.55 + 0.45 * Math.sin(time * 0.55) : 1;

          pending = Math.min(pending + delta, STEP * 4);
          gl.disable(gl.BLEND);
          gl.viewport(0, 0, TRAIL_WIDTH, trailHeight);
          while (pending >= STEP) {
            pending -= STEP;
            pen.fromX = pen.x;
            pen.fromY = pen.y;
            const follow = idle ? 0.05 : 0.22;
            pen.x += (goal.x - pen.x) * follow;
            pen.y += (goal.y - pen.y) * follow;
            pen.force += (force - pen.force) * 0.08;
            gl.bindFramebuffer(gl.FRAMEBUFFER, back.target);
            drawTrail({
              uPrev: front.texture,
              uFrom: [pen.fromX, pen.fromY],
              uTo: [pen.x, pen.y],
              uAspect: aspect,
              uForce: pen.force,
              uTime: time * 0.6,
            });
            [front, back] = [back, front];
          }

          stage.resize(1.5);
          gl.bindFramebuffer(gl.FRAMEBUFFER, null);
          gl.viewport(0, 0, canvas.width, canvas.height);
          drawPortrait({
            uFace: face,
            uHelmet: helmet,
            uTrail: front.texture,
            uCrop: crop,
            uAspect: aspect,
            uTime: time,
            uLock: state.current.lock,
            uGray: state.current.gray,
            uRim: [0.38, 0.65, 0.98],
          });
        });

        setLive(true);
        cleanup = () => {
          stop();
          window.removeEventListener('pointermove', onMove);
          stage.dispose();
          setLive(false);
        };
      })
      .catch((error) => console.warn('[HelmetReveal] pakai tampilan statis:', error.message));

    return () => {
      disposed = true;
      cleanup();
    };
  }, []);

  return (
    <div ref={hostRef} className={`helmet ${live ? 'is-live' : ''} ${locked ? 'is-locked' : ''}`}>
      {/* crossOrigin: tanpa itu WebGL menolak gambar dari server lain (unggahan dashboard) */}
      <img ref={faceRef} src={portrait.face} crossOrigin="anonymous" alt={alt} draggable={false} />
      <img ref={helmetRef} src={portrait.helmet} crossOrigin="anonymous" alt="" className="helmet-on" draggable={false} />
      <button
        type="button"
        className="helmet-toggle"
        aria-pressed={locked}
        aria-label="Racing helmet"
        data-sound="visor"
        onClick={() => setLocked((value) => !value)}
      />
    </div>
  );
});

export default HelmetReveal;
