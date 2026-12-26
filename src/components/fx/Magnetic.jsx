import { useRef } from 'react';
import { gsap, useMotion } from '../../lib/motion';

/** Isinya sedikit tertarik ke arah kursor, lalu kembali saat kursor pergi (desktop). */
const Magnetic = ({ children, pull = 0.3, className = '' }) => {
  const ref = useRef(null);

  useMotion(ref, ({ desktop }) => {
    if (!desktop) return undefined;
    const area = ref.current;
    const moveX = gsap.quickTo(area.firstElementChild, 'x', { duration: 0.5, ease: 'power3' });
    const moveY = gsap.quickTo(area.firstElementChild, 'y', { duration: 0.5, ease: 'power3' });
    const onMove = (e) => {
      if (e.pointerType !== 'mouse') return;
      const { left, top, width, height } = area.getBoundingClientRect();
      moveX((e.clientX - left - width / 2) * pull);
      moveY((e.clientY - top - height / 2) * pull);
    };
    const onLeave = () => {
      moveX(0);
      moveY(0);
    };
    area.addEventListener('pointermove', onMove);
    area.addEventListener('pointerleave', onLeave);
    return () => {
      area.removeEventListener('pointermove', onMove);
      area.removeEventListener('pointerleave', onLeave);
    };
  }, [pull]);

  return (
    <div ref={ref} className={`magnetic ${className}`}>
      <div>{children}</div>
    </div>
  );
};

export default Magnetic;
