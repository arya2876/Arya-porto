import { useRef } from 'react';
import { useMotion, whileVisible } from '../../lib/motion';
import { getLenis } from '../../utils/smoothScroll';
import { useElementSize } from '../../hooks/useElementSize';

/**
 * Teks/logo berjalan tanpa putus; makin cepat halaman di-scroll makin cepat
 * jalannya, dan melambat saat kursor di atasnya.
 */
const Marquee = ({ children, speed = 55, reverse = false, className = '' }) => {
  const rootRef = useRef(null);
  const setRef = useRef(null);
  const { width: rootWidth } = useElementSize(rootRef);
  const { width: setWidth } = useElementSize(setRef);
  const copies = setWidth ? Math.max(2, Math.ceil(rootWidth / setWidth) + 1) : 2;

  useMotion(rootRef, () => {
    const root = rootRef.current;
    const track = root.firstElementChild;
    let x = 0;
    let pace = 1;
    return whileVisible(root, (time, delta) => {
      const boost = Math.min(Math.abs(getLenis()?.velocity ?? 0) * 0.12, 6);
      const target = (root.matches(':hover') ? 0.25 : 1) + boost;
      pace += (target - pace) * (1 - Math.exp(-delta * 6));
      x = (x + speed * pace * delta) % setWidth;
      track.style.transform = `translate3d(${reverse ? x - setWidth : -x}px, 0, 0)`;
    });
  }, [speed, reverse, setWidth]);

  return (
    <div ref={rootRef} className={`marquee ${className}`}>
      <div className="marquee-track">
        {Array.from({ length: copies }, (_, i) => (
          <div key={i} ref={i === 0 ? setRef : undefined} className="marquee-set" {...(i ? { 'aria-hidden': true, inert: '' } : {})}>
            {children}
          </div>
        ))}
      </div>
    </div>
  );
};

export default Marquee;
