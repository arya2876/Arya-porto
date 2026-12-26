import { useEffect, useState } from 'react';
import { useLoading } from '../context/LoadingContext';

/**
 * true sejak elemen pertama kali terlihat DAN loader sudah selesai (supaya
 * animasi tidak habis diputar di balik layar loading). IntersectionObserver
 * dipakai karena juga benar untuk elemen di galeri yang bergeser horizontal.
 */
export const useInViewOnce = (ref, rootMargin = '0px -6% -12% 0px') => {
  const { isLoaded } = useLoading();
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    if (!isLoaded || seen || !ref.current) return undefined;
    const observer = new IntersectionObserver(
      ([entry]) => entry.isIntersecting && setSeen(true),
      { rootMargin }
    );
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [ref, rootMargin, isLoaded, seen]);

  return seen;
};

export default useInViewOnce;
