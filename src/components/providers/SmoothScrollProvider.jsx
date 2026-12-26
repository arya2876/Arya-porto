import { useEffect } from 'react';
import PropTypes from 'prop-types';
import Lenis from 'lenis';
import { gsap, ScrollTrigger, prefersReducedMotion } from '../../lib/motion';
import { getLenis, setLenis } from '../../utils/smoothScroll';
import { useLoading } from '../../context/LoadingContext';

/**
 * SmoothScrollProvider - global Lenis smooth scrolling, synced with GSAP's
 * ScrollTrigger so scroll-driven animations stay in step with the lerped
 * scroll position. With prefers-reduced-motion native scrolling is kept.
 */
const SmoothScrollProvider = ({ children }) => {
  const { isLoading } = useLoading();

  useEffect(() => {
    if (prefersReducedMotion()) return undefined;

    // Touch stays native (syncTouch defaults to false) to avoid mobile jank.
    const lenis = new Lenis({ duration: 1.1 });
    setLenis(lenis);
    lenis.on('scroll', ScrollTrigger.update);

    // Drive Lenis from GSAP's ticker: one shared rAF loop for both.
    const tick = (time) => lenis.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    return () => {
      gsap.ticker.remove(tick);
      lenis.destroy();
      setLenis(null);
    };
  }, []);

  // Halaman tidak ikut bergeser di balik layar loading.
  useEffect(() => {
    if (isLoading) getLenis()?.stop();
    else getLenis()?.start();
  }, [isLoading]);

  // Tinggi halaman bisa berubah (data Supabase tiba, baris dibuka, filter):
  // hitung ulang posisi semua ScrollTrigger sesudahnya.
  useEffect(() => {
    const refresh = gsap.delayedCall(0.2, () => ScrollTrigger.refresh()).pause();
    let height = document.body.offsetHeight;
    const observer = new ResizeObserver(() => {
      if (document.body.offsetHeight === height) return;
      height = document.body.offsetHeight;
      refresh.restart(true);
    });
    observer.observe(document.body);
    return () => {
      observer.disconnect();
      refresh.kill();
    };
  }, []);

  return children;
};

SmoothScrollProvider.propTypes = {
  children: PropTypes.node,
};

export default SmoothScrollProvider;
