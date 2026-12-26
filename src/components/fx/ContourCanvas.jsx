import { useEffect, useRef } from 'react';
import { createGL, NOISE } from '../../lib/gl';
import { prefersReducedMotion, whileVisible } from '../../lib/motion';
import { pageCovered } from '../../lib/tone';

const FRAGMENT = `
in vec2 vUv;
out vec4 color;
uniform vec2 uSize;     // ukuran elemen, px CSS
uniform vec2 uPointer;  // px CSS dari kiri-bawah
uniform float uPush;    // 0..1, kuatnya dorongan kursor
uniform float uTime;
uniform float uScroll;
uniform vec4 uLine;
${NOISE}

void main() {
  vec2 px = vUv * uSize;
  vec2 p = vec2(px.x, px.y - uScroll) / 620.0;
  float height = noise(vec3(p, uTime)) + 0.32 * noise(vec3(p * 2.1 + 7.0, uTime * 1.4));

  // Kursor mengangkat "permukaan", jadi garis di sekitarnya ikut melengkung.
  vec2 d = (px - uPointer) / 210.0;
  height += uPush * 0.42 * exp(-dot(d, d));

  float level = height * 5.2;
  float slope = max(length(vec2(dFdx(level), dFdy(level))), 0.0008);
  float line = 1.0 - smoothstep(0.35, 1.35, abs(fract(level) - 0.5) / slope);
  float fill = smoothstep(0.34, 0.345, height) * 0.16;

  color = vec4(uLine.rgb, 1.0) * uLine.a * max(line, fill);
}`;

/** "rgba(1, 2, 3, 0.4)" -> [r, g, b, a] skala 0..1 */
const parseColor = (value) => {
  const [r = 0, g = 0, b = 0, a = 1] = (value.match(/[\d.]+/g) || []).map(Number);
  return [r / 255, g / 255, b / 255, a];
};

/**
 * Latar garis kontur yang bergerak pelan dan melengkung mengikuti kursor.
 * Warnanya diambil dari --line, jadi ikut berubah saat tone/tema berganti.
 */
const ContourCanvas = ({ page = false }) => {
  const hostRef = useRef(null);

  useEffect(() => {
    const host = hostRef.current;
    const stage = createGL(host);
    if (!stage) return undefined;

    const draw = stage.program(FRAGMENT);
    const still = prefersReducedMotion();
    const pointer = { x: 0, y: 0, tx: 0, ty: 0, push: 0, target: 0 };
    const readLine = () => parseColor(getComputedStyle(host).getPropertyValue('--line'));
    let goal = readLine();
    let line = goal;
    let skip = false;

    const render = (time, delta = 1 / 60) => {
      const scroll = page ? window.scrollY : 0;
      const follow = 1 - Math.exp(-delta * 5);
      pointer.x += (pointer.tx - pointer.x) * follow;
      pointer.y += (pointer.ty - pointer.y) * follow;
      pointer.push += (pointer.target - pointer.push) * (1 - Math.exp(-delta * 2.5));

      const blend = still ? 1 : 1 - Math.exp(-delta * 4);
      line = line.map((value, i) => value + (goal[i] - value) * blend);

      stage.resize(1.5);
      stage.gl.viewport(0, 0, stage.canvas.width, stage.canvas.height);
      draw({
        uSize: [host.clientWidth, host.clientHeight],
        uPointer: [pointer.x, host.clientHeight - pointer.y],
        uPush: pointer.push,
        uTime: still ? 3 : time * 0.035,
        uScroll: scroll * 0.22,
        uLine: line,
      });
    };

    const toneWatcher = new MutationObserver(() => {
      goal = readLine();
      if (still) render(0);
    });
    toneWatcher.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-tone'] });

    if (still) {
      render(0);
      const observer = new ResizeObserver(() => render(0));
      observer.observe(host);
      return () => {
        toneWatcher.disconnect();
        observer.disconnect();
        stage.dispose();
      };
    }

    const onMove = (e) => {
      if (e.pointerType === 'touch') return;
      const rect = host.getBoundingClientRect();
      pointer.tx = e.clientX - rect.left;
      pointer.ty = e.clientY - rect.top;
      pointer.target = 1;
    };
    const onLeave = () => {
      pointer.target = 0;
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    document.documentElement.addEventListener('pointerleave', onLeave);

    let lastScroll = -1;
    const stop = whileVisible(host, (time, delta) => {
      if (page && pageCovered()) return;
      // Gerak diamnya sangat pelan: cukup 30 fps. Latar halaman ikut scroll, jadi penuh.
      const moving = (page && window.scrollY !== lastScroll) || pointer.target - pointer.push > 0.02;
      lastScroll = window.scrollY;
      skip = !skip && !moving;
      if (!skip) render(time, moving ? delta : delta * 2);
    });

    return () => {
      stop();
      toneWatcher.disconnect();
      window.removeEventListener('pointermove', onMove);
      document.documentElement.removeEventListener('pointerleave', onLeave);
      stage.dispose();
    };
  }, [page]);

  return <div ref={hostRef} className={`contour ${page ? 'contour--page toned' : ''}`} aria-hidden="true" />;
};

export default ContourCanvas;
