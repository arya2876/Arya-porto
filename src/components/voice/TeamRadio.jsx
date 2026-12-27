import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { usePresence } from 'framer-motion';
import { FaPause, FaPlay, FaTimes } from 'react-icons/fa';
import { usePortfolioContext } from '../../context/PortfolioDataContext';
import { prefersReducedMotion } from '../../lib/motion';
import { hushSound, isHeld } from '../../lib/sound';
import { closeTour, jukebox, pauseVoice, playVoice, useSpoken, useTimes, useVoice, voiceTime } from '../../lib/voice';
import { getLenis } from '../../utils/smoothScroll';
import { moveCard } from './radioCard';
import { VoiceLanguage, VoiceWords } from './VoiceParts';
import './radio.css';

const LEAD = 0.95; // detik jeda sebelum tiap kalimat: halaman bergulir ke section-nya
const PACE = 0.12; // tinggi layar per detik: sesudah sampai, halaman terus bergeser pelan
/** Berhenti sedikit di dalam section (dalam tinggi layar), supaya isinya langsung terlihat. */
const ENTRY = { services: 0.5, playlist: 0.45, contact: 0.1 };
const SCROLL_KEYS = ['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End'];
const SONG_TIME = 10; // detik potongan lagu
const PATIENCE = 5; // detik menunggu Spotify, lalu lagunya dilewati
const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

/** Titik berhenti sebuah section. Di HP form kontaknya jauh di bawah judul, jadi langsung ke form. */
const entryOf = (section, top, view) => {
  const form = section === 'contact' ? document.querySelector('.contact-form').getBoundingClientRect().top : top;
  return form > top + 0.7 * view ? form - 0.13 * view : top + (ENTRY[section] ?? 0) * view;
};

/** Bergulir ke section, lalu bergeser pelan selama `seconds` tanpa melewati ujungnya. */
const ride = (section, seconds) => {
  const { top, bottom } = document.getElementById(section).getBoundingClientRect();
  const view = window.innerHeight;
  const start = window.scrollY + entryOf(section, top, view);
  const end = Math.max(start, Math.min(start + seconds * PACE * view, window.scrollY + bottom - view));
  const lenis = getLenis();
  if (!lenis) {
    window.scrollTo({ top: start, behavior: 'auto' }); // reduced motion: langsung sampai
    return;
  }
  const drift = () => seconds && lenis.scrollTo(end, { duration: seconds, easing: (t) => t });
  lenis.scrollTo(start, { duration: LEAD, onComplete: drift });
};
const brake = () => {
  const lenis = getLenis();
  if (!lenis || lenis.isStopped) return;
  lenis.stop();
  lenis.start();
};

/** Kutipan pendek seperti teks siaran: dipotong di akhir kalimat, atau di koma kalau sudah panjang. */
const toQuotes = (words) => {
  const quotes = [[]];
  words.forEach((word, i) => {
    const quote = quotes.at(-1);
    quote.push(word);
    const left = words.length - i - 1;
    const ends = quote.length > 2 && /[.?!:]$/.test(word[0]);
    const breathes = quote.length > 9 && left > 2 && word[0].endsWith(',');
    if (left && (ends || breathes)) quotes.push([]);
  });
  return quotes;
};

/**
 * Urutan tur: tiap kalimat, dan sesudah kalimat playlist satu bagian kosong untuk
 * lagunya. Bagian kosong itu 0,45 detik, supaya tidak terlewat di antara dua frame
 * pada perangkat yang lambat.
 */
const toStops = (lines = []) =>
  lines.flatMap(({ section, start, words }, i) => {
    const lead = lines[i - 1]?.section === 'playlist' ? LEAD - 0.45 : LEAD;
    const stop = { section, lap: i + 1, start, begin: Math.max(0, start - lead), quotes: toQuotes(words) };
    const next = lines[i + 1];
    if (section !== 'playlist' || !next) return [stop];
    return [stop, { ...stop, begin: next.start - LEAD, quotes: [], song: true }];
  });

const until = (check, seconds) =>
  new Promise((resolve) => {
    const limit = performance.now() + seconds * 1000;
    const timer = setInterval(() => {
      const passed = check();
      if (!passed && performance.now() < limit) return;
      clearInterval(timer);
      resolve(passed);
    }, 100);
  });

/** Lagu yang bertanda `radio`. Tanpa tanda: salah satu dari lagu ke-2 sampai ke-10. */
const pickSong = (songs) => {
  const all = songs.map((_, i) => i);
  const marked = all.filter((i) => songs[i].radio);
  const choices = marked.length ? marked : all.slice(1, 10);
  return choices[Math.floor(Math.random() * choices.length)] ?? 0;
};

/** Ketukan pura-pura untuk gelombang selama lagu: isi lagunya sendiri tidak bisa dibaca dari luar Spotify. */
const beat = (n) => (0.25 + 0.75 * (1 - (n % 10) / 10) ** 2) * (0.6 + 0.4 * Math.abs(Math.sin(n * 12.9)));

/**
 * Team Radio: tur satu menit yang dipandu suara, tampil seperti grafis radio di
 * siaran F1. Halaman bergulir sendiri ke section yang sedang dibicarakan, dan di
 * section playlist satu lagu terdengar beberapa detik. Begitu pengunjung
 * menggulir atau menekan sesuatu di luar kartu, tur dijeda; kalau mereka terus
 * menjauh, kartunya menutup sendiri.
 */
const TeamRadio = () => {
  const ref = useRef(null);
  const cardRef = useRef(null);
  const waveRef = useRef(null);
  const quoteRef = useRef(null);
  const live = useRef(null); // yang dibaca radioCard.js tiap frame
  const taken = useRef(false); // pengunjung sudah menggerakkan halamannya sendiri
  const played = useRef(false);
  const [isPresent, remove] = usePresence();
  const {
    personalInfo,
    playlist: { songs },
    radio: { voice },
  } = usePortfolioContext();
  const { src, playing: sounding, ended, failed, language } = useVoice();
  const playing = sounding && isPresent; // kartu yang sedang menutup tidak mengikuti rekaman lain
  const times = useTimes(voice);
  const [pick] = useState(() => pickSong(songs));
  const [label, setLabel] = useState(''); // selama bagian lagu: 'Up next', lalu 'Now playing' begitu terdengar
  // Menyusul setelah HP selesai diputar. Sebelum itu browser menggeser halamannya sendiri: bukan scroll pengunjung.
  const [width, setWidth] = useState(window.innerWidth);
  const song = label !== '';
  const busy = playing || song;

  const stops = useMemo(() => toStops(times[language]?.lines), [times, language]);
  const spoken = useSpoken(useMemo(() => stops.map(({ begin }) => begin), [stops]), playing);
  const at = Math.max(0, spoken);
  const stop = stops[at];
  const quote = useSpoken(useMemo(() => (stop?.quotes ?? []).map(([[, start]]) => start - 0.15), [stop]), playing);
  // Setelah ganti bahasa saat dijeda, jumlah kutipannya bisa berbeda.
  const words = stop?.quotes[Math.min(quote, stop.quotes.length - 1)];
  const lap = spoken < 0 || !stop ? 0 : stop.lap;

  // Pengguna keyboard langsung berada di kartu, lalu kembali ke tombol yang membukanya.
  // Yang sudah berada di tempat lain, mis. mengisi form, tidak dipindahkan.
  useLayoutEffect(() => {
    const opener = document.activeElement;
    const box = ref.current;
    box.focus({ preventScroll: true });
    return () => {
      const { activeElement } = document;
      if (box.contains(activeElement) && activeElement.matches(':focus-visible')) opener.focus({ preventScroll: true });
    };
  }, []);

  useLayoutEffect(() => {
    const levels = times[language]?.levels ?? '';
    // charAt, bukan levels[n]: sesudah detik terakhir, undefined terbaca parseInt sebagai angka raksasa.
    const heard = song
      ? { on: () => isHeld('spotify'), time: () => performance.now() / 1000, level: beat }
      : { on: () => playing, time: voiceTime, level: (n) => parseInt(levels.charAt(n), 36) / 35 || 0 };
    live.current = { ...heard, song, closing: !isPresent };
  }, [times, language, song, playing, isPresent]);
  useLayoutEffect(() => moveCard(cardRef.current, waveRef.current, live), []);

  // Terlipat dulu, baru dilepas dari halaman.
  useEffect(() => {
    if (isPresent) return undefined;
    const timer = setTimeout(remove, prefersReducedMotion() ? 0 : 560);
    return () => clearTimeout(timer);
  }, [isPresent, remove]);

  // Tinggi kartu mengikuti kutipannya; CSS yang menganimasikan.
  useEffect(() => {
    const quoteBox = quoteRef.current;
    const observer = new ResizeObserver(() => {
      quoteBox.parentElement.style.height = `${quoteBox.offsetHeight}px`;
    });
    observer.observe(quoteBox);
    return () => observer.disconnect();
  }, []);

  /** Jeda, dan halamannya ikut berhenti. Lagu yang baru dipilih pengunjung sendiri dibiarkan berputar. */
  const halt = (target) => {
    pauseVoice();
    if (!song) return;
    setLabel('');
    if (!target?.closest?.('#playlist button')) jukebox.current?.stop();
  };
  /** Section yang sama dalam bahasa `next`, yang mungkin direkam dari naskah lain; +0,05 supaya tidak terhitung kalimat sebelumnya. */
  const speak = (next) => {
    const same = toStops(times[next]?.lines).find((it) => it.section === stop?.section && it.song === stop?.song);
    playVoice(voice[next], same ? same.begin + 0.05 : 0);
  };
  const translate = (next) => {
    if (song) halt();
    if (busy) speak(next);
  };
  // Bahasanya bisa berganti selama dijeda, juga lewat panel proyek, dan rekamannya bisa gagal dimuat.
  const resume = () => (src === voice[language] && !failed ? playVoice(src) : speak(language));
  const close = () => {
    halt();
    closeTour();
  };

  // HP diputar: letak semua section berubah. Ditunggu sampai ScrollTrigger menghitung ulang.
  useEffect(() => {
    let timer = 0;
    let last = window.innerWidth;
    const settle = () => {
      if (window.innerWidth === last) return; // hanya tingginya, mis. bilah alamat yang terlipat
      last = window.innerWidth;
      setWidth(last);
      if (live.current.song) jukebox.current?.show(pick, LEAD);
    };
    const onResize = () => {
      clearTimeout(timer);
      timer = setTimeout(settle, 400);
    };
    window.addEventListener('resize', onResize);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('resize', onResize);
    };
  }, [pick]);

  // Halaman baru bergerak setelah suaranya benar-benar terdengar.
  useEffect(() => {
    if (!playing || spoken < 0 || !stop || stop.song) return undefined;
    taken.current = false;
    // Kalimat terakhir diam di tempat: pengunjung sudah sampai di form kontak.
    const next = stops[at + 1];
    const left = next ? Math.max(1, next.begin - Math.max(stop.start, voiceTime())) : 0;
    if (next?.song && jukebox.current) jukebox.current.show(pick, left + LEAD);
    else ride(stop.section, left);
    return () => {
      if (!taken.current) brake();
    };
  }, [playing, spoken, at, stop, stops, pick, width]);

  // Lagunya dimuat tiga bagian lebih awal, supaya langsung terdengar pada waktunya.
  useEffect(() => {
    if (at === 0) played.current = false;
    if (playing && !played.current && stops[at + 3]?.song) jukebox.current?.cue(pick);
  }, [playing, at, stops, pick]);

  useEffect(() => {
    if (!playing || !stop?.song || played.current) return;
    played.current = true;
    taken.current = false;
    pauseVoice();
    hushSound(1); // sisa bunyi ketikan section-nya tidak muncul di sela suara dan lagu
    jukebox.current?.show(pick, LEAD); // belum tentu di sana: baru dilanjutkan, atau kembali dari tab lain
    setLabel('Up next');
  }, [playing, stop, pick]);

  // Putar potongannya, lalu suaranya lanjut. Tanpa jawaban Spotify, lagunya dilewati.
  useEffect(() => {
    if (!song) return undefined;
    let current = true;
    let failed = false;
    (async () => {
      const player = await jukebox.current?.cue(pick);
      if (current) player?.play();
      failed = !player;
    })();
    (async () => {
      await until(() => !current || failed || isHeld('spotify'), PATIENCE);
      let stopped = false;
      if (current && isHeld('spotify')) {
        setLabel('Now playing');
        stopped = await until(() => !current || !isHeld('spotify'), SONG_TIME);
      }
      if (!current) return;
      setLabel('');
      if (stopped) return; // dijeda di player Spotify-nya sendiri
      jukebox.current?.stop();
      playVoice(voice[language]);
    })();
    return () => {
      current = false;
    };
  }, [song, language, pick, voice]);

  // Pengunjung menggerakkan halamannya sendiri: tur dijeda, dan gerakan itu sendiri tidak direm.
  // Dipasang ulang tiap render: halt() harus tahu apakah lagunya sedang diputar.
  useEffect(() => {
    if (!busy) return undefined;
    const yieldTo = (target) => {
      if (!taken.current) brake();
      taken.current = true;
      halt(target);
    };
    const onKey = ({ key, shiftKey, target }) => {
      const scrolls = SCROLL_KEYS.includes(key) || (key === ' ' && !target.closest('a, button'));
      // Tab di luar kartu, atau Shift+Tab yang keluar dari awal kartu.
      const leaves =
        key === 'Tab' &&
        (!ref.current.contains(target) || (shiftKey && target.matches('.radio-mover, .radio-tabs > button:first-child')));
      if (scrolls || leaves) yieldTo();
    };
    const onClick = ({ target }) => {
      if (target.closest('a, button') && !ref.current.contains(target)) yieldTo(target);
    };
    // Menyeret scrollbar dan klik tengah (autoscroll) tidak mengirim wheel maupun click.
    const onPress = ({ button, target }) => {
      if (button === 1 || target === document.documentElement) yieldTo();
    };
    // Jari yang bergeser sedikit saat menekan tombol kartu bukan scroll.
    const onTouch = ({ target }) => target.closest('.radio-tabs') || yieldTo();
    const listeners = { wheel: () => yieldTo(), touchmove: onTouch, pointerdown: onPress, keydown: onKey, click: onClick };
    // capture: remnya harus mendahului lompatan yang dimulai oleh link yang diklik.
    const options = { capture: true, passive: true };
    Object.entries(listeners).forEach(([type, run]) => window.addEventListener(type, run, options));
    // Gerakan di atas player Spotify tidak terkirim ke halaman ini, tetapi halamannya ikut bergulir.
    const onScroll = ({ isScrolling, velocity }) => isScrolling === 'native' && velocity && window.innerWidth === width && yieldTo();
    const unwatch = song ? getLenis()?.on('scroll', onScroll) : undefined;
    return () => {
      Object.entries(listeners).forEach(([type, run]) => window.removeEventListener(type, run, options));
      unwatch?.();
    };
  });

  useEffect(() => {
    if (busy || !isPresent) return undefined;
    if (ended) {
      const timer = setTimeout(closeTour, 1500);
      return () => clearTimeout(timer);
    }
    const from = window.scrollY;
    const onScroll = () => window.innerWidth === width && Math.abs(window.scrollY - from) > window.innerHeight && closeTour();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [busy, ended, isPresent, width]);

  const title = [personalInfo.name.split(' ').at(-1), 'Radio'];
  return (
    <div className={`radio ${isPresent ? '' : 'is-leaving'}`}>
      <section
        ref={ref}
        className="radio-mover"
        data-section={stop?.section}
        aria-label="Team radio"
        tabIndex={-1}
      >
        <div className="radio-tabs" data-lenis-prevent-touch="">
          <button type="button" aria-label={busy ? 'Pause' : 'Resume'} data-sound="" onClick={() => (busy ? halt() : resume())}>
            {busy ? <FaPause /> : <FaPlay />}
          </button>
          <VoiceLanguage onPick={translate} />
          <button type="button" aria-label="Close team radio" data-sound="radio" onClick={close}>
            <FaTimes />
          </button>
          <p className="label">{label || 'AI voice'}</p>
        </div>

        <div ref={cardRef} className="radio-card">
          <p className="radio-title" aria-hidden="true">
            {title.map((word) => (
              <span key={word}>
                {[...word].map((letter, i) => (
                  <i key={i} style={{ '--i': i }}>
                    {letter}
                  </i>
                ))}
              </span>
            ))}
          </p>
          <div className="radio-band" aria-hidden="true">
            <canvas ref={waveRef} />
            <span className="radio-lap" style={{ '--n': lap }}>
              <span>0</span>
              <span>
                {DIGITS.map((digit) => (
                  <i key={digit}>{digit}</i>
                ))}
              </span>
            </span>
            <img src="/logo-aw.svg" alt="" />
          </div>
          <div className="radio-laps" aria-hidden="true">
            {times[language]?.lines.map(({ section }, i) => (
              <i key={section} className={i < lap ? 'is-done' : ''} />
            ))}
          </div>
          <div className="radio-quote">
            <div ref={quoteRef}>
              {failed && <p>The recording can&apos;t be loaded right now.</p>}
              {song && (
                <p>
                  <b>{songs[pick].title}</b> {songs[pick].artist}
                </p>
              )}
              {!failed && !song && words && <VoiceWords key={words[0][1]} words={words} active={playing} />}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

export default TeamRadio;
