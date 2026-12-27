import { readFile } from 'node:fs/promises';
import { Mp3Encoder } from '@breezystack/lamejs';

/**
 * Rekaman suara AI: dari naskah ke teks yang diucapkan, dan dari suara mentah ElevenLabs
 * ke MP3 beserta detik tiap katanya. Tidak ada yang berbiaya di berkas ini.
 *
 * Suara berupa deretan angka -1..1, HZ per detik.
 */
export const HZ = 24000;
const GAP = 1.05; // detik jeda antar kalimat radio: halaman bergulir di sini (LEAD di TeamRadio.jsx)
const LEVELS = 20; // contoh keras suara per detik, untuk gelombang di kartunya (RATE di radioCard.js)
const STYLE = '[calm, focused, matter-of-fact] ';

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

/** Yang salah di sebuah naskah, diperiksa sebelum kreditnya terpakai; '' kalau tidak ada. */
export const problem = (text) => {
    if (typeof text !== 'string' || !text.trim()) return 'is empty';
    const spoken = text.replace(/\{[^{}|]*\|([^{}|]*)\}/g, '$1').trim();
    if (/[{}|]/.test(spoken)) return 'has an incomplete {written|spoken} part';
    if (!/[.?!]$/.test(spoken)) return 'must end with a full stop, question mark or exclamation mark';
    return '';
};

const peak = (sound) => sound.reduce((top, v) => Math.max(top, Math.abs(v)), 0);
const power = (sound) => sound.reduce((sum, v) => sum + v * v, 0) / sound.length;
const gain = (sound, by) => sound.map((v) => v * by);
const silence = (seconds) => new Float64Array(Math.round(seconds * HZ));
const fromPcm = (buffer) => Float64Array.from({ length: buffer.length >> 1 }, (_, i) => buffer.readInt16LE(i * 2) / 32768);
const join = (parts) => {
    const all = new Float64Array(parts.reduce((sum, { length }) => sum + length, 0));
    parts.reduce((at, part) => {
        all.set(part, at);
        return at + part.length;
    }, 0);
    return all;
};

const toMp3 = (sound, kbps) => {
    const encoder = new Mp3Encoder(1, HZ, kbps);
    const samples = Int16Array.from(sound, (v) => Math.max(-1, Math.min(1, v)) * 32767);
    const parts = [];
    for (let i = 0; i < samples.length; i += 1152) parts.push(encoder.encodeBuffer(samples.subarray(i, i + 1152)));
    return Buffer.concat([...parts, encoder.flush()].map((part) => Buffer.from(part)));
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
    const STEP = 17; // contoh per langkah, sekitar 0,7 milidetik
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
    const FRAME = HZ / 10;
    const frames = Array.from({ length: Math.max(1, Math.floor(sound.length / FRAME) - 3) }, (_, i) => power(sound.subarray(i * FRAME, (i + 4) * FRAME)));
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

const round = (value) => Math.round(value * 100) / 100;

/**
 * Jawaban ElevenLabs -> { mp3, times }; `times` dipakai situsnya (lihat src/lib/voice.js).
 * `script` = teks sebuah cerita, atau [{ section, text }] untuk tur Team Radio.
 */
export const finish = async ({ script, audio, alignment }) => {
    const clear = fromPcm(Buffer.from(audio, 'base64'));
    const starts = alignment.character_start_times_seconds;
    const isRadio = Array.isArray(script);
    const parts = isRadio ? script : [{ text: script }];
    const { speech, words } = parse(parts.map(({ text }) => text).join(' '));
    // Biasanya satu waktu per huruf naskah; kalau tidak, letaknya diperkirakan dari perbandingannya.
    const timed = words.map(([word, at]) => [word, starts[Math.min(starts.length - 1, Math.round((at * starts.length) / speech.length))]]);
    if (!isRadio) {
        return {
            mp3: toMp3(level(clear), 64),
            times: { script, seconds: round(clear.length / HZ), words: timed.map(([word, second]) => [word, round(second)]) },
        };
    }

    let from = 0;
    const lines = parts.map(({ section, text }) => {
        const count = parse(text).words.length;
        from += count;
        return { section, words: timed.slice(from - count, from) };
    });
    const voice = spread(clear, lines);
    // Bunyi `radio` pertama dari public/audio/ui.mp3 (lihat src/data/sounds.json).
    const { sound: raw, offset } = toRadio(voice.sound, fromPcm(await readFile(new URL('./beep.pcm', import.meta.url))));
    const sound = level(raw);
    const late = (second) => round(second + offset);
    return {
        mp3: toMp3(sound, 40),
        times: {
            script,
            seconds: round(sound.length / HZ),
            levels: toLevels(sound),
            lines: voice.lines.map((line) => ({ ...line, start: late(line.start), words: line.words.map(([word, second]) => [word, late(second)]) })),
        },
    };
};
