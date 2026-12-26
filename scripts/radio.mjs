/**
 * Merekam tur Team Radio dari src/data/radio.js dengan suara AI ElevenLabs, lalu
 * memberinya efek radio. Jalankan setelah mengubah kalimatnya:
 *
 *   node scripts/radio.mjs                dua bahasa
 *   node scripts/radio.mjs id             satu bahasa
 *   node scripts/radio.mjs id --take 3    satu bahasa, percobaan lain
 *
 * Butuh ELEVENLABS_API_KEY di .env.local dan ffmpeg (di Windows: winget install
 * Gyan.FFmpeg). Biaya 1 kredit per karakter, sekitar 900 untuk tiap bahasa dan
 * tiap percobaan. Hasilnya menimpa radio-<bahasa>.mp3 dan radio.json di
 * public/audio; `git restore public/audio` mengembalikan yang terakhir di-commit.
 * Nomor percobaan (take) yang terpasang tercatat di radio.json.
 */
import { spawnSync } from 'node:child_process';
import { open, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { radio } from '../src/data/radio.js';
import { FFMPEG, parse, record } from './narrate.mjs';

const AUDIO = new URL('../public/audio/', import.meta.url);
const TIMES = new URL('radio.json', AUDIO);
const HZ = 44100;
const GAP = 1.05; // detik jeda antar kalimat: halaman bergulir di sini (LEAD di TeamRadio.jsx)
const LEVELS = 20; // contoh keras suara per detik, untuk gelombang di kartunya (RATE di radioCard.js)

const ffmpeg = (args, input) => {
  const { status, stdout, stderr, error } = spawnSync(FFMPEG, ['-v', 'error', ...args], { input, maxBuffer: 1e8 });
  if (status) throw new Error(`ffmpeg gagal: ${stderr}`);
  if (error) throw new Error(`ffmpeg tidak ditemukan (${FFMPEG}). Jalankan "winget install Gyan.FFmpeg", lalu buka terminal baru.`);
  return stdout;
};

// Suara di sini berupa deretan angka -1..1, 44.100 per detik.
const fromPcm = (buffer) => Float64Array.from({ length: buffer.length >> 1 }, (_, i) => buffer.readInt16LE(i * 2) / 32768);
const toPcm = (sound) => Buffer.from(Int16Array.from(sound, (v) => Math.max(-1, Math.min(1, v)) * 32767).buffer);
const peak = (sound) => sound.reduce((top, v) => Math.max(top, Math.abs(v)), 0);
const power = (sound) => sound.reduce((sum, v) => sum + v * v, 0) / sound.length;
const gain = (sound, by) => sound.map((v) => v * by);
const silence = (seconds) => new Float64Array(Math.round(seconds * HZ));
const join = (parts) => {
  const all = new Float64Array(parts.reduce((sum, { length }) => sum + length, 0));
  parts.reduce((at, part) => {
    all.set(part, at);
    return at + part.length;
  }, 0);
  return all;
};

/** Filter biquad, dijalankan maju lalu mundur supaya waktunya tidak bergeser. */
const filter = (sound, type, hz, q) => {
  const angle = (2 * Math.PI * hz) / HZ;
  const cos = Math.cos(angle);
  const alpha = Math.sin(angle) / (2 * q);
  const [b0, b1, b2] = {
    low: [(1 - cos) / 2, 1 - cos, (1 - cos) / 2],
    high: [(1 + cos) / 2, -1 - cos, (1 + cos) / 2],
    band: [alpha, 0, -alpha],
  }[type];
  const once = (input) => {
    let [x1, x2, y1, y2] = [0, 0, 0, 0];
    return input.map((x) => {
      const y = (b0 * x + b1 * x1 + b2 * x2 + 2 * cos * y1 - (1 - alpha) * y2) / (1 + alpha);
      [x2, x1, y2, y1] = [x1, x, y1, y];
      return y;
    });
  };
  return once(once(sound).reverse()).reverse();
};
const steep = (sound, type, hz) => filter(filter(sound, type, hz, 0.54), type, hz, 1.31); // Butterworth orde 4

/** Kompresor 4:1 di atas -30 dB: bagian pelan dan keras jadi hampir sama, seperti di radio. */
const compress = (sound) => {
  const STEP = 32; // contoh per langkah
  const [attack, release] = [0.004, 0.09].map((seconds) => Math.exp(-STEP / HZ / seconds));
  const gains = [];
  let size = 0;
  for (let i = 0; i < sound.length; i += STEP) {
    const now = peak(sound.subarray(i, i + STEP));
    const keep = now > size ? attack : release;
    size = keep * size + (1 - keep) * now;
    gains.push(Math.min(1, (10 ** (-30 / 20) / size) ** 0.75));
  }
  return sound.map((v, i) => {
    const step = Math.floor(i / STEP);
    const next = gains[step + 1] ?? gains[step];
    return v * (gains[step] + (next - gains[step]) * (i / STEP - step));
  });
};

const hiss = (seconds) => {
  const noise = filter(filter(silence(seconds).map(() => Math.random() - 0.5), 'high', 500, 0.7), 'low', 3400, 0.7);
  return gain(noise, 1 / Math.sqrt(power(noise)));
};

/** Bunyi `radio` dari kumpulan bunyi situsnya (lihat src/lib/sound.js). */
const readBeep = async () => {
  const { sync, sounds } = JSON.parse(await readFile(new URL('../src/data/sounds.json', import.meta.url), 'utf8'));
  const all = fromPcm(ffmpeg(['-i', '-', '-f', 's16le', '-ac', '1', '-ar', `${HZ}`, '-'], await readFile(new URL('ui.mp3', AUDIO))));
  const [start, length] = sounds.radio.clips[0];
  const from = all.findIndex((v) => Math.abs(v) > 0.4) + Math.round((start - sync) * HZ);
  return all.slice(from, from + Math.round(length * HZ));
};

/** Panjangkan jeda sebelum tiap kalimat, dipotong di tengah bagiannya yang senyap. */
const spread = (sound, lines) => {
  const FRAME = HZ / 100;
  const quiet = (i) => power(sound.subarray(i * FRAME, (i + 1) * FRAME)) < 0.008 ** 2;
  const parts = [];
  let from = 0;
  let shift = 0;
  const timed = lines.map(({ section, words }, k) => {
    const first = Math.round(words[0][1] * 100);
    let begin = first;
    let pause = 0;
    let run = 0;
    for (let i = k && Math.round(lines[k - 1].words.at(-1)[1] * 100); i < first + 20; i += 1) {
      run = quiet(i) ? run + 1 : 0;
      if (run > pause) [begin, pause] = [i + 1, run];
    }
    if (k) {
      if (pause < 12) console.warn(`Hampir tidak ada jeda sebelum kalimat ${section}: dengarkan hasilnya.`);
      const cut = Math.round((begin - pause / 2) * FRAME);
      const more = silence(Math.max(0, GAP - pause / 100));
      parts.push(sound.subarray(from, cut), more);
      from = cut;
      shift += more.length / HZ;
    }
    return { section, start: begin / 100 + shift, words: words.map(([word, second]) => [word, second + shift]) };
  });
  const end = sound.findLastIndex((v) => Math.abs(v) > 0.012) + 0.12 * HZ;
  return { sound: join([...parts, sound.subarray(from, end)]), lines: timed };
};

/** Suara jernih -> suara radio: bunyi pembuka, suara yang sempit dan padat, lalu desis penutup. */
const toRadio = (voice, beep) => {
  let sound = steep(steep(voice, 'high', 330), 'low', 3300);
  sound = compress(gain(sound, 1 / peak(sound)));
  const drive = 2.4 / peak(sound);
  sound = steep(sound.map((v) => Math.tanh(v * drive)), 'low', 3700);
  const bright = filter(sound, 'band', 1833, 1.83);
  sound = sound.map((v, i) => v + 0.45 * bright[i]);
  sound = join([silence(0.1), gain(sound, 1 / Math.sqrt(power(sound))), silence(0.1)]);
  const air = hiss(sound.length / HZ);
  const lead = join([gain(beep, 0.55 / Math.sqrt(power(beep))), silence(0.03)]);
  const tail = hiss(0.07).map((v, i, { length }) => 0.45 * v * Math.sin((Math.PI * i) / length) ** 2);
  return {
    sound: join([lead, sound.map((v, i) => v + 0.016 * air[i]), tail, silence(0.05)]),
    offset: lead.length / HZ + 0.1,
  };
};

/** Samakan keras suaranya (sekitar -18 LUFS), dan bulatkan puncaknya supaya tidak pecah. */
const level = (sound) => {
  const frames = Array.from({ length: Math.floor(sound.length / 4410) - 3 }, (_, i) => power(sound.subarray(i * 4410, (i + 4) * 4410)));
  const mean = (list) => list.reduce((sum, v) => sum + v, 0) / list.length;
  const floor = mean(frames) / 10; // jeda antar kalimat tidak ikut dihitung
  return gain(sound, 0.126 / Math.sqrt(mean(frames.filter((v) => v > floor)))).map((v) => {
    const over = Math.abs(v) - 0.72;
    return over > 0 ? Math.sign(v) * (0.72 + 0.16 * Math.tanh(over / 0.16)) : v;
  });
};

/** Keras suara untuk gelombang di kartunya: satu huruf per contoh, 0 (senyap) sampai z. */
const toLevels = (sound) => {
  const size = HZ / LEVELS;
  const loud = Array.from({ length: Math.ceil(sound.length / size) }, (_, i) =>
    Math.max(0, 10 * Math.log10(power(sound.subarray(i * size, (i + 1) * size)) + 1e-12) + 36)
  );
  const top = [...loud].sort((a, b) => a - b)[Math.floor(loud.length * 0.98)];
  return loud.map((v) => Math.round(35 * Math.min(1, v / top) ** 1.6).toString(36)).join('');
};

const readTimes = async () => JSON.parse(await readFile(TIMES, 'utf8'));
const mp3 = (language) => fileURLToPath(new URL(`radio-${language}.mp3`, AUDIO));

const args = process.argv.slice(2);
const at = args.indexOf('--take');
const take = at < 0 ? 1 : Number(args.splice(at, 2)[1]);
const languages = args.length ? args : ['en', 'id'];

// Semua yang bisa salah diperiksa di sini, sebelum kreditnya terpakai.
if (!(take > 0) || languages.some((language) => !['en', 'id'].includes(language))) {
  throw new Error('Tulis seperti ini: node scripts/radio.mjs id --take 2');
}
for (const language of languages) {
  for (const { section, [language]: text = '' } of radio) {
    const spoken = text.replace(/\{[^{}|]*\|([^{}|]*)\}/g, '$1').trim();
    if (!/^[^{}|]+[.?!]$/.test(spoken)) {
      throw new Error(`Periksa kalimat ${section} (${language}) di radio.js: harus terisi, kurung kurawalnya lengkap, dan diakhiri titik.`);
    }
  }
  await (await open(mp3(language), 'a')).close(); // EBUSY: rekaman lamanya masih terbuka di pemutar musik
}
const order = (lines) => lines.map(({ section }) => section).join();
if (Object.entries(await readTimes()).some(([language, { lines }]) => !languages.includes(language) && order(lines) !== order(radio))) {
  throw new Error('Urutan section berubah, jadi dua bahasa harus direkam sekaligus: node scripts/radio.mjs');
}
const beep = await readBeep(); // sekaligus memastikan ffmpeg ada

for (const language of languages) {
  const { audio, words } = await record(radio.map((line) => line[language]).join(' '), language, { take, format: 'pcm_44100' });
  let from = 0;
  const lines = radio.map((line) => {
    const count = parse(line[language]).words.length;
    from += count;
    return { section: line.section, words: words.slice(from - count, from) };
  });

  const voice = spread(fromPcm(audio), lines);
  const { sound: raw, offset } = toRadio(voice.sound, beep);
  const sound = level(raw);
  const second = (value) => Math.round((value + offset) * 100) / 100;
  const seconds = Math.round((sound.length / HZ) * 100) / 100;
  const times = {
    take,
    seconds,
    levels: toLevels(sound),
    lines: voice.lines.map((line) => ({ ...line, start: second(line.start), words: line.words.map(([word, time]) => [word, second(time)]) })),
  };
  // Langsung ke berkas, bukan lewat pipa: hanya begitu ffmpeg mencatat jeda awal MP3-nya.
  ffmpeg(['-y', '-f', 's16le', '-ar', `${HZ}`, '-ac', '1', '-i', '-', '-ar', '22050', '-b:a', '40k', mp3(language)], toPcm(sound));
  await writeFile(TIMES, `${JSON.stringify({ ...(await readTimes()), [language]: times })}\n`);
  console.log(`radio-${language}.mp3  ${seconds} detik`);
}
