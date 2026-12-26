import { useEffect, useRef, useState } from 'react';
import { prefersReducedMotion } from '../../lib/motion';
import { playSound } from '../../lib/sound';
import { useInViewOnce } from '../../hooks/useInViewOnce';

/**
 * Teks yang diketik huruf demi huruf dengan bunyi tombol, saat masuk layar atau
 * saat `play` menjadi true (sebelum itu kursornya berkedip). Huruf yang belum
 * muncul tetap memakan tempat, jadi baris dan tingginya tidak berubah.
 */
const Typed = ({ as: Tag = 'p', text, play, speed = 34, onDone, className = '' }) => {
  const ref = useRef(null);
  const seen = useInViewOnce(ref);
  const ready = play ?? seen;
  const [count, setCount] = useState(() => (prefersReducedMotion() ? text.length : 0));
  const done = count >= text.length;
  const caret = !done && ((ready && 'is-typing') || (play === false && 'is-waiting'));

  useEffect(() => {
    if (!ready || done) return undefined;
    const timer = setTimeout(() => {
      if (text[count] !== ' ') playSound('key');
      setCount(count + 1);
    }, speed * (0.7 + Math.random() * 0.6));
    return () => clearTimeout(timer);
  }, [ready, done, count, text, speed]);

  useEffect(() => {
    if (ready && done) onDone?.();
  }, [ready, done, onDone]);

  return (
    <Tag ref={ref} className={`typed ${caret || ''} ${className}`}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        <span className="typed-done">{text.slice(0, count)}</span>
        <span className="typed-rest">{text.slice(count)}</span>
      </span>
    </Tag>
  );
};

export default Typed;
