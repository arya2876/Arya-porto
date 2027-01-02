import { randomBytes } from 'node:crypto';
import { defaults, ensureBucket, listVersions, readContent, readVersion, saveContent, storage, withDefaults } from './_lib/content.js';
import { getSupabase, handleCors, requireAuth, jsonResponse, jsonError } from './_lib/supabase.js';

/**
 * /api/site: isi situs yang diatur dari dashboard admin (bentuknya di src/data/site.js).
 *
 * GET                        semua isi, yang belum pernah diganti memakai bawaannya
 * GET  ?action=preview       gambar pratinjau link (index.html > og:image)
 * Perlu login:
 * PUT  { key, value, base }  ganti satu bagian; value null = kembali ke bawaan
 * GET  ?action=versions      daftar versi yang tersimpan
 * POST ?action=restore       { version } menjadi versi terbaru
 * POST ?action=upload        { folder, name, type } -> alamat unggah langsung ke Storage
 * GET  ?action=song&link=    judul dan artis dari link lagu Spotify
 */
const FILES = {
    'image/webp': 'webp',
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/gif': 'gif',
    'video/mp4': 'mp4',
    'video/webm': 'webm',
    'audio/mpeg': 'mp3',
    'audio/wav': 'wav',
    'audio/x-wav': 'wav',
    'audio/ogg': 'ogg',
    'application/vnd.android.package-archive': 'apk',
    'application/pdf': 'pdf',
    'application/msword': 'doc',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
};
const FOLDERS = ['image', 'video', 'sound', 'file', 'app'];

const readSong = async (link) => {
    const id = link.match(/\btrack[/:](\w{22})\b/)?.[1];
    if (!id) throw Object.assign(new Error('That is not a Spotify song link'), { status: 400 });
    const res = await fetch(`https://open.spotify.com/embed/track/${id}`, { signal: AbortSignal.timeout(10000) });
    const page = await res.text();
    const data = JSON.parse(page.match(/<script id="__NEXT_DATA__"[^>]*>(.*?)<\/script>/s)?.[1] ?? '{}');
    const song = data.props?.pageProps?.state?.data?.entity;
    if (!song) throw Object.assign(new Error('Spotify does not know this song. Check the link.'), { status: 404 });
    return {
        title: song.title,
        artist: song.artists.map(({ name }) => name).join(', '),
        track: `https://open.spotify.com/track/${id}`,
        profile: `https://open.spotify.com/artist/${song.artists[0].uri.split(':').pop()}`,
    };
};

/** Lewat fungsi ini, bukan dialihkan: tidak semua aplikasi pesan mengikuti pengalihan. */
const sendPreview = async (supabase, req, res) => {
    const saved = await readContent(supabase).then(({ content }) => content.preview, () => '');
    const own = `${req.headers['x-forwarded-proto'] ?? 'http'}://${req.headers.host}/images/og.jpg`;
    for (const url of [saved, own].filter(Boolean)) {
        const image = await fetch(url).catch(() => null);
        if (image?.ok) {
            res.setHeader('Content-Type', image.headers.get('content-type'));
            res.status(200).send(Buffer.from(await image.arrayBuffer()));
            return;
        }
    }
    jsonError(res, 'No preview image', 404);
};

export default async function handler(req, res) {
    if (handleCors(req, res)) return;
    const supabase = getSupabase();
    const { action = '', link = '' } = req.query;

    try {
        if (req.method === 'GET' && action === 'preview') return await sendPreview(supabase, req, res);
        if (req.method === 'GET' && !action) {
            const { version, content } = await readContent(supabase);
            return jsonResponse(res, { ...withDefaults(content), version });
        }

        if (!requireAuth(req, res)) return;
        const body = req.body || {};

        if (req.method === 'PUT') {
            const { key, value, base } = body;
            const example = defaults[key];
            if (example === undefined) return jsonError(res, `Unknown part: ${key}`);
            if (value !== null && (typeof value !== typeof example || Array.isArray(value) !== Array.isArray(example))) {
                return jsonError(res, `Wrong content for ${key}`);
            }
            const { version } = await saveContent(supabase, async (latest) => {
                // Tab lain sudah menyimpan bagian yang sama sejak halaman ini dibuka.
                const seen = base === latest.version ? latest.content : await readVersion(supabase, base).catch(() => ({}));
                if (JSON.stringify(seen[key]) !== JSON.stringify(latest.content[key])) {
                    throw Object.assign(new Error('This was changed in another tab. Reload the page first.'), { status: 409 });
                }
                return { ...latest.content, [key]: value ?? undefined };
            });
            return jsonResponse(res, { success: true, version });
        }

        if (req.method === 'GET' && action === 'versions') return jsonResponse(res, await listVersions(supabase));
        if (req.method === 'GET' && action === 'song') return jsonResponse(res, await readSong(link));

        if (req.method === 'POST' && action === 'restore') {
            const old = await readVersion(supabase, Number(body.version));
            const { version } = await saveContent(supabase, () => old);
            return jsonResponse(res, { success: true, version });
        }

        if (req.method === 'POST' && action === 'upload') {
            const { folder, name = '', type } = body;
            if (!FOLDERS.includes(folder) || !FILES[type]) return jsonError(res, `File type not allowed: ${type}`);
            const slug = name.replace(/\.\w+$/, '').replace(/[^a-zA-Z0-9]+/g, '-').slice(0, 60) || 'file';
            const path = `${folder}/${randomBytes(4).toString('hex')}_${slug}.${FILES[type]}`;
            await ensureBucket(supabase);
            const { data, error } = await storage(supabase).createSignedUploadUrl(path);
            if (error) return jsonError(res, error.message, 500);
            return jsonResponse(res, { uploadUrl: data.signedUrl, url: storage(supabase).getPublicUrl(path).data.publicUrl });
        }

        return jsonError(res, 'Method not allowed', 405);
    } catch (err) {
        return jsonError(res, err.message, err.status ?? 500);
    }
}
