import { ensureBucket, isTaken, storage } from './_lib/content.js';
import { HZ, finish, parse, problem } from './_lib/recording.js';
import { getSupabase, handleCors, requireAuth, jsonResponse, jsonError } from './_lib/supabase.js';

/**
 * /api/generate: rekaman suara, bunyi, dan gambar dari ElevenLabs untuk dashboard admin.
 * Kredit hanya terpakai saat adminnya menekan tombol; situsnya memutar hasil yang tersimpan.
 *
 * GET                    sisa kredit, rekaman, gambar/video yang sudah jadi (art) dan belum diambil (jobs)
 * POST ?action=record    { name, language, take, script }  bayar: 1 kredit per karakter
 * POST ?action=finish    { name, language, take }          gratis: suara mentah -> MP3
 * POST ?action=sound     { prompt, seconds }               bayar: sekitar 10 kredit per detik
 * POST ?action=art       { kind, name, prompt, image }     bayar: gambar atau video
 * POST ?action=collect   { job }                           gratis: ambil hasilnya kalau sudah jadi
 *
 * Rekaman di Storage: voice/<name>-<language>-<take>, dengan akhiran .new.json (sedang
 * direkam), .raw.json (sudah dibayar, belum diolah), lalu .mp3 dan .json (selesai).
 */
export const config = { maxDuration: 300 };

const VOICES = { en: 'BWGwF36RwZsLxWHtzZ3e', id: '1k39YpzqXZn52BgyLyGO' }; // Kieron, Bian
const MAX_CHARACTERS = 3000;
const FOREVER = '31536000'; // nama berkasnya tidak pernah dipakai ulang

const COMIC =
    'Draw a new picture in exactly the same art style as the reference image: cel-shaded comic illustration with bold, clean ink outlines, flat shading and crisp highlights, like a premium graphic novel. Use the same limited palette: deep navy #0a0f1a for the dark areas, bright blue #60a5fa, violet #c084fc, and one single warm amber light source. Do not copy the scene, the people or the objects of the reference; only its style, line weight and colours.';
const FRAME =
    'The background fills the whole wide frame from edge to edge without any inner square or straight cut-off line: it is deep navy with thin flowing blue contour lines like a topographic map. Imagine a square in the exact middle of the wide frame, as tall as the picture itself. Every object of the scene fits completely inside that square with a clear margin; outside it there is only background. Towards the left and right edges the contour lines simply fade softly into the dark. Absolutely no text, no letters, no numbers, no logos, no brand symbols, no watermark, no border.';
const ART = {
    image: ({ prompt, image }) => ({
        model_id: 'gpt-image-2.6-sunburst',
        aspect_ratio: '16:9',
        quality: 'high',
        resolution: '2K',
        background: 'opaque',
        images: [image],
        prompt: `${COMIC}\n\nScene: ${prompt}\n\n${FRAME}`,
    }),
    // Bingkai pertama dan terakhirnya sama, supaya videonya berulang tanpa sambungan.
    video: ({ prompt, image }) => ({
        model_id: 'veo-3.1-generate-001',
        aspect_ratio: '16:9',
        duration_secs: 4,
        resolution: '720p',
        generate_audio: false,
        enhance_prompt: true,
        start_frame: image,
        end_frame: image,
        prompt: `Hand-drawn comic illustration brought to life with minimal motion, locked-off static camera. ${prompt} Everything else stays completely still. The line work, colours and drawing style never change. Seamless loop.`,
        negative_prompt:
            'camera movement, zoom, pan, cut, new objects, text, letters, face turning, head turning, photorealism, style change, morphing, flicker of the whole picture',
    }),
};

const fail = (message, status = 400) => Object.assign(new Error(message), { status });

const eleven = async (path, body) => {
    const key = (process.env.ELEVENLABS_API_KEY ?? '').trim();
    if (!key) throw fail('ELEVENLABS_API_KEY is not set in Vercel yet', 503);
    if (!/^[\x21-\x7e]+$/.test(key)) throw fail('ELEVENLABS_API_KEY contains characters that do not belong there', 503);
    const res = await fetch(`https://api.elevenlabs.io${path}`, {
        method: body ? 'POST' : 'GET',
        headers: { 'xi-api-key': key, 'content-type': 'application/json' },
        body: body && JSON.stringify(body),
    });
    if (res.ok) return res;
    const { detail } = await res.json().catch(() => ({}));
    throw fail(`ElevenLabs answered ${res.status}: ${detail?.message ?? detail?.[0]?.msg ?? detail ?? 'no explanation'}`, 502);
};

const put = async (files, path, data, contentType, options) => {
    const { error } = await files.upload(path, data, { contentType, cacheControl: FOREVER, ...options });
    if (error) throw Object.assign(new Error(error.message), { taken: isTaken(error) });
    return files.getPublicUrl(path).data.publicUrl;
};
/** Untuk hasil yang sudah dibayar: gangguan sesaat di Storage tidak boleh menghilangkannya. */
const keep = async (...args) => {
    for (let attempt = 1; ; attempt += 1) {
        try {
            return await put(...args);
        } catch (err) {
            if (attempt === 4) throw err;
            await new Promise((resolve) => { setTimeout(resolve, attempt * 1000); });
        }
    }
};
const list = async (files, folder) => {
    const { data, error } = await files.list(folder, { limit: 1000 });
    if (error && !/not found/i.test(error.message)) throw new Error(error.message);
    return data ?? [];
};

const baseOf = ({ name, language, take }) => {
    if (!/^(radio|story-\w+)$/.test(name) || !VOICES[language] || !(take > 0)) throw fail('Unknown recording');
    return `voice/${name}-${language}-${Number(take)}`;
};

const record = async (files, { script, ...which }) => {
    const base = baseOf(which);
    const isRadio = which.name === 'radio';
    const parts = isRadio ? script : [{ section: 'text', text: script }];
    if (!Array.isArray(parts) || !parts.length) throw fail('There is no text to record');
    for (const { section, text } of parts) {
        const wrong = problem(text);
        if (wrong) throw fail(`The ${section} (${which.language}) ${wrong}`);
    }
    const { speech } = parse(parts.map(({ text }) => text).join(' '));
    if (speech.length > MAX_CHARACTERS) throw fail(`The text has ${speech.length} characters, the limit is ${MAX_CHARACTERS}`);

    // Nama ini hanya bisa dibuat sekali, jadi klik dobel atau dua tab tidak membayar dua kali.
    try {
        await put(files, `${base}.new.json`, '{}', 'application/json');
    } catch (err) {
        throw err.taken ? fail('This take is already being recorded. Reload the page.', 409) : err;
    }
    let answer;
    try {
        const res = await eleven(`/v1/text-to-speech/${VOICES[which.language]}/with-timestamps?output_format=pcm_${HZ}`, {
            text: speech,
            model_id: 'eleven_v4',
            language_code: which.language,
            seed: Number(which.take),
            voice_settings: { stability: 0.5, similarity_boost: 0.75 },
        });
        answer = await res.json();
    } catch (err) {
        await files.remove([`${base}.new.json`]);
        throw err;
    }
    await keep(files, `${base}.raw.json`, JSON.stringify({ script, audio: answer.audio_base64, alignment: answer.alignment }), 'application/json', { upsert: true });
    return { recorded: true };
};

/** Boleh diulang: suara mentahnya baru dihapus setelah MP3-nya tersimpan. */
const finishTake = async (files, which) => {
    const base = baseOf(which);
    const { data } = await files.download(`${base}.raw.json`);
    if (!data) throw fail('This take is not recorded yet', 404);
    const { mp3, times } = await finish(JSON.parse(await data.text()));
    await put(files, `${base}.json`, JSON.stringify(times), 'application/json', { upsert: true });
    const url = await put(files, `${base}.mp3`, mp3, 'audio/mpeg', { upsert: true });
    await files.remove([`${base}.raw.json`, `${base}.new.json`]);
    return { url: url.replace(/\.mp3$/, '') };
};

const overview = async (files) => {
    const [account, voice, jobs, ...made] = await Promise.all([
        eleven('/v1/user/subscription').then(
            async (res) => {
                const { character_count: used, character_limit: limit } = await res.json();
                return { used, limit };
            },
            (err) => ({ error: err.message })
        ),
        list(files, 'voice'),
        list(files, 'job'),
        list(files, 'image'),
        list(files, 'video'),
    ]);
    const takes = {};
    for (const { name, created_at: madeAt } of voice) {
        const [, recording, take, kind] = name.match(/^(.+)-(\d+)\.(new\.json|raw\.json|json|mp3)$/) ?? [];
        if (!recording) continue;
        const known = ((takes[recording] ??= {})[take] ??= { take: Number(take), state: 'recording' });
        if (kind === 'raw.json' && known.state !== 'ready') known.state = 'raw';
        if (kind === 'mp3') {
            Object.assign(known, { state: 'ready', madeAt, url: files.getPublicUrl(`voice/${recording}-${take}`).data.publicUrl });
        }
    }
    return {
        account,
        takes: Object.fromEntries(Object.entries(takes).map(([name, all]) => [name, Object.values(all).sort((a, b) => b.take - a.take)])),
        jobs: jobs.map(({ name }) => name.replace(/\.json$/, '')),
        art: ['image', 'video'].flatMap((kind, i) =>
            made[i].filter(({ name }) => name.startsWith(`${kind}_`)).map(({ name }) => ({ job: name.replace(/\.\w+$/, ''), url: files.getPublicUrl(`${kind}/${name}`).data.publicUrl }))
        ),
    };
};

/** Nama pekerjaannya, <image|video>_<name>_<id di ElevenLabs>, disimpan supaya tetap terambil setelah halamannya ditutup. */
const startArt = async (files, { kind, name, prompt, image }) => {
    if (!ART[kind] || !/^[a-zA-Z0-9-]+$/.test(name)) throw fail('Unknown picture');
    if (!prompt?.trim()) throw fail('Describe the picture first');
    if (!image) throw fail('The example picture is missing');
    const res = await eleven(`/v1/flows/${kind}`, ART[kind]({ prompt: prompt.trim(), image: { type: 'inline_base64', content_base64: image, mime_type: 'image/webp' } }));
    const { id } = await res.json();
    const job = `${kind}_${name}_${id}`;
    await keep(files, `job/${job}.json`, '{}', 'application/json', { upsert: true });
    return { job };
};
const collectArt = async (files, { job = '' }) => {
    const [, kind, id] = job.match(/^(image|video)_[a-zA-Z0-9-]+_([\w-]+)$/) ?? [];
    if (!id) throw fail('Unknown picture');
    const { status, content_url: from, content_mime_type: type, error_message: reason } = await (await eleven(`/v1/flows/${kind}/${id}`)).json();
    if (status !== 'completed' && status !== 'failed') return { status: 'busy' };
    let url;
    if (status === 'completed') {
        const res = await fetch(from);
        if (!res.ok) throw fail(`The finished ${kind} could not be downloaded (${res.status}). Try again.`, 502);
        url = await put(files, `${kind}/${job}.${type.split('/')[1].replace('jpeg', 'jpg')}`, Buffer.from(await res.arrayBuffer()), type, { upsert: true });
    }
    await files.remove([`job/${job}.json`]);
    return { status, url, reason };
};

const makeSound = async (files, { prompt, seconds }) => {
    if (!prompt?.trim()) throw fail('Describe the sound first');
    const res = await eleven('/v1/sound-generation', { text: prompt.trim(), duration_seconds: Math.min(5, Math.max(0.5, Number(seconds) || 1)), prompt_influence: 0.5 });
    return { url: await keep(files, `sound/${Date.now()}.mp3`, Buffer.from(await res.arrayBuffer()), 'audio/mpeg') };
};

const ACTIONS = { record, finish: finishTake, sound: makeSound, art: startArt, collect: collectArt };

export default async function handler(req, res) {
    if (handleCors(req, res)) return;
    if (!requireAuth(req, res)) return;
    const supabase = getSupabase();
    const files = storage(supabase);

    try {
        if (req.method === 'GET') return jsonResponse(res, await overview(files));
        const action = ACTIONS[req.query.action];
        if (req.method !== 'POST' || !action) return jsonError(res, 'Method not allowed', 405);
        await ensureBucket(supabase);
        return jsonResponse(res, await action(files, req.body || {}));
    } catch (err) {
        return jsonError(res, err.message, err.status ?? 500);
    }
}
