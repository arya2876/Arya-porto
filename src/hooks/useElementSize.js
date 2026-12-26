import { useLayoutEffect, useState } from 'react';

/** Ukuran elemen (px, dibulatkan) yang ikut berubah saat elemen di-resize. */
export const useElementSize = (ref) => {
  const [size, setSize] = useState({ width: 0, height: 0 });

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const read = () => {
      const width = Math.round(el.offsetWidth);
      const height = Math.round(el.offsetHeight);
      setSize((prev) => (prev.width === width && prev.height === height ? prev : { width, height }));
    };
    read();
    const observer = new ResizeObserver(read);
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref]);

  return size;
};

export default useElementSize;
