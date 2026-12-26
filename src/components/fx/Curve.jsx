import { useRef } from 'react';
import { gsap, useMotion } from '../../lib/motion';

/**
 * Tepi lengkung untuk section gelap (induknya harus position: relative).
 * Lengkungnya mendatar selama tepinya bergerak naik melewati layar.
 */
const Curve = ({ edge = 'bottom' }) => {
  const ref = useRef(null);

  useMotion(ref, () => {
    gsap.fromTo(
      ref.current,
      { scaleY: 1 },
      {
        scaleY: 0,
        ease: 'none',
        scrollTrigger: {
          trigger: ref.current.parentElement,
          start: `${edge} bottom`,
          end: `${edge} ${edge === 'top' ? '35%' : 'top'}`,
          scrub: true,
        },
      }
    );
  }, [edge]);

  return <div ref={ref} className={`curve curve--${edge}`} aria-hidden="true" />;
};

export default Curve;
