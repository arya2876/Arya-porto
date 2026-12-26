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

let covered = false;
/** true selama section berlatar solid menutup seluruh layar: latar halaman tidak perlu digambar. */
export const pageCovered = () => covered;

/**
 * Section berlatar solid (Portfolio, Playlist, panel footer) tidak mengikuti
 * tone global, jadi navbar perlu diberi tahu kapan ia sedang berada di atasnya.
 * `inset(lebar)` = tinggi bagian atas elemen yang belum menutup navbar (takik
 * panel footer).
 */
export const useNavOnDark = (ref, inset) => {
  useEffect(() => {
    const root = document.documentElement;
    const from = () => `top+=${inset?.(ref.current.offsetWidth) ?? 0}`;
    const nav = ScrollTrigger.create({
      trigger: ref.current,
      start: () => `${from()} 44px`,
      end: 'bottom 44px',
      onToggle: (self) => {
        if (self.isActive) root.dataset.nav = 'dark';
        else delete root.dataset.nav;
      },
    });
    const screen = ScrollTrigger.create({
      trigger: ref.current,
      start: () => `${from()} top`,
      end: 'bottom bottom',
      onToggle: (self) => {
        covered = self.isActive;
      },
    });
    return () => {
      nav.kill();
      screen.kill();
      covered = false;
      delete root.dataset.nav;
    };
  }, [ref, inset]);
};
