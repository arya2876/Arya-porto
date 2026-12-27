import { api, button, card, el, form, muted, sortable, toast, unsaved, upload } from './ui.js';

/**
 * Halaman yang isinya dari /api/site: teks, foto, playlist, logo, dan pengaturan.
 * Bentuk tiap bagiannya di src/data/site.js.
 */
export let site;
let bases; // versi yang terakhir dilihat tiap bagian, supaya simpanan tab lain tidak tertimpa
export const loadSite = async () => {
    site = await api('site');
    bases = {};
};
export const saveSite = async (key, value) => {
    const { version } = await api('site', 'PUT', { key, value, base: bases[key] ?? site.version });
    bases[key] = version;
    if (value !== null) site[key] = value;
};

/** Kartu satu bagian: tombol Save menyala setelah ada yang diubah. `reset` = tombol kembali ke bawaan. */
export const siteCard = (title, key, { node, read }, { note, actions = [], reset = true } = {}) => {
    const settle = () => {
        unsaved.delete(shown);
        shown.classList.remove('is-unsaved');
    };
    const save = button('Save', async () => {
        await saveSite(key, read());
        settle();
        toast('Tersimpan. Sudah tampil di situs.');
    }, 'primary');
    const original = reset && button('↺ Original', async () => {
        if (!window.confirm('Kembalikan bagian ini ke isi bawaan situs?')) return;
        await saveSite(key, null);
        settle();
        window.dispatchEvent(new Event('hashchange'));
    });
    const shown = card(title, { note, actions: [actions, original, save] }, node);
    shown.addEventListener('input', () => {
        unsaved.add(shown);
        shown.classList.add('is-unsaved');
    });
    shown.settle = settle; // isinya sudah disimpan lewat jalan lain, mis. saat merekam
    return shown;
};

/* ---- Teks ---------------------------------------------------------------- */

const TEXTS = {
    home: [
        ['heroRow1', 'Tulisan berjalan, baris 1'],
        ['heroRow2', 'Tulisan berjalan, baris 2'],
        ['heroCard', 'Kartu di potret', 'area'],
        ['statement', 'Kalimat besar setelah Hero', 'area'],
    ],
    about: [
        ['statValue', 'Angka (IPK)', 'text', { half: true }],
        ['statLabel', 'Keterangan angkanya', 'text', { half: true }],
        ['skillsTitle', 'Judul Skills', 'area'],
        ['skillsIntro', 'Pengantar Skills', 'area'],
    ],
    experience: [
        ['workTitle', 'Judul pengalaman', 'area', { half: true }],
        ['studyTitle', 'Judul pendidikan', 'area', { half: true }],
        ['workText', 'Pengantar pengalaman', 'text', { half: true }],
        ['studyText', 'Pengantar pendidikan', 'text', { half: true }],
    ],
    portfolio: [['projectsTitle', 'Judul', 'area'], ['projectsIntro', 'Pengantar', 'area']],
    services: [['servicesTitle', 'Judul', 'area'], ['servicesQuestion', 'Pertanyaan di atas tombol kontak']],
    achievements: [['certificatesTitle', 'Judul', 'area'], ['certificatesIntro', 'Pengantar', 'area']],
    playlist: [['playlistTitle', 'Judul', 'area'], ['playlistIntro', 'Pengantar', 'area']],
    contact: [
        ['contactTitle', 'Judul', 'area'],
        ['contactIntro', 'Pengantar', 'area'],
        ['footerLine', 'Kalimat besar di Footer', 'area'],
    ],
};
export const textsCard = (page) => {
    const { node, read } = form(TEXTS[page].map(([key, label, type, options]) => [key, label, type, { rows: 2, ...options }]), site.texts);
    return siteCard('Texts', 'texts', { node, read: () => ({ ...site.texts, ...read() }) }, {
        reset: false,
        note: 'Di judul dan kalimat besar, *kata* di antara bintang tampil dengan huruf serif berwarna. Enter = baris baru.',
    });
};

/* ---- Foto ---------------------------------------------------------------- */

const PORTRAIT = { box: { width: 1284, height: 2046, crop: true }, clear: false, half: true };
export const portraitCard = () =>
    siteCard(
        'Portraits',
        'portrait',
        form([['face', 'Tanpa helm', 'upload', PORTRAIT], ['helmet', 'Dengan helm', 'upload', PORTRAIT]], site.portrait),
        { note: 'Dua gambar tanpa latar (PNG atau WebP transparan), tegak 1284 × 2046, dengan posisi kepala yang sama persis: efek buka helm menumpuk keduanya. Dipakai di Hero, About, Experience, dan Footer.' }
    );

const SHOTS = [['student', 'Foto 1'], ['semarang', 'Foto 2'], ['developer', 'Foto 3'], ['face', 'Potret tanpa helm'], ['helmet', 'Potret berhelm'], ['suit', 'Foto terakhir']];
export const galleryCard = () => {
    const shots = SHOTS.map(([name, label]) => {
        const shot = site.gallery[name];
        const [x, y] = shot.focus.split(' ').map(parseFloat);
        const own = !(name in site.portrait) && upload(shot.src, { clear: false });
        const fields = form(
            [
                ['caption', 'Caption'],
                ['x', 'Titik fokus kiri-kanan', 'range', { min: 0, max: 100, step: 1 }],
                ['y', 'Titik fokus atas-bawah', 'range', { min: 0, max: 100, step: 1 }],
                ['zoom', 'Zoom', 'range', { min: 1, max: 3, step: 0.02 }],
            ],
            { caption: shot.caption, x, y, zoom: shot.zoom }
        );
        const image = el('img', { alt: '' });
        const read = () => {
            const { caption, x: left, y: top, zoom } = fields.read();
            return { ...(own && { src: own.read() }), caption, focus: `${left}% ${top}%`, zoom };
        };
        const draw = () => {
            const { src = site.portrait[name], focus, zoom } = read();
            if (image.src !== new URL(src, window.location).href) image.src = src;
            Object.assign(image.style, { objectPosition: focus, transformOrigin: focus, scale: zoom });
        };
        draw();
        const node = el('div', { className: 'shot' }, el('div', {}, el('div', { className: 'shot-frame' }, image), own && own.node), el('div', {}, el('h3', { textContent: label }), fields.node));
        node.addEventListener('input', draw);
        return { name, node, read };
    });
    return siteCard('Gallery', 'gallery', {
        node: el('div', { className: 'shots' }, shots.map(({ node }) => node)),
        read: () => Object.fromEntries(shots.map(({ name, read }) => [name, read()])),
    }, { note: 'Foto yang bergeser di section About. Kotaknya memperlihatkan bagian yang tampil. Dua potret mengikuti gambar di 01 HOME.' });
};

const SIDE = { box: { width: 1024, height: 1432, crop: true }, half: true };
export const lanyardCard = () =>
    siteCard('Lanyard card', 'card', form([['front', 'Depan', 'upload', SIDE], ['back', 'Belakang', 'upload', SIDE]], site.card), {
        note: 'Gambar kartu yang menggantung di section Contact, tegak 1024 × 1432. Kosong = gambar bawaan kartunya.',
    });

/* ---- Logo teknologi ------------------------------------------------------ */

const slugOf = (name) => name.toLowerCase().replaceAll('+', 'plus').replaceAll('.', 'dot').replaceAll('&', 'and').replace(/[^a-z0-9]/g, '');
/** Bentuk dan warna logo dari simpleicons.org. */
const findLogo = async (name) => {
    const res = await fetch(`https://cdn.simpleicons.org/${slugOf(name)}`);
    if (!res.ok) throw new Error(`Logo "${name}" tidak ada di simpleicons.org. Cek nama persisnya di sana.`);
    const svg = new DOMParser().parseFromString(await res.text(), 'image/svg+xml').documentElement;
    const color = svg.getAttribute('fill') ?? '';
    const dark = /^#(0|1|2)\w(0|1|2)\w(0|1|2)\w$/i.test(color); // logo hitam: ikuti warna teks
    return { path: svg.querySelector('path').getAttribute('d'), ...(color && !dark && { color }) };
};
const logo = ({ path, color }) => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', color || 'currentColor');
    const shape = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    if (path) shape.setAttribute('d', path);
    svg.append(shape);
    return svg;
};
export const toolsCard = () => {
    const rows = site.tools.map((row) => row.map((tool) => ({ ...tool })));
    const lists = rows.map((row) =>
        sortable(row, (tool) => {
            const link = el('input', { className: 'form-control', value: tool.link || '', placeholder: 'https://', ariaLabel: `Link ${tool.name}` });
            link.oninput = () => { tool.link = link.value.trim(); };
            return el('div', { className: 'row-main' }, tool.path ? logo(tool) : el('span', { className: 'dot', style: `background: ${tool.color || 'currentColor'}` }), el('strong', { textContent: tool.name }), link);
        })
    );
    const add = form([['name', 'Nama teknologi', 'text', { half: true, note: 'Seperti di simpleicons.org, misalnya Docker.' }], ['row', 'Baris', 'select', { half: true, options: [['0', 'Baris 1'], ['1', 'Baris 2']] }]]);
    const append = async () => {
        const { name, row } = add.read();
        if (!name) throw new Error('Namanya belum diisi.');
        rows[row].push({ name, ...(await findLogo(name)), link: '' });
        lists[row].change();
        add.inputs.name.node.value = '';
    };
    add.node.addEventListener('input', (e) => e.stopPropagation()); // mengetik nama belum mengubah daftarnya
    const node = el('div', {}, lists.flatMap(({ node: list }, i) => [el('h3', { textContent: `Baris ${i + 1}` }), list]), el('div', { className: 'adder' }, add.node, button('+ Add logo', append, 'primary')));
    return siteCard('Technology logos', 'tools', { node, read: () => rows }, { note: 'Logo yang berjalan di About dan Footer. Logo baru diambil dari simpleicons.org.' });
};

/* ---- Playlist ------------------------------------------------------------ */

const artwork = async (track) => {
    const res = await fetch(`https://open.spotify.com/oembed?url=${encodeURIComponent(track)}`);
    return (await res.json()).thumbnail_url;
};
const cover = (song) => {
    const image = el('img', { className: 'song-cover', alt: '' });
    artwork(song.track).then((src) => { image.src = src; }, () => {});
    return image;
};
const songLabel = ({ title, artist }) => el('span', {}, el('strong', { textContent: title }), el('small', { textContent: artist }));

export const playlistCard = () => {
    const songs = site.playlist.songs.map((song) => ({ ...song }));
    const covers = new Map(); // sampul tidak dimuat ulang tiap kali urutannya berubah
    const list = sortable(songs, (song) => {
        if (!covers.has(song)) covers.set(song, cover(song));
        return el('div', { className: 'row-main' }, covers.get(song), songLabel(song));
    }, { empty: 'Belum ada lagu. Selama kosong, section Playlist hanya menampilkan judulnya.' });
    const link = form([['link', 'Link playlist Spotify']], site.playlist);
    const add = el('input', { className: 'form-control', placeholder: 'https://open.spotify.com/track/…', ariaLabel: 'Link lagu Spotify' });
    add.addEventListener('input', (e) => e.stopPropagation());
    const append = async () => {
        const links = add.value.match(/\S+/g) ?? [];
        if (!links.length) throw new Error('Tempel dulu link lagunya.');
        const found = await Promise.all(links.map((it) => api(`site?action=song&link=${encodeURIComponent(it)}`)));
        const fresh = found.filter(({ track }) => !songs.some((song) => song.track === track));
        if (!fresh.length) throw new Error('Lagu ini sudah ada di daftarnya.');
        songs.push(...fresh);
        list.change();
        add.value = '';
    };
    const node = el('div', {}, link.node, el('div', { className: 'adder' }, add, button('+ Add song', append, 'primary')), list.node);
    return siteCard('Songs', 'playlist', { node, read: () => ({ ...site.playlist, ...link.read(), songs }) }, {
        note: 'Di Spotify: klik kanan lagunya > Share > Copy song link. Beberapa link sekaligus boleh, dipisah spasi. Judul, artis, dan sampulnya terisi sendiri.',
    });
};

/** Lagu yang boleh diputar di tur Team Radio. */
export const radioSongsCard = () => {
    const picks = site.playlist.songs.map((song) => ({ song, box: el('input', { type: 'checkbox', checked: !!song.radio }) }));
    const node = el('div', { className: 'picks' }, picks.map(({ song, box }) => el('label', {}, box, songLabel(song))));
    const read = () => ({ ...site.playlist, songs: picks.map(({ song, box }) => ({ ...song, radio: box.checked || undefined })) });
    return siteCard('Music in the radio', 'playlist', { node, read }, {
        reset: false,
        note: 'Saat turnya sampai di Playlist, satu lagu yang dicentang diputar sekitar 10 detik, dipilih acak. Tidak ada yang dicentang = acak dari lagu ke-2 sampai ke-10. Tambah lagu di 07 PLAYLIST.',
    });
};

/* ---- Pengaturan ---------------------------------------------------------- */

const OG = { width: 1200, height: 630, crop: true, type: 'image/jpeg' };
export const previewCard = () => {
    const { node, read } = form([['preview', 'Gambar', 'upload', { box: OG, clear: false, fallback: '/images/og.jpg' }]], site);
    return siteCard('Link preview', 'preview', { node, read: () => read().preview }, {
        note: 'Gambar yang muncul saat link situsnya dibagikan, dipotong ke 1200 × 630. WhatsApp, LinkedIn, dan Facebook menyimpan gambar lama untuk link yang sudah pernah dibagikan, jadi pergantiannya bisa terlambat.',
    });
};

export const passwordCard = () => {
    const { node, read, inputs } = form([
        ['current', 'Kata sandi sekarang', 'password'],
        ['next', 'Kata sandi baru', 'password', { half: true, note: 'Paling sedikit 10 huruf.' }],
        ['again', 'Ulangi yang baru', 'password', { half: true }],
    ]);
    const change = async () => {
        const { current, next, again } = read();
        if (next !== again) throw new Error('Dua kata sandi barunya tidak sama.');
        await api('auth?action=password', 'POST', { current, next });
        Object.values(inputs).forEach((input) => { input.node.value = ''; });
        toast('Kata sandi diganti.');
    };
    return card('Password', { actions: [button('Change password', change, 'primary')] }, node);
};

export const versionsCard = async () => {
    const versions = await api('site?action=versions');
    const restore = async (version) => {
        if (!window.confirm('Kembalikan teks, foto, playlist, dan suara ke versi ini? Versi yang sekarang tetap tersimpan di daftar.')) return;
        await api('site?action=restore', 'POST', { version });
        toast('Versinya dikembalikan. Sudah tampil di situs.');
        window.dispatchEvent(new Event('hashchange'));
    };
    const row = ({ version, savedAt }, i) =>
        el(
            'div',
            { className: 'row' },
            el('div', { className: 'row-main' }, el('strong', { textContent: `Versi ${version}` }), el('small', { textContent: savedAt ? new Date(savedAt).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }) : '' })),
            i ? button('Restore', () => restore(version)) : el('span', { className: 'tag tag-success', textContent: 'Dipakai' })
        );
    return card('Earlier versions', { note: 'Tiap kali kamu menekan Save di kartu selain tabel, versi lamanya disimpan (30 terakhir).' }, versions.length ? el('div', { className: 'rows' }, versions.map(row)) : muted('Belum ada yang diubah.'));
};
