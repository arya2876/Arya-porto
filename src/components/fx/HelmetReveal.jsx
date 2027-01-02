import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { createFluid } from '../../lib/fluid';
import { createGL } from '../../lib/gl';
import { gsap, prefersReducedMotion, whileVisible } from '../../lib/motion';
import { createPortrait, loadPortrait } from '../../lib/portrait3d';
import { portrait as original } from '../../data/story';
import { useLoading } from '../../context/LoadingContext';
import { usePortfolioContext } from '../../context/PortfolioDataContext';

const STEP = 1 / 60;
const YAW = 0.15; // simpangan badan terbesar, radian
const PITCH = 0.05;
const EYES = { x: 0.505, y: 0.334 }; // letak mata di foto, dalam lebar foto

const clamp = (value, limit) => Math.max(-limit, Math.min(limit, value));
const ease = (speed, delta) => 1 - Math.exp(-speed * delta);

/**
 * Potret hero 3D: fotonya menoleh sedikit ke arah kursor sebagai satu benda, dan kursor
 * menyapu helm balap ke atas wajah seperti cairan.
 * Helm kaca transparan selalu membayang di sekeliling kepala; klik/tap memasang atau melepas
 * helm sepenuhnya. Saat didiamkan (atau di layar sentuh) semuanya jalan sendiri.
 * Tanpa WebGL2 / dengan reduced motion: dua <img> biasa.
 *
 * Model 3D-nya dibuat khusus untuk dua gambar bawaan. Kalau gambarnya diganti dari
 * dashboard, gambar baru itu tampil datar dengan efek cairan yang sama.
 *
 * ref.current.setGray(0..1) dipakai Hero untuk duotone saat potret mengecil.
 */
const HelmetReveal = forwardRef(function HelmetReveal({ alt }, ref) {
  const hostRef = useRef(null);
  const stageRef = useRef(null);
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
    const host = stageRef.current;
    let disposed = false;
    let cleanup = () => {};

    const isOriginal = portrait.face === original.face && portrait.helmet === original.helmet;
    const model = isOriginal
      ? loadPortrait().catch((error) => console.warn('[HelmetReveal] model 3D gagal dimuat:', error.message))
      : null;

    Promise.all([model, faceRef.current.decode(), helmetRef.current.decode()])
      .then(([buffer]) => {
        const stage = disposed ? null : createGL(host);
        if (!stage) return;
        cleanup = stage.dispose;
        const { canvas } = stage;
        // GPU mencabut konteks (sering di ponsel): kembali ke <img>.
        canvas.addEventListener('webglcontextlost', () => setLive(false));

        const fluid = createFluid(stage, host.clientWidth / host.clientHeight);
        const draw = createPortrait(stage, { face: faceRef.current, helmet: helmetRef.current, buffer });

        const pen = { x: 0.5, y: 0.7, force: 0 };
        const body = { x: 0, y: 0 };
        const mouse = { x: 0, y: 0, lookX: 0, lookY: 0, inside: false, movedAt: -10 };

        const onMove = (e) => {
          if (e.pointerType === 'touch') return;
          const box = host.getBoundingClientRect();
          mouse.x = (e.clientX - box.left) / box.width;
          mouse.y = 1 - (e.clientY - box.top) / box.height;
          mouse.inside = mouse.x > 0 && mouse.x < 1 && mouse.y > 0 && mouse.y < 1.05;
          const photo = hostRef.current.getBoundingClientRect();
          mouse.lookX = clamp(((e.clientX - photo.left - photo.width * EYES.x) / window.innerWidth) * 2, 1);
          mouse.lookY = clamp(((e.clientY - photo.top - photo.width * EYES.y) / window.innerHeight) * 1.8, 1);
          mouse.movedAt = performance.now() / 1000;
        };
        window.addEventListener('pointermove', onMove, { passive: true });

        let pending = 0;
        const stop = whileVisible(host, (time, delta) => {
          // Kotak kanvas di foto, dalam lebar foto: kanvasnya sedikit lebih besar dari fotonya.
          const photo = hostRef.current.clientWidth;
          const frame = [host.offsetLeft, host.offsetTop, host.clientWidth, host.clientHeight].map((value) => value / photo);
          const resting = time - mouse.movedAt > 3;
          // Kursor diam > 3 dtk: "tangan hantu" menyapu pelan di sekitar kepala.
          const idle = !mouse.inside || resting;
          const goal = idle
            ? {
              x: (0.506 + Math.sin(time * 0.9) * 0.17 - frame[0]) / frame[2],
              y: 1 - (0.33 - Math.sin(time * 1.7) * 0.12 - frame[1]) / frame[3],
            }
            : mouse;
          const force = idle ? 0.55 + 0.45 * Math.sin(time * 0.55) : 1;

          const look = resting ? { x: Math.sin(time * 0.5) * 0.55, y: Math.sin(time * 0.37) * 0.35 } : { x: mouse.lookX, y: mouse.lookY };
          const turning = ease(resting ? 1.4 : 3.6, delta);
          body.x += (look.x - body.x) * turning;
          body.y += (look.y - body.y) * turning;

          pending = Math.min(pending + delta, STEP * 3);
          while (pending >= STEP) {
            pending -= STEP;
            const from = [pen.x, pen.y];
            const follow = idle ? 0.05 : 0.26;
            pen.x += (goal.x - pen.x) * follow;
            pen.y += (goal.y - pen.y) * follow;
            pen.force += (force - pen.force) * 0.08;
            fluid.step({ from, to: [pen.x, pen.y], force: pen.force, delta: STEP });
          }

          stage.resize(1.5);
          draw({
            ink: fluid.texture,
            frame,
            turn: [body.x * YAW, body.y * PITCH],
            light: [body.x, body.y],
            lock: state.current.lock,
            gray: state.current.gray,
            time,
            dark: document.documentElement.classList.contains('dark'),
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
  }, [portrait.face, portrait.helmet]);

  return (
    <div ref={hostRef} className={`helmet ${live ? 'is-live' : ''} ${locked ? 'is-locked' : ''}`}>
      {/* crossOrigin: tanpa itu WebGL menolak gambar dari server lain (unggahan dashboard) */}
      <img ref={faceRef} src={portrait.face} crossOrigin="anonymous" alt={alt} draggable={false} />
      <img ref={helmetRef} src={portrait.helmet} crossOrigin="anonymous" alt="" className="helmet-on" draggable={false} />
      <div ref={stageRef} className="helmet-stage" />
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
