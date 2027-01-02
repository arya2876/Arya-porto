/** Dashboard admin: login, menu, dan halaman mana yang tampil (alamatnya di #hash). */
import { elevenCard, projectCards, radioCards, soundsCard } from './studio.js';
import { galleryCard, lanyardCard, loadSite, passwordCard, playlistCard, portraitCard, previewCard, radioSongsCard, textsCard, toolsCard, versionsCard } from './site.js';
import { bioCard, messagesCard, personalCard, socialCard, tableCard } from './tables.js';
import { api, button, card, closeModal, el, muted, toast, unsaved } from './ui.js';

const $ = (id) => document.getElementById(id);
const count = async (path) => (await api(path)).length;

const dashboard = async () => {
    const counts = await Promise.all([['Experience', 'experience'], ['Projects', 'projects'], ['Services', 'services'], ['Certificates', 'certificates'], ['Messages', 'contact']].map(async ([label, path]) => [label, await count(path)]));
    const steps = [
        ['Ubah teks atau foto', 'Buka halaman section-nya (01 sampai 08), ubah, lalu Save. Langsung tampil di situs.'],
        ['Ubah ucapan di radio', 'TEAM RADIO: ubah teksnya, Record, dengarkan, lalu Use this.'],
        ['Ganti lagu di radio', 'Tambah lagunya di 07 PLAYLIST, lalu centang di TEAM RADIO.'],
        ['Proyek baru', '04 PORTFOLIO: + Add, lalu tombol Media untuk sampul, video, dan cerita suaranya.'],
        ['File APK atau iklan proyek', '04 PORTFOLIO: tombol Media di proyeknya, lalu App download atau Films.'],
        ['Salah ubah', 'SETTINGS > Earlier versions mengembalikan isi yang lama.'],
    ];
    return [
        el('div', { className: 'stats-grid' }, counts.map(([label, value]) => el('div', { className: 'stat-card' }, el('div', { className: 'value', textContent: value }), el('div', { className: 'label', textContent: label })))),
        card('Cara cepat', {}, el('dl', { className: 'steps' }, steps.flatMap(([what, how]) => [el('dt', { textContent: what }), el('dd', { textContent: how })]))),
    ];
};

const portfolio = async (id) => {
    if (id) {
        const project = (await api('projects')).find((row) => String(row.id) === id);
        if (!project) throw new Error('Proyek ini sudah tidak ada.');
        return [el('a', { href: '#portfolio', className: 'btn btn-ghost btn-sm back', textContent: `← ${project.title}` }), ...(await projectCards(project))];
    }
    const categories = (await api('projects?type=categories')).filter(({ slug }) => slug !== 'all').map(({ slug, label }) => [slug, label]);
    const extra = (row) => el('a', { href: `#portfolio/${row.id}`, className: 'btn btn-ghost btn-sm', textContent: '🎬 Media' });
    return [await tableCard('projects', { extra, categories }), textsCard('portfolio')];
};

const PAGES = {
    dashboard: ['📊 Dashboard', dashboard],
    home: ['01. HOME', () => Promise.all([personalCard(), textsCard('home'), portraitCard(), socialCard()])],
    about: ['02. ABOUT', () => Promise.all([bioCard(), textsCard('about'), galleryCard(), toolsCard()])],
    experience: ['03. EXPERIENCE', () => Promise.all([tableCard('experience'), textsCard('experience')])],
    portfolio: ['04. PORTFOLIO', portfolio],
    services: ['05. WHAT I DO', () => Promise.all([tableCard('services'), textsCard('services')])],
    achievements: ['06. ACHIEVEMENTS', () => Promise.all([tableCard('certificates'), textsCard('achievements')])],
    playlist: ['07. PLAYLIST', () => [playlistCard(), textsCard('playlist')]],
    contact: ['08. CONTACT', () => Promise.all([messagesCard(), textsCard('contact'), lanyardCard()])],
    radio: ['🎧 TEAM RADIO', async () => [...(await radioCards()), radioSongsCard()]],
    sounds: ['🔊 SOUNDS', () => [soundsCard()]],
    settings: ['⚙️ SETTINGS', () => Promise.all([passwordCard(), previewCard(), elevenCard(), versionsCard()])],
};

/* ---- Halaman ------------------------------------------------------------- */

let shown = ''; // alamat halaman yang sedang tampil
const render = async () => {
    const next = window.location.hash.slice(1) || 'dashboard';
    if (unsaved.size && !window.confirm('Perubahan di halaman ini belum disimpan. Tinggalkan?')) {
        window.history.replaceState(null, '', `#${shown}`);
        return;
    }
    unsaved.clear();
    closeModal();
    $('appPage').classList.remove('is-menu');
    shown = next;
    const [id, detail] = next.split('/');
    const [title, load] = PAGES[id] ?? PAGES.dashboard;
    $('pageTitle').textContent = title;
    document.querySelectorAll('.nav-item').forEach((link) => link.classList.toggle('active', link.hash === `#${id}`));
    $('content').replaceChildren(muted('Loading…'));
    let cards;
    try {
        await loadSite();
        cards = await load(detail);
    } catch (err) {
        cards = [card('Halaman ini gagal dimuat', { actions: [button('Coba lagi', render, 'primary')] }, el('p', { textContent: err.message }))];
    }
    if (shown === next) $('content').replaceChildren(...cards); // halaman lain sudah dibuka selama memuat
};
window.addEventListener('beforeunload', (e) => unsaved.size && e.preventDefault());

const showApp = (user) => {
    $('loginPage').classList.add('hidden');
    $('appPage').classList.remove('hidden');
    $('adminName').textContent = user.name || user.username;
    $('navMenu').replaceChildren(...Object.entries(PAGES).map(([id, [label]]) => el('a', { href: `#${id}`, className: 'nav-item', textContent: label })));
    window.addEventListener('hashchange', render);
    render();
};

/* ---- Login --------------------------------------------------------------- */

const showLoginError = (message) => {
    $('loginError').textContent = message;
    $('loginError').classList.remove('hidden');
};
$('loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
        const { token, user, weak } = await api('auth?action=login', 'POST', { username: $('loginUser').value.trim(), password: $('loginPass').value });
        localStorage.setItem('adminToken', token);
        if (weak) {
            window.location.hash = 'settings';
            toast('Ganti kata sandimu sekarang: yang ini pernah tertulis di repo publik, jadi orang lain bisa memakainya.', 'error');
        }
        showApp(user);
    } catch (err) {
        showLoginError(err.message);
    }
});
$('logout').addEventListener('click', () => {
    localStorage.removeItem('adminToken');
    window.location.reload();
});
$('menuToggle').addEventListener('click', () => $('appPage').classList.toggle('is-menu'));

if (localStorage.getItem('adminToken')) {
    api('auth?action=check').then(({ user }) => showApp(user), () => localStorage.removeItem('adminToken'));
}
