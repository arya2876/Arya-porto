import { radioScript, storyScripts } from '../../src/data/scripts.js';
import { site } from '../../src/data/site.js';

/**
 * Isi situs yang diatur dari dashboard admin, di bucket Storage `site`. Tiap simpan
 * menulis content/<versi>.json yang baru: versi terbesar yang berlaku, dan versi lama
 * bisa dikembalikan. Yang disimpan hanya yang pernah diganti; sisanya dari src/data.
 */
const BUCKET = 'site';
const KEEP = 30; // versi yang disimpan
const isObject = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);

/** Objek digabung per kolom; daftar dan nilai lain diganti seluruhnya. */
const merge = (base, saved) => {
    if (saved === undefined) return base;
    if (!isObject(base) || !isObject(saved)) return saved;
    return Object.fromEntries(Object.keys({ ...base, ...saved }).map((key) => [key, merge(base[key], saved[key])]));
};

const scripts = Object.fromEntries(Object.entries(storyScripts).map(([id, script]) => [id, { script }]));
export const defaults = {
    ...site,
    radio: { ...site.radio, script: radioScript },
    projectMedia: merge(site.projectMedia, scripts),
};
export const withDefaults = (content) => merge(defaults, content);

/** Folder di Storage. Bucket-nya dibuat saat pertama kali diperlukan. */
export const storage = (supabase) => supabase.storage.from(BUCKET);
export const ensureBucket = async (supabase) => {
    const { error } = await supabase.storage.getBucket(BUCKET);
    if (!error) return;
    const { error: failed } = await supabase.storage.createBucket(BUCKET, { public: true });
    if (failed && !/already exists/i.test(failed.message)) throw new Error(failed.message);
};
export const isTaken = (error) => error?.statusCode === '409' || /already exists/i.test(error?.message ?? '');

const nameOf = (version) => `content/${String(version).padStart(8, '0')}.json`;
export const listVersions = async (supabase) => {
    const { data, error } = await storage(supabase).list('content', { limit: 100, sortBy: { column: 'name', order: 'desc' } });
    if (error) {
        if (/not found/i.test(error.message)) return []; // bucket-nya belum ada
        throw new Error(error.message);
    }
    return data.map(({ name, created_at: savedAt }) => ({ version: parseInt(name, 10), savedAt }));
};
export const readVersion = async (supabase, version) => {
    if (!version) return {};
    const { data, error } = await storage(supabase).download(nameOf(version));
    if (error) throw new Error(error.message);
    return JSON.parse(await data.text());
};
export const readContent = async (supabase) => {
    const [{ version } = { version: 0 }] = await listVersions(supabase);
    return { version, content: await readVersion(supabase, version) };
};

/**
 * Simpan hasil `change(content)` sebagai versi baru. Nama berkasnya tidak bisa ditimpa,
 * jadi dua simpanan yang bersamaan tidak saling menghapus: yang kalah mengulang.
 */
export const saveContent = async (supabase, change) => {
    await ensureBucket(supabase);
    for (let attempt = 0; attempt < 5; attempt += 1) {
        const latest = await readContent(supabase);
        const content = await change(latest);
        const version = latest.version + 1;
        const { error } = await storage(supabase).upload(nameOf(version), JSON.stringify(content), { contentType: 'application/json' });
        if (!error) {
            const old = (await listVersions(supabase)).slice(KEEP).map((it) => nameOf(it.version));
            if (old.length) await storage(supabase).remove(old);
            return { version, content };
        }
        if (!isTaken(error)) throw new Error(error.message);
    }
    throw new Error('Too many saves at the same time. Please try again.');
};
