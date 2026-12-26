import { useLayoutEffect } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { CustomEase } from 'gsap/CustomEase';

gsap.registerPlugin(ScrollTrigger, CustomEase);

// Satu kurva untuk semua gerakan; nilainya sama dengan --ease di styles/race.css.
CustomEase.create('race', '0.65,0.05,0,1');
export const EASE = 'race';

export { gsap, ScrollTrigger };

export const prefersReducedMotion = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Jalankan `setup` di dalam gsap.matchMedia: selector dibatasi ke `scope`, semua
 * tween/ScrollTrigger dibersihkan saat unmount, dan setup TIDAK dipanggil kalau
 * user memilih reduced motion (CSS sudah menyediakan tata letak statisnya).
 */
export const useMotion = (scope, setup, deps = []) => {
  useLayoutEffect(() => {
    const mm = gsap.matchMedia(scope);
    mm.add(
      {
        motion: '(prefers-reduced-motion: no-preference)',
        desktop: '(min-width: 992px)',
      },
      (ctx) => (ctx.conditions.motion ? setup(ctx.conditions) : undefined)
    );
    return () => mm.revert();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
};

/**
 * Timeline yang menggambar tiap <path> di dalam `svg` satu per satu, seperti
 * ditulis tangan. Bisa diputar langsung atau dimasukkan ke timeline scrub.
 */
export const drawStrokes = (svg, { duration = 1.6, ease = 'none', ...vars } = {}) => {
  const paths = [...svg.querySelectorAll('path')];
  const lengths = paths.map((path) => path.getTotalLength());
  const total = lengths.reduce((sum, length) => sum + length, 0);
  const timeline = gsap.timeline(vars);

  paths.forEach((path, i) => {
    const length = lengths[i];
    // +30: ujung goresan membulat (round cap) tidak bocor sebagai titik di awal.
    gsap.set(path, { strokeDasharray: `${length} ${length + 60}`, strokeDashoffset: length + 30 });
    timeline.to(path, { strokeDashoffset: 0, duration: (duration * length) / total, ease });
  });
  return timeline;
};

/** `down` = layar pembuka sedang menutup seluruh halaman (diatur VideoLoader). */
export const curtain = { down: false };
const WARM_UP = 20; // frame untuk menyiapkan shader dan tekstur di balik layar pembuka

/** Panggil `frame(time, delta)` tiap frame hanya selama `el` terlihat & tab aktif. */
export const whileVisible = (el, frame) => {
  let raf = 0;
  let last = 0;
  let drawn = 0;
  let visible = false;

  const tick = (now) => {
    raf = requestAnimationFrame(tick);
    if (curtain.down && drawn >= WARM_UP) return;
    drawn += 1;
    const delta = last ? Math.min(0.1, (now - last) / 1000) : 1 / 60;
    last = now;
    frame(now / 1000, delta);
  };
  const sync = () => {
    cancelAnimationFrame(raf);
    last = 0;
    if (visible && !document.hidden) raf = requestAnimationFrame(tick);
  };

  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  });
  observer.observe(el);
  document.addEventListener('visibilitychange', sync);

  return () => {
    cancelAnimationFrame(raf);
    observer.disconnect();
    document.removeEventListener('visibilitychange', sync);
  };
};
