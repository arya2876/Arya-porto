import { forwardRef, useImperativeHandle, useRef } from 'react';
import { drawStrokes, useMotion } from '../../lib/motion';
import { useInViewOnce } from '../../hooks/useInViewOnce';

/**
 * Goresan tangan dari lib/strokes.js.
 * `auto`: menggambar sendiri saat masuk layar, atau saat `play` menjadi true bila
 * prop itu diisi. Tanpa `auto`, induknya yang menggerakkan lewat
 * drawStrokes(ref) (mis. mengikuti scroll di Hero).
 */
const Strokes = forwardRef(function Strokes({ shape, auto = false, play, delay = 0, duration = 1.8, className = '' }, ref) {
  const svgRef = useRef(null);
  const seen = useInViewOnce(svgRef);
  const ready = play ?? seen;
  useImperativeHandle(ref, () => svgRef.current, []);

  useMotion(svgRef, () => {
    if (!auto) return;
    drawStrokes(svgRef.current, { duration, delay, ease: 'sine.inOut', paused: !ready });
  }, [auto, ready]);

  return (
    <svg ref={svgRef} viewBox={shape.viewBox} strokeWidth={shape.width} className={`strokes ${className}`} aria-hidden="true">
      {shape.d.map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
});

export default Strokes;
