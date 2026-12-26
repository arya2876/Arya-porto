import { useEffect } from 'react';
import { ScrollTrigger } from './motion';

/**
 * "Tone" = suasana warna halaman: 'base' atau 'deep' (lebih gelap). Elemen
 * ber-kelas .toned berganti bersama saat section baru melewati tengah layar;
 * nilai warnanya ada di styles/race.css.
 */
export const setTone = (tone) => {
  const root = document.documentElement;
  if (root.dataset.tone !== tone) root.dataset.tone = tone;
};

/** Aktifkan `tone` selama elemen `ref` berada di tengah layar. */
export const useTone = (ref, tone) => {
  useEffect(() => {
    const trigger = ScrollTrigger.create({
      trigger: ref.current,
      start: 'top 50%',
      end: 'bottom 50%',
      onToggle: (self) => self.isActive && setTone(tone),
    });
    return () => trigger.kill();
  }, [ref, tone]);
};

/**
 * Section berlatar solid (Portfolio, panel footer) tidak mengikuti tone global,
 * jadi navbar perlu diberi tahu kapan ia sedang berada di atasnya. `inset(lebar)`
 * = tinggi bagian atas elemen yang belum menutup navbar (takik panel footer).
 */
export const useNavOnDark = (ref, inset) => {
  useEffect(() => {
    const root = document.documentElement;
    const trigger = ScrollTrigger.create({
      trigger: ref.current,
      start: () => `top+=${inset?.(ref.current.offsetWidth) ?? 0} 44px`,
      end: 'bottom 44px',
      onToggle: (self) => {
        if (self.isActive) root.dataset.nav = 'dark';
        else delete root.dataset.nav;
      },
    });
    return () => {
      trigger.kill();
      delete root.dataset.nav;
    };
  }, [ref, inset]);
};
