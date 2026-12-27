import { useEffect, useState, useSyncExternalStore } from 'react';
import { holdSound } from './sound';

/**
 * Rekaman suara: cerita proyek dan tur Team Radio. Pemutarnya hanya satu, jadi
 * dua rekaman tidak pernah berbunyi bersamaan, dan berkasnya baru diunduh saat
 * tombolnya diklik.
 *
 * Satu rekaman = alamat tanpa akhiran: <alamat>.mp3 suaranya, <alamat>.json tiap
 * kata dan detiknya. `voice` = { en, id }, alamat rekaman untuk tiap bahasa.
 */
const STORE = 'voice-language';
const audio = new Audio();

let state = {
  src: '',
  playing: false,
  ended: false,
  failed: false,
  language: localStorage.getItem(STORE) ?? (navigator.language.startsWith('id') ? 'id' : 'en'),
};
const listeners = new Set();
const change = (next) => {
  state = { ...state, ...next };
  listeners.forEach((notify) => notify());
};
const subscribe = (notify) => {
  listeners.add(notify);
  return () => listeners.delete(notify);
};
export const useVoice = () => useSyncExternalStore(subscribe, () => state);

export const pauseVoice = () => audio.pause();
export const voiceTime = () => audio.currentTime;

const follow = () => {
  if (!state.src) audio.pause(); // tombol media di keyboard melanjutkan tur yang sudah ditutup
  const playing = !audio.paused;
  change({ playing, ended: audio.ended });
  holdSound('voice', playing, pauseVoice);
};
['play', 'pause', 'ended'].forEach((type) => audio.addEventListener(type, follow));
audio.addEventListener('error', () => {
  audio.pause();
  change({ failed: true });
});

/** Putar `src` mulai detik `from`; tanpa `from`, lanjutkan dari posisi terakhir. Panggil dari dalam klik. */
export const playVoice = (src, from) => {
  if (src !== state.src || state.failed) {
    audio.src = `${src}.mp3${from ? `#t=${from}` : ''}`;
    change({ src, failed: false });
  } else if (from !== undefined) {
    audio.currentTime = from;
  }
  audio.play().catch(() => {}); // gagal atau disela: tombolnya kembali ke "putar"
  follow();
};

export const setLanguage = (language) => {
  localStorage.setItem(STORE, language);
  change({ language });
};

/** Tur Team Radio berlangsung selama rekamannya terpasang di pemutar. */
const isTour = (src) => /\/radio-(en|id)\b/.test(src);
let tours = 0;
/** Nomor turnya, supaya tiap tur memakai kartu baru; false kalau tidak ada tur. */
export const useTour = () => isTour(useVoice().src) && tours;
export const startTour = (voice) => {
  if (!isTour(state.src)) tours += 1;
  playVoice(voice[state.language], 0);
};
export const closeTour = () => {
  audio.pause();
  change({ src: '' });
};

/** Player lagu untuk tur, diisi section Playlist: { cue(lagu) -> player, show(lagu, detik), stop() }. */
export const jukebox = { current: null };

/** Kata dan detik rekaman tiap bahasa, { en, id }; yang belum terunduh tidak ada di dalamnya. */
export const useTimes = (voice) => {
  const [times, setTimes] = useState({});
  useEffect(() => {
    let current = true;
    Object.entries(voice).forEach(async ([language, src]) => {
      try {
        const res = await fetch(`${src}.json`);
        const data = res.ok && (await res.json());
        if (current && data) setTimes((known) => ({ ...known, [language]: data }));
      } catch {
        // rekamannya tetap bisa diputar tanpa teks
      }
    });
    return () => {
      current = false;
    };
  }, [voice]);
  return times;
};

/** Nomor bagian yang sedang diucapkan (-1 = belum mulai). `starts` = detik mulai tiap bagian. */
export const useSpoken = (starts, active) => {
  const [at, setAt] = useState(-1);
  useEffect(() => {
    if (!active) return undefined;
    let raf = 0;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      if (audio.readyState) setAt(starts.findLastIndex((start) => start < audio.currentTime));
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [starts, active]);
  return at;
};
