import { useEffect, useMemo, useRef } from 'react';
import { motion } from 'framer-motion';
import { FaPause, FaPlay, FaTimes } from 'react-icons/fa';
import { closeTour, pauseVoice, playVoice, radioFile, useSpoken, useTimes, useVoice, voiceTime } from '../../lib/voice';
import { getLenis } from '../../utils/smoothScroll';
import ActionButton from '../fx/ActionButton';
import { VoiceLanguage, VoiceWords } from './VoiceParts';

const LEAD = 0.95; // detik jeda sebelum tiap kalimat: halaman bergulir ke section-nya
const PACE = 0.12; // tinggi layar per detik: sesudah sampai, halaman terus bergeser pelan
/** Berhenti sedikit di dalam section (dalam tinggi layar), supaya isinya langsung terlihat. */
const ENTRY = { services: 0.5, playlist: 0.45 };
const SCROLL_KEYS = ['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End'];

/** Bergulir ke section, lalu bergeser pelan selama `seconds` tanpa melewati ujungnya. */
const ride = (section, seconds) => {
  const { top, bottom } = document.getElementById(section).getBoundingClientRect();
  const view = window.innerHeight;
  const start = window.scrollY + top + (ENTRY[section] ?? 0) * view;
  const end = Math.min(start + seconds * PACE * view, window.scrollY + bottom - view);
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

/**
 * Team Radio: tur satu menit yang dipandu suara. Halaman bergulir sendiri ke
 * section yang sedang dibicarakan. Begitu pengunjung menggulir atau menekan
 * sesuatu di luar panel, tur dijeda; kalau mereka terus menjauh, panelnya
 * menutup sendiri.
 */
const TeamRadio = () => {
  const ref = useRef(null);
  const { playing, ended, failed, language } = useVoice();
  const times = useTimes('/audio/radio.json');
  const lines = times?.[language].lines;
  const starts = useMemo(() => (lines ?? []).map(({ start }) => Math.max(0, start - LEAD)), [lines]);
  const spoken = useSpoken(starts, playing);
  const at = Math.max(0, spoken);
  const line = lines?.[at];

  // Keyboard langsung berada di panel, lalu kembali ke tombol yang membukanya.
  useEffect(() => {
    const opener = document.activeElement;
    ref.current.focus({ preventScroll: true });
    return () => opener?.focus({ preventScroll: true });
  }, []);

  // Halaman baru bergerak setelah suaranya benar-benar terdengar.
  useEffect(() => {
    if (!playing || spoken < 0) return undefined;
    // Kalimat terakhir diam di tempat: pengunjung sudah sampai di form kontak.
    const next = starts[at + 1];
    ride(line.section, next ? Math.max(1, next - Math.max(line.start, voiceTime())) : 0);

    let taken = false; // pengunjung sudah menggerakkan halamannya sendiri
    const takeOver = () => {
      taken = true;
      pauseVoice();
    };
    const onKey = ({ key, target }) => {
      const scrolls = SCROLL_KEYS.includes(key) || (key === ' ' && !target.closest('a, button'));
      if (!scrolls && !(key === 'Tab' && !ref.current.contains(target))) return;
      brake();
      takeOver();
    };
    const onClick = ({ target }) => {
      if (!target.closest('a, button') || ref.current.contains(target)) return;
      brake();
      takeOver();
    };
    const listeners = { wheel: takeOver, touchmove: takeOver, keydown: onKey, click: onClick };
    Object.entries(listeners).forEach(([type, run]) => window.addEventListener(type, run, { passive: true }));
    return () => {
      Object.entries(listeners).forEach(([type, run]) => window.removeEventListener(type, run));
      if (!taken) brake();
    };
  }, [playing, line, starts, at, spoken]);

  // Kalimat yang sama dalam bahasa lain; +0,05 supaya tidak terhitung kalimat sebelumnya.
  const translate = (next) => playVoice(radioFile(next), times ? times[next].lines[at].start - LEAD + 0.05 : 0);

  useEffect(() => {
    if (playing) return undefined;
    if (ended) {
      const timer = setTimeout(closeTour, 1500);
      return () => clearTimeout(timer);
    }
    const from = window.scrollY;
    const onScroll = () => Math.abs(window.scrollY - from) > window.innerHeight && closeTour();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [playing, ended]);

  return (
    <motion.section
      ref={ref}
      className="radio ink"
      aria-label="Team radio"
      tabIndex={-1}
      initial={{ y: '130%' }}
      animate={{ y: 0 }}
      exit={{ y: '130%' }}
      transition={{ duration: 0.6, ease: [0.65, 0.05, 0, 1] }}
    >
      <div className="radio-head">
        <span className={`radio-wave ${playing ? 'is-on' : ''}`} aria-hidden="true">
          {[0, 1, 2, 3, 4].map((bar) => (
            <i key={bar} style={{ '--n': bar }} />
          ))}
        </span>
        <p className="impact radio-title">
          Team radio <span className="label voice-note">AI voice</span>
        </p>
        <VoiceLanguage onPick={translate} />
        <ActionButton
          variant="line"
          label={playing ? 'Pause' : 'Resume'}
          icon={playing ? <FaPause className="w-3 h-3" /> : <FaPlay className="w-3 h-3" />}
          data-sound=""
          onClick={() => (playing ? pauseVoice() : playVoice(radioFile(language)))}
        />
        <ActionButton variant="line" label="Close team radio" icon={<FaTimes className="w-4 h-4" />} data-sound="radio" onClick={closeTour} />
      </div>
      <div className="radio-text">
        {failed && <p>The recording can&apos;t be loaded right now.</p>}
        {!failed && line && <VoiceWords words={line.words} active={playing} />}
      </div>
      <div className="radio-laps" aria-hidden="true">
        {lines?.map(({ section }, i) => (
          <i key={section} className={i <= at ? 'is-done' : ''} />
        ))}
      </div>
    </motion.section>
  );
};

export default TeamRadio;
