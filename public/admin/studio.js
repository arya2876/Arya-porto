import { saveSite, site, siteCard } from './site.js';
import { api, button, card, el, form, muted, openModal, preview, send, shrink, sortable, toast, upload } from './ui.js';

/**
 * Halaman yang memakai ElevenLabs lewat /api/generate: rekaman Team Radio dan cerita proyek,
 * bunyi, sampul, dan video. Kredit hanya terpakai saat tombol berbiaya ditekan.
 */
const LANGUAGES = { en: 'English', id: 'Indonesia' };
const PRICE = { image: 500, video: 8000 };
const wait = (seconds) => new Promise((resolve) => { setTimeout(resolve, seconds * 1000); });
const number = (value) => value.toLocaleString('id-ID');

/* ---- Rekaman ------------------------------------------------------------- */

// Sama dengan yang diucapkan di api/_lib/recording.js: gaya bicaranya ikut dihitung (32 huruf).
const costOf = (texts) => 32 + texts.join(' ').replace(/\{[^{}|]*\|([^{}|]*)\}/g, '$1').length;
const loadScript = async (url) => {
    const res = await fetch(`${url}.json`);
    return res.ok ? (await res.json()).script : undefined;
};

/**
 * Rekaman satu naskah dalam satu bahasa. `script()` = naskah yang sedang tertulis, `prepare()`
 * menyimpannya lebih dulu, `use(url)` memasang rekaman, dan `current()` = yang terpasang.
 */
const recorder = ({ name, language, script, prepare, use, current, takes = [] }) => {
    const id = `${name}-${language}`;
    const used = el('div', { className: 'take' });
    const status = el('p', { className: 'take-status' });
    const list = el('div', { className: 'rows' });
    const texts = () => [script()].flat().map((part) => part.text ?? part);
    let recorded; // naskah di rekaman yang terpasang

    const refresh = () => {
        record.textContent = `🎙 Record (± ${number(costOf(texts()))} kredit)`;
        if (!current()) status.textContent = 'Belum ada rekaman.';
        else if (JSON.stringify(recorded) === JSON.stringify(script())) status.textContent = '✅ Rekamannya sesuai dengan teksnya.';
        else status.textContent = '⚠️ Teksnya sudah berubah sejak rekaman ini. Rekam ulang supaya suaranya ikut berubah.';
    };
    const showUsed = async () => {
        used.replaceChildren(current() ? preview(`${current()}.mp3`, 'sound') : '');
        recorded = current() ? await loadScript(current()).catch(() => undefined) : undefined;
        refresh();
    };
    const install = async (url) => {
        await use(url);
        await Promise.all([showUsed(), showTakes()]);
        toast('Rekamannya terpasang. Sudah tampil di situs.');
    };
    const finish = async (take) => {
        await api('generate?action=finish', 'POST', { name, language, take });
        await showTakes();
    };
    const showTakes = async (all) => {
        const known = all ?? (await api('generate')).takes[id] ?? [];
        next = 1 + Math.max(0, ...known.map(({ take }) => take));
        const row = ({ take, state, url, madeAt }) =>
            el(
                'div',
                { className: 'row' },
                el('div', { className: 'row-main' }, el('strong', { textContent: `Rekaman ${take}` }), madeAt && el('small', { textContent: new Date(madeAt).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }) }), url && preview(`${url}.mp3`, 'sound')),
                state === 'ready' && (url === current() ? el('span', { className: 'tag tag-success', textContent: 'Dipakai' }) : button('Use this', () => install(url), 'primary')),
                state === 'raw' && button('Finish (gratis)', () => finish(take), 'primary'),
                state === 'recording' && el('small', { textContent: 'Sedang direkam di tab lain, atau terputus.' })
            );
        list.replaceChildren(...known.map(row));
    };
    let next = 1;
    const record = button('🎙 Record', async () => {
        if (!window.confirm(`Rekam ${LANGUAGES[language]} sekarang? Ini memakai sekitar ${number(costOf(texts()))} kredit ElevenLabs.`)) return;
        await prepare();
        status.textContent = '⏳ Merekam, biasanya di bawah satu menit. Jangan tutup halaman ini.';
        try {
            const take = next;
            await api('generate?action=record', 'POST', { name, language, take, script: script() });
            status.textContent = '⏳ Mengolah suaranya…';
            await finish(take);
            toast('Rekaman baru siap. Dengarkan dulu, lalu tekan Use this.');
        } catch (err) {
            await showTakes().catch(() => {}); // yang sudah dibayar muncul dengan tombol "Finish (gratis)"
            throw err;
        } finally {
            refresh();
        }
    }, 'primary');

    showTakes(takes);
    showUsed();
    return { node: el('div', { className: 'recorder' }, el('h3', { textContent: LANGUAGES[language] }), used, status, record, list), refresh };
};
const recorders = (options, { takes }) => Object.keys(LANGUAGES).map((language) => recorder({ ...options(language), language, takes: takes[`${options(language).name}-${language}`] }));

const SCRIPT_NOTE = 'Tiap teks diakhiri titik. {tulisan|ucapan} dipakai kalau yang tampil berbeda dari yang diucapkan, misalnya {RENLE|Ren-lé}. Mengubah teks saja belum mengubah suaranya: rekam ulang di bawah.';

/* ---- Team Radio ---------------------------------------------------------- */

const SECTIONS = { home: '01 Home', about: '02 About', experience: '03 Experience', portfolio: '04 Portfolio', services: '05 What I Do', achievements: '06 Achievements', playlist: '07 Playlist', contact: '08 Contact' };
export const radioCards = async () => {
    const studio = await api('generate');
    const parts = site.radio.script.map((line) => ({
        section: line.section,
        ...form([['en', 'English', 'area', { half: true, rows: 4 }], ['id', 'Indonesia', 'area', { half: true, rows: 4 }]], line),
    }));
    const read = () => parts.map(({ section, read: texts }) => ({ section, ...texts() }));
    const save = async (changes) => {
        await saveSite('radio', { ...site.radio, script: read(), ...changes });
        words.settle();
    };

    const both = recorders((language) => ({
        name: 'radio',
        script: () => read().map((line) => ({ section: line.section, text: line[language] })),
        prepare: save,
        use: (url) => save({ voice: { ...site.radio.voice, [language]: url } }),
        current: () => site.radio.voice[language],
    }), studio);
    const node = el('div', {}, parts.flatMap(({ section, node: line }) => [el('h3', { textContent: SECTIONS[section] ?? section }), line]));
    node.addEventListener('input', () => both.forEach(({ refresh }) => refresh()));
    const words = siteCard('What the radio says', 'radio', { node, read: () => ({ ...site.radio, script: read() }) }, { reset: false, note: `Satu bagian untuk tiap section, dalam dua bahasa. ${SCRIPT_NOTE}` });
    return [
        words,
        card('Recordings', { note: `Suara AI dari ElevenLabs. Merekam memakai kredit sekali; memutarnya di situs tidak.${studio.account.error ? ` ⚠️ ${studio.account.error}` : ''}` }, el('div', { className: 'halves' }, both.map(({ node: one }) => one))),
    ];
};

/* ---- Gambar dan video AI ------------------------------------------------- */

const toBase64 = (blob) =>
    new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result.split(',')[1]);
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(blob);
    });
const COVER = { width: 1600, height: 900 };
const download = async (url) => {
    const res = await fetch(url);
    if (!res.ok) throw new Error('Gambarnya tidak bisa dimuat.');
    return res.blob();
};

/** Buat sampul atau video satu proyek. `source()` = gambar contohnya, `use(url)` memasang hasilnya. */
const artist = ({ kind, project, note, placeholder, source, use, studio }) => {
    const prefix = `${kind}_${project}_`;
    const prompt = el('textarea', { className: 'form-control', rows: 3, placeholder });
    prompt.addEventListener('input', (e) => e.stopPropagation());
    const results = el('div', { className: 'results' });
    const status = muted('');
    const pick = async (url) => use(kind === 'image' ? await send(await shrink(await download(url), COVER), 'image', project) : url);
    const show = ({ url }) => results.prepend(el('figure', {}, preview(url, kind), button('Use this', () => pick(url), 'primary')));

    // Pekerjaannya tetap berjalan di ElevenLabs walau halamannya ditutup; hasilnya diambil saat dibuka lagi.
    const collect = async (job) => {
        status.textContent = kind === 'image' ? '⏳ Menggambar, biasanya satu sampai dua menit.' : '⏳ Membuat video, biasanya beberapa menit.';
        try {
            let answer;
            do {
                await wait(5);
                if (!status.isConnected) return;
                answer = await api('generate?action=collect', 'POST', { job });
            } while (answer.status === 'busy');
            if (answer.status === 'failed') throw new Error(`ElevenLabs tidak bisa membuatnya: ${answer.reason}. Kreditnya tidak terpakai.`);
            show(answer);
            status.textContent = '';
        } catch (err) {
            status.textContent = `⚠️ ${err.message}`;
        }
    };
    const start = button(`✨ Generate (± ${number(PRICE[kind])} kredit)`, async () => {
        if (!prompt.value.trim()) throw new Error('Tulis dulu gambarannya.');
        if (!source()) throw new Error('Pasang sampulnya dulu: videonya dibuat dari sampul itu.');
        if (!window.confirm(`Buat sekarang? Ini memakai sekitar ${number(PRICE[kind])} kredit ElevenLabs.`)) return;
        const image = await toBase64(await shrink(await download(source()), COVER));
        const { job } = await api('generate?action=art', 'POST', { kind, name: project, prompt: prompt.value, image });
        collect(job);
    }, 'primary');

    studio.art.filter(({ job }) => job.startsWith(prefix)).forEach(show);
    const node = el('div', {}, el('p', { className: 'note', textContent: note }), prompt, el('div', { className: 'actions' }, start), status, results);
    return { node, resume: () => studio.jobs.filter((job) => job.startsWith(prefix)).forEach(collect) };
};

/* ---- Media dan cerita proyek --------------------------------------------- */

export const projectCards = async (project) => {
    const id = String(project.id);
    const studio = await api('generate');
    const empty = { cover: '', video: '', mark: '', alt: '', films: [], app: { file: '', link: '', label: '', note: '' }, voice: { en: '', id: '' }, script: { en: '', id: '' } };
    const media = () => ({ ...empty, ...site.projectMedia[id] });

    const pictures = form(
        [
            ['cover', 'Sampul (16:9)', 'upload', { half: true, box: COVER, note: 'Kartunya menampilkan bagian tengah.' }],
            ['video', 'Video sampul', 'upload', { half: true, kind: 'video', note: 'MP4 atau WebM, paling besar 5 MB, tanpa suara. Diputar saat kartunya disorot.' }],
            ['mark', 'Label di kartu', 'text', { half: true, note: 'Kosong = "Illustration". Untuk sampul dari layar aplikasinya: "App screens".' }],
            ['alt', 'Keterangan gambar', 'text', { half: true, note: 'Untuk pembaca layar, dalam bahasa Inggris.' }],
        ],
        media()
    );
    const story = form([['en', 'English', 'area', { half: true, rows: 8 }], ['id', 'Indonesia', 'area', { half: true, rows: 8 }]], media().script);
    const change = (key) => (url) => {
        pictures.inputs[key].write(url);
        pictures.node.dispatchEvent(new Event('input', { bubbles: true }));
        toast('Terpasang di formulir. Tekan Save untuk menampilkannya di situs.');
    };
    const makers = [
        artist({
            kind: 'image',
            project: id,
            studio,
            note: 'Sampul bergaya komik yang sama dengan proyek lain. Tulis pemandangannya dalam bahasa Inggris, tanpa tulisan atau merek.',
            placeholder: 'Two smartphones face each other at night. A hand reaches out of the left one and passes a vintage camera to a hand from the right one.',
            source: () => '/images/projects/kartini.webp', // contoh gayanya
            use: change('cover'),
        }),
        artist({
            kind: 'video',
            project: id,
            studio,
            note: 'Sampul yang terpasang di atas digerakkan selama 4 detik dan berulang. Tulis apa yang bergerak, dalam bahasa Inggris.',
            placeholder: 'The small flame inside the lamp flickers gently and glowing pixels rise slowly from it.',
            source: () => pictures.read().cover,
            use: change('video'),
        }),
    ];

    const saveStory = async (voice) => {
        await saveSite('projectMedia', { ...site.projectMedia, [id]: { ...media(), script: story.read(), ...voice } });
        words.settle();
    };
    const both = recorders((language) => ({
        name: `story-${id}`,
        script: () => story.read()[language],
        prepare: saveStory,
        use: (url) => saveStory({ voice: { ...media().voice, [language]: url } }),
        current: () => media().voice[language],
    }), studio);
    story.node.addEventListener('input', () => both.forEach(({ refresh }) => refresh()));

    const words = siteCard('Voice story', 'projectMedia', { node: story.node, read: () => ({ ...site.projectMedia, [id]: { ...media(), script: story.read() } }) }, {
        reset: false,
        note: `Cerita proyek yang bisa didengarkan di panel detailnya. ${SCRIPT_NOTE}`,
    });
    const cards = [
        siteCard('Cover', 'projectMedia', { node: pictures.node, read: () => ({ ...site.projectMedia, [id]: { ...media(), ...pictures.read() } }) }, { reset: false }),
        appCard(media().app, (app) => ({ ...site.projectMedia, [id]: { ...media(), app } })),
        filmsCard(media().films, (films) => ({ ...site.projectMedia, [id]: { ...media(), films } })),
        card('Make a cover with AI', {}, el('div', { className: 'halves' }, makers.map(({ node }) => node))),
        words,
        card('Recordings', { note: 'Boleh satu bahasa saja. Tanpa rekaman, tombol "Hear the story" tidak muncul.' }, el('div', { className: 'halves' }, both.map(({ node }) => node))),
        screenshotsCard(project),
    ];
    setTimeout(() => makers.forEach(({ resume }) => resume()));
    return cards;
};

/** Tombol unduh aplikasi di panel detail. `all(app)` = isi projectMedia lengkap dengan aplikasi ini. */
const appCard = (saved, all) => {
    const { node, read } = form(
        [
            ['file', 'File APK', 'upload', { half: true, kind: 'app', note: 'Paling besar 50 MB. Lebih besar dari itu: isi link di sebelahnya.' }],
            ['link', 'Atau link unduhan', 'text', { half: true, note: 'Misalnya GitHub Releases atau Google Play. Dipakai kalau File APK kosong.' }],
            ['label', 'Tulisan tombol', 'text', { half: true, note: 'Kosong = "Download for Android".' }],
            ['note', 'Keterangan di bawah tombol', 'text', { half: true, note: 'Misalnya: Version 1.0.0, 55 MB, Android 7 or newer.' }],
        ],
        saved
    );
    return siteCard('App download', 'projectMedia', { node, read: () => all(read()) }, { reset: false, note: 'Tombol unduh aplikasi di panel detail. Kosongkan File APK dan link untuk menghilangkan tombolnya.' });
};

/** Film bersuara di panel detail. `all(films)` = isi projectMedia lengkap dengan daftar film ini. */
const filmsCard = (saved, all) => {
    const films = saved.map((film) => ({ ...film }));
    const forms = new Map(); // isian tidak dibuat ulang tiap kali urutannya berubah
    const fields = [
        ['src', 'Film', 'upload', { half: true, kind: 'video', limit: 50, note: 'MP4 atau WebM, paling besar 50 MB.' }],
        ['poster', 'Gambar depan', 'upload', { half: true, note: 'Tampil sebelum filmnya diputar.' }],
        ['title', 'Judul', 'text', { half: true }],
        ['note', 'Keterangan', 'text', { half: true, note: 'Misalnya: 16:9, 45 seconds.' }],
    ];
    const list = sortable(films, (film) => {
        if (!forms.has(film)) forms.set(film, form(fields, film));
        return el('div', { className: 'row-main' }, forms.get(film).node);
    }, { empty: 'Belum ada film.' });
    const add = button('+ Add film', () => {
        films.push({});
        list.change();
    });
    const read = () => all(films.map((film) => forms.get(film).read()).filter(({ src }) => src));
    return siteCard('Films', 'projectMedia', { node: list.node, read }, { reset: false, actions: [add], note: 'Video bersuara yang diputar di panel detail, misalnya iklan atau hasil editing. Di kartunya tampil gambar utama proyek.' });
};

const screenshotsCard = (project) => {
    const images = [...(project.images || [])];
    const list = el('div', { className: 'results' });
    const save = async () => {
        await api('projects', 'PUT', { id: project.id, images });
        draw();
    };
    const draw = () =>
        list.replaceChildren(
            ...images.map((src, i) => el('figure', {}, preview(src), button('🗑️ Remove', async () => {
                images.splice(i, 1);
                await save();
            })))
        );
    const add = upload('', { clear: false });
    add.node.addEventListener('input', async (e) => {
        e.stopPropagation();
        images.push(add.read());
        add.write('');
        await save().then(() => toast('Tersimpan. Sudah tampil di situs.'), (err) => toast(err.message, 'error'));
    });
    draw();
    return card('Screenshots', { note: 'Tampil di panel detail, setelah gambar utama proyeknya. Langsung tersimpan.' }, list, add.node);
};

/* ---- Bunyi --------------------------------------------------------------- */

// Nama, kegunaan, serta detik mulai dan panjang contohnya di /audio/ui.mp3 (lihat src/data/sounds.json).
const SOUNDS = [
    ['key', 'Mengetik: sapaan pembuka dan form', 0.203, 0.065],
    ['tick', 'Detik roda saat halaman digulir', 1.7531, 0.03],
    ['hover', 'Kursor di atas link atau tombol', 2.4731, 0.05],
    ['click', 'Klik link dan tombol', 3.1731, 0.08],
    ['ratchet', 'Gerigi roda lagu di Playlist', 4.1831, 0.12],
    ['lock', 'Roda lagu berhenti di satu lagu', 5.3532, 0.42],
    ['whoosh', 'Menu, layar pembuka, dan lompatan halaman', 6.3732, 0.42],
    ['sheet', 'Panel detail terbuka', 7.5732, 0.72],
    ['visor', 'Potret helm diklik', 9.1932, 0.16],
    ['shutter', 'Foto di About lewat', 9.9832, 0.24],
    ['card', 'Kartu di What I Do', 10.6632, 0.1],
    ['switch', 'Tombol tema dan suara', 11.4332, 0.12],
    ['radio', 'Tombol di kartu Team Radio', 12.2832, 0.2],
    ['success', 'Pesan di form Contact terkirim', 12.8632, 0.95],
];
let sprite;
const playOriginal = async (start, length) => {
    const context = new AudioContext();
    sprite ??= fetch('/audio/ui.mp3').then((res) => res.arrayBuffer());
    const buffer = await context.decodeAudioData((await sprite).slice(0));
    const source = new AudioBufferSourceNode(context, { buffer });
    source.connect(context.destination);
    source.onended = () => context.close();
    source.start(0, start, length);
};
export const soundsCard = () => {
    const node = el('div', { className: 'rows' });
    const change = async (name, url) => {
        await saveSite('sounds', { ...site.sounds, [name]: url || undefined });
        toast('Tersimpan. Sudah terdengar di situs.');
        draw();
    };
    const generate = (name) => {
        const { node: fields, read } = form([['prompt', 'Uraian bunyinya', 'area', { note: 'Dalam bahasa Inggris, misalnya: short soft mechanical keyboard click, dry, close.' }], ['seconds', 'Panjang (detik)', 'select', { options: ['0.5', '1', '1.5'] }]]);
        const results = el('div', { className: 'rows' });
        let chosen = '';
        const make = button('✨ Generate (± 15 kredit)', async () => {
            const { url } = await api('generate?action=sound', 'POST', read());
            const pick = el('input', { type: 'radio', name: 'sound', checked: true, onchange: () => { chosen = url; } });
            chosen = url;
            results.append(el('label', { className: 'row' }, pick, preview(url, 'sound')));
        }, 'primary');
        openModal(`Bunyi "${name}"`, el('div', {}, fields, make, results), async () => {
            if (!chosen) throw new Error('Buat dulu bunyinya, lalu pilih salah satu.');
            await change(name, chosen);
        }, 'Use this');
    };
    const draw = () =>
        node.replaceChildren(
            ...SOUNDS.map(([name, use, start, length]) => {
                const own = site.sounds[name];
                const file = upload('', { kind: 'sound', clear: false });
                file.node.addEventListener('input', () => change(name, file.read()).catch((err) => toast(err.message, 'error')));
                return el(
                    'div',
                    { className: 'row sound' },
                    el('div', { className: 'row-main' }, el('strong', { textContent: name }), el('small', { textContent: use })),
                    own ? preview(own, 'sound') : button('▶ Play', () => playOriginal(start, length)),
                    file.node,
                    el('div', { className: 'actions' }, button('✨ AI', () => generate(name)), own && button('↺ Original', () => change(name, '')))
                );
            })
        );
    draw();
    return card('Interface sounds', { note: 'Bunyi pengganti: MP3, WAV, atau OGG, paling besar 2 MB. Yang dipakai 1,5 detik pertama yang terdengar, dan kerasnya disamakan dengan bunyi aslinya.' }, node);
};

/* ---- Kunci ElevenLabs ---------------------------------------------------- */

export const elevenCard = async () => {
    const { account } = await api('generate');
    const steps = ['Buka vercel.com > proyek situs ini > Settings > Environment Variables.', 'Tambahkan ELEVENLABS_API_KEY dengan isi API key dari elevenlabs.io, untuk Production dan Preview. Jangan memakai awalan VITE_.', 'Deploy ulang situsnya (Deployments > ⋯ > Redeploy).'];
    return card(
        'ElevenLabs',
        { note: 'Hanya dipakai saat kamu menekan tombol rekam atau generate di dashboard ini. Pengunjung situs tidak pernah memakai kreditmu.' },
        account.error
            ? [el('p', { textContent: `⚠️ ${account.error}` }), el('ol', {}, steps.map((step) => el('li', { textContent: step })))]
            : el('p', { textContent: `✅ Terhubung. Terpakai ${number(account.used)} dari ${number(account.limit)} kredit bulan ini.` })
    );
};
