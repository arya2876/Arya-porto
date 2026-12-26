import { useSyncExternalStore } from 'react';
import sprite from '../data/sounds.json';

/**
 * Bunyi antarmuka. Semua potongan ada di satu MP3; volume, jarak minimal, dan
 * posisinya di data/sounds.json. File baru diunduh saat suara dinyalakan, dan
 * browser baru mengizinkan bunyi setelah klik atau tombol pertama.
 *
 * Link dan tombol berbunyi sendiri lewat startSound(). Untuk mengganti bunyi
 * kliknya, beri atribut data-sound="nama" (kosong = senyap).
 */
const FILE = '/audio/ui.mp3';

let on = false; // dipilih pengunjung di layar pembuka, tiap kali datang
let context;
let audio;
let loading;
let delay = 0;
let quietUntil = 0;
const holds = new Map(); // sumber suara -> cara menghentikannya, lihat holdSound()
const last = {};
const listeners = new Set();

// Tiap browser memberi jeda awal MP3 yang berbeda: ukur dari denyut penanda di awal file.
const measureDelay = (decoded) =>
  decoded.getChannelData(0).findIndex((sample) => Math.abs(sample) > 0.4) / decoded.sampleRate - sprite.sync;

export const loadSound = () => {
  loading ??= fetch(FILE)
    .then((res) => res.arrayBuffer())
    .then((data) => new OfflineAudioContext(1, 1, 44100).decodeAudioData(data))
    .then((decoded) => {
      delay = measureDelay(decoded);
      audio = decoded;
    })
    .catch(() => {
      loading = undefined; // coba lagi pada klik berikutnya
    });
  return loading;
};

/** Harus dipanggil dari dalam klik/tombol; selesai saat bunyi siap dimainkan. */
const wake = async () => {
  if (!on) return;
  try {
    context ??= new AudioContext();
    await Promise.all([context.state === 'running' || context.resume(), loadSound()]);
  } catch {
    // Perangkat suaranya menolak, mis. saat menelepon: situsnya jalan terus tanpa bunyi.
  }
};

export const playSound = (name, { pitch = 0, gain = 0 } = {}) => {
  if (!on || !audio || context?.state !== 'running' || isHeld('voice') || isHeld('spotify')) return;
  const { level, gap, clips } = sprite.sounds[name];
  const now = context.currentTime;
  if (now < quietUntil || now - last[name]?.at < gap) return;

  // Variasi yang sama tidak diputar dua kali berturut-turut.
  let clip = Math.floor(Math.random() * clips.length);
  if (clip === last[name]?.clip) clip = (clip + 1) % clips.length;
  last[name] = { at: now, clip };

  const [start, length] = clips[clip];
  const volume = new GainNode(context, { gain: 10 ** ((level + gain) / 20) });
  const source = new AudioBufferSourceNode(context, { buffer: audio, playbackRate: 2 ** (pitch / 12) });
  source.connect(volume).connect(context.destination);
  source.start(now, start + delay, length);
};

/** Senyap beberapa detik, mis. selama halaman melompat ke section lain. */
export const hushSound = (seconds) => {
  if (context) quietUntil = context.currentTime + seconds;
};

/**
 * Catat sumber suara: 'voice' (rekaman), 'spotify' (lagu), atau 'request' (lagu yang
 * diminta tapi belum terdengar). Selalu hanya satu: yang baru menghentikan yang lama
 * lewat `stop`. Selama rekaman atau lagu terdengar, bunyi antarmuka diam.
 */
export const holdSound = (key, active, stop) => {
  if (!active) {
    holds.delete(key);
    return;
  }
  holds.forEach((stopOther, other) => other !== key && stopOther());
  holds.set(key, stop);
};
export const isHeld = (key) => holds.has(key);

export const setSound = (value) => {
  on = value;
  listeners.forEach((notify) => notify());
  if (value) return wake();
  holds.forEach((stop) => stop()); // lagu dan rekaman suara ikut berhenti, juga yang masih dimuat
  return context?.suspend();
};

const subscribe = (notify) => {
  listeners.add(notify);
  return () => listeners.delete(notify);
};
export const useSound = () => useSyncExternalStore(subscribe, () => on);

/** Bunyikan `name` tiap kali salah satu elemen menyentuh garis tengah layar. */
export const soundOnCross = (elements, name, { vertical = false } = {}) => {
  const observer = new IntersectionObserver(
    (entries) => entries.some((entry) => entry.isIntersecting) && playSound(name),
    { rootMargin: vertical ? '-50% 0px' : '0px -50%' }
  );
  elements.forEach((el) => observer.observe(el));
  return () => observer.disconnect();
};

/** Pasang bunyi hover, klik, ketik, dan gerigi scroll untuk seluruh halaman. */
export const startSound = () => {
  const control = (target) => target.closest?.('a, button');
  let travelled = 0;
  let lastY = window.scrollY;

  const handlers = {
    pointerdown: wake,
    pointerup: wake,
    keydown: wake,
    click: (e) => {
      const target = control(e.target);
      const name = target && (target.dataset.sound ?? 'click');
      if (name) playSound(name);
    },
    pointerover: (e) => {
      const target = e.pointerType === 'mouse' && control(e.target);
      if (target && !target.contains(e.relatedTarget)) playSound('hover');
    },
    input: (e) => e.target.matches('input, textarea') && playSound('key'),
    scroll: () => {
      const step = window.innerHeight * 0.12;
      travelled += Math.abs(window.scrollY - lastY);
      lastY = window.scrollY;
      if (travelled < step) return;
      travelled %= step;
      playSound('tick');
    },
  };
  const options = { capture: true, passive: true };
  Object.entries(handlers).forEach(([type, run]) => document.addEventListener(type, run, options));
  return () => Object.entries(handlers).forEach(([type, run]) => document.removeEventListener(type, run, options));
};
