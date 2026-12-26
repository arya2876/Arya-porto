/**
 * Merekam narasi proyek dari src/data/stories.js dengan suara AI ElevenLabs.
 *
 *   node scripts/narrate.mjs                      semua proyek, dua bahasa
 *   node scripts/narrate.mjs renle kartini        proyek tertentu
 *   node scripts/narrate.mjs renle-id --take 2    satu bahasa, percobaan lain
 *
 * Tur Team Radio direkam dengan scripts/radio.mjs.
 *
 * Butuh ELEVENLABS_API_KEY di .env.local; situsnya sendiri tidak pernah memakai
 * key itu. Biaya 1 kredit per karakter. Volumenya diratakan dengan ffmpeg bila
 * terpasang (atau lokasinya ada di env FFMPEG). Hasilnya di public/audio/stories:
 * <file>-<bahasa>.mp3 dan <file>.json (tiap kata dan detik mulainya).
 */
import { spawnSync } from 'node:child_process';
import { open, readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { stories } from '../src/data/stories.js';

const VOICES = { en: 'BWGwF36RwZsLxWHtzZ3e', id: '1k39YpzqXZn52BgyLyGO' }; // Kieron, Bian
const STYLE = '[calm, focused, matter-of-fact] ';
export const FFMPEG = process.env.FFMPEG ?? 'ffmpeg';
const FOLDER = new URL('../public/audio/stories/', import.meta.url);

const readKey = async () => {
  const env = await readFile(new URL('../.env.local', import.meta.url), 'utf8').catch(() => '');
  const key = env.match(/^\s*ELEVENLABS_API_KEY\s*=\s*["']?([^"'\r\n]+)/m)?.[1].trim();
  if (!key) throw new Error('ELEVENLABS_API_KEY belum ada di .env.local');
  return key;
};

/** +3,5 dB dengan puncak yang dibatasi (sekitar -18 LUFS), lalu 64 kbps. */
const level = (audio) => {
  const filter = 'alimiter=level_in=1.5:limit=0.89:level=false';
  const { status, stdout } = spawnSync(FFMPEG, ['-v', 'error', '-i', '-', '-af', filter, '-b:a', '64k', '-f', 'mp3', '-'], {
    input: audio,
    maxBuffer: 5e6,
  });
  if (status === 0) return stdout;
  console.warn('ffmpeg tidak ditemukan: volume rekaman tidak diratakan');
  return audio;
};

/** Naskah -> teks untuk diucapkan, dan kata yang tampil beserta posisi hurufnya. */
export const parse = (script) => {
  let speech = STYLE;
  const words = script.match(/(?:\{[^}]*\}|[^\s{])+/g).map((token) => {
    const at = speech.length;
    speech += `${token.replace(/\{[^|]*\|([^}]*)\}/g, '$1')} `;
    return [token.replace(/\{([^|]*)\|[^}]*\}/g, '$1'), at];
  });
  return { speech: speech.trimEnd(), words };
};

/** Rekam satu naskah; `words` menjadi [kata, detik mulai]. */
export const record = async (script, language, { take = 1, format = 'mp3_44100_128' } = {}) => {
  const { speech, words } = parse(script);
  const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${VOICES[language]}/with-timestamps?output_format=${format}`, {
    method: 'POST',
    headers: { 'xi-api-key': await readKey(), 'content-type': 'application/json' },
    body: JSON.stringify({
      text: speech,
      model_id: 'eleven_v4',
      language_code: language,
      seed: take,
      voice_settings: { stability: 0.5, similarity_boost: 0.75 },
    }),
  });
  if (!res.ok) throw new Error(`ElevenLabs menjawab ${res.status}: ${await res.text()}`);

  const { audio_base64: audio, alignment } = await res.json();
  if (alignment.characters.join('') !== speech) throw new Error('Waktu per huruf tidak cocok dengan naskahnya');
  const second = (value) => Math.round(value * 100) / 100;
  return {
    audio: Buffer.from(audio, 'base64'),
    seconds: second(alignment.character_end_times_seconds.at(-1)),
    words: words.map(([word, at]) => [word, second(alignment.character_start_times_seconds[at])]),
  };
};

const main = async (args) => {
  const at = args.indexOf('--take');
  const take = at < 0 ? 1 : Number(args.splice(at, 2)[1]);
  const wanted = (file, language) => !args.length || args.includes(file) || args.includes(`${file}-${language}`);

  await Promise.all(
    stories.map(async ({ file, ...scripts }) => {
      const timesFile = new URL(`${file}.json`, FOLDER);
      const times = JSON.parse(await readFile(timesFile, 'utf8').catch(() => '{}'));
      const languages = Object.keys(VOICES).filter((language) => wanted(file, language));
      if (!languages.length) return;
      for (const language of languages) {
        const mp3 = new URL(`${file}-${language}.mp3`, FOLDER);
        await (await open(mp3, 'a')).close(); // EBUSY sebelum kreditnya terpakai: masih terbuka di pemutar musik
        const { audio: raw, ...timing } = await record(scripts[language], language, { take });
        const audio = level(raw);
        times[language] = timing;
        await writeFile(mp3, audio);
        console.log(`${file}-${language}.mp3  ${timing.seconds} detik  ${Math.round(audio.length / 1024)} kB`);
      }
      await writeFile(timesFile, `${JSON.stringify(times)}\n`);
    })
  );
};

if (import.meta.url === pathToFileURL(process.argv[1]).href) await main(process.argv.slice(2));
