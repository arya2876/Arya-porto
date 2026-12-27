import { api, button, card, el, form, muted, openModal, preview, toast } from './ui.js';

/** Halaman yang isinya dari tabel Supabase: data diri, pengalaman, proyek, layanan, sertifikat, pesan. */

const tag = (text, style = '') => el('span', { className: `tag ${style}`, textContent: text });
const table = (heads, rows, empty) => {
    if (!rows.length) return muted(empty);
    const line = (cells, type) => el('tr', {}, cells.map((cell) => el(type, {}, cell)));
    return el('div', { className: 'table-wrap' }, el('table', {}, el('thead', {}, line(heads, 'th')), el('tbody', {}, rows.map((cells) => line(cells, 'td')))));
};

const TABLES = {
    experience: {
        title: 'Experience & Education',
        one: 'Experience',
        heads: ['Year', 'Title', 'Type', 'Current'],
        cells: (row) => [row.year ?? '', row.title, tag(row.type, row.type === 'education' ? 'tag-warning' : 'tag-success'), row.is_current ? '✅' : ''],
        fields: () => [
            ['year', 'Year', 'text', { half: true, note: 'Contoh: 2023 - Present' }],
            ['type', 'Type', 'select', { half: true, options: ['education', 'work', 'project'] }],
            ['title', 'Title / position'],
            ['description', 'Description', 'area'],
            ['achievements', 'Achievements', 'lines', { note: 'Satu baris satu butir.' }],
            ['technologies', 'Technologies', 'list', { note: 'Pisahkan dengan koma.' }],
            ['is_current', 'Masih berjalan', 'check'],
        ],
    },
    projects: {
        title: 'Projects',
        one: 'Project',
        heads: ['Title', 'Category', 'Year', 'Featured'],
        cells: (row) => [row.title, tag(row.category), row.year ?? '', row.featured ? '⭐' : ''],
        fields: ({ categories }) => [
            ['title', 'Title'],
            ['category', 'Category', 'select', { half: true, options: categories }],
            ['year', 'Year', 'text', { half: true }],
            ['description', 'Short description', 'area', { note: 'Tampil di kartunya.' }],
            ['full_description', 'Full description', 'area', { rows: 6, note: 'Tampil di panel detail. Enter = paragraf baru.' }],
            ['image', 'Main screenshot', 'upload', { half: true, note: 'Dipakai di kartu kalau proyeknya belum punya sampul.' }],
            ['technologies', 'Technologies', 'list', { note: 'Pisahkan dengan koma.' }],
            ['tags', 'Tags', 'list', { note: 'Pisahkan dengan koma.' }],
            ['live_url', 'Live URL', 'text', { half: true }],
            ['github_url', 'GitHub URL', 'text', { half: true }],
            ['client', 'Client', 'text', { half: true }],
            ['duration', 'Duration', 'text', { half: true }],
            ['featured', 'Featured project', 'check'],
        ],
    },
    services: {
        title: 'Services',
        one: 'Service',
        heads: ['#', 'Title', 'Pricing', 'Delivery'],
        cells: (row) => [row.number ?? '', row.title, row.pricing ?? '', row.delivery_time ?? ''],
        fields: () => [
            ['number', 'Number', 'text', { half: true, note: 'Contoh: 05' }],
            ['icon', 'Icon', 'select', { half: true, options: [['FaCode', 'Code'], ['FaMobile', 'Phone'], ['FaPalette', 'Palette'], ['FaRobot', 'Robot']] }],
            ['title', 'Title'],
            ['description', 'Description', 'area'],
            ['features', 'Features', 'lines', { note: 'Satu baris satu butir.' }],
            ['technologies', 'Technologies', 'list', { note: 'Pisahkan dengan koma.' }],
            ['pricing', 'Pricing', 'text', { half: true, empty: 'Custom Quote' }],
            ['delivery_time', 'Delivery time', 'text', { half: true }],
        ],
    },
    certificates: {
        title: 'Certificates & Awards',
        one: 'Certificate',
        heads: ['File', 'Title', 'Issuer', 'Category'],
        cells: (row) => [row.image ? el('a', { href: row.image, target: '_blank', rel: 'noopener', className: 'thumb' }, preview(row.image, 'file')) : '🏆', row.title, [row.issuer, row.date].filter(Boolean).join(' · '), tag(row.category || 'certification')],
        fields: () => [
            ['title', 'Certificate title'],
            ['issuer', 'Issuer / organization', 'text', { half: true }],
            ['date', 'Date', 'text', { half: true, note: 'Contoh: Jan 2024' }],
            ['category', 'Category', 'select', { options: ['certification', 'award', 'achievement', 'course', 'bootcamp', 'workshop'] }],
            ['credential_url', 'Credential URL', 'text', { note: 'Link untuk memeriksa keasliannya, boleh kosong.' }],
            ['image', 'File', 'upload', { kind: 'file', note: 'Gambar, PDF, atau Word, paling besar 10 MB.' }],
        ],
    },
};

/** Kartu satu tabel: tambah, ubah, hapus, dan urutkan. `extra(row)` = tombol tambahan tiap baris. */
export const tableCard = async (name, { extra, ...options } = {}) => {
    const { title, one, heads, cells, fields } = TABLES[name];
    const body = el('div');
    let rows;

    const refresh = async () => {
        rows = await api(name);
        body.replaceChildren(table([...heads, 'Actions'], rows.map((row, i) => [...cells(row), actions(row, i)]), 'Belum ada data. Klik + Add untuk mulai.'));
    };
    const edit = (row) => {
        const { node, read } = form(fields(options), row);
        openModal(`${row ? 'Edit' : 'Add'} ${one}`, node, async () => {
            const values = read();
            if (!values.title) throw new Error('Judulnya belum diisi.');
            const last = Math.max(0, ...rows.map((it) => it.sort_order ?? 0));
            await api(name, row ? 'PUT' : 'POST', row ? { id: row.id, ...values } : { sort_order: last + 1, ...values });
            toast('Tersimpan. Sudah tampil di situs.');
            await refresh();
        });
    };
    const move = async (from, to) => {
        const order = [...rows];
        order.splice(to, 0, ...order.splice(from, 1));
        await Promise.all(order.map((row, i) => row.sort_order !== i + 1 && api(name, 'PUT', { id: row.id, sort_order: i + 1 })));
        await refresh();
    };
    const actions = (row, i) => {
        const up = button('↑', () => move(i, i - 1));
        const down = button('↓', () => move(i, i + 1));
        up.hidden = i === 0;
        down.hidden = i === rows.length - 1;
        const remove = async () => {
            if (!window.confirm(`Hapus "${row.title}"? Ini tidak bisa dikembalikan.`)) return;
            await api(`${name}?id=${row.id}`, 'DELETE');
            toast('Terhapus');
            await refresh();
        };
        return el('div', { className: 'actions' }, extra?.(row), up, down, button('✏️', () => edit(row)), button('🗑️', remove, 'danger'));
    };

    await refresh();
    return card(title, { actions: [button('+ Add', () => edit(), 'primary')] }, body);
};

/** Ubah sebagian data diri; kolom lain di barisnya tetap. */
const savePersonal = async (changes) => {
    await api('personal-info', 'PUT', { ...(await api('personal-info')), ...changes });
    toast('Tersimpan. Sudah tampil di situs.');
};

export const personalCard = async () => {
    const body = form(
        [
            ['name', 'Name', 'text', { half: true }],
            ['primary_role', 'Role', 'text', { half: true }],
            ['status', 'Status', 'text', { half: true, note: 'Contoh: Open to work' }],
            ['location', 'Location', 'text', { half: true }],
            ['email', 'Email', 'text', { half: true }],
            ['phone', 'Phone', 'text', { half: true }],
            ['cv_url', 'CV', 'upload', { half: true, kind: 'file', note: 'PDF atau Word. Diunduh dari menu situs.' }],
            ['profile_image', 'Foto profil', 'upload', { half: true, box: { width: 400, height: 400, crop: true }, clear: false, fallback: '/images/gambar1.webp', note: 'Lingkaran kecil di kartu profil, section Contact.' }],
        ],
        await api('personal-info')
    );
    return card('Personal information', { actions: [button('Save', () => savePersonal(body.read()), 'primary')] }, body.node);
};

export const bioCard = async () => {
    const { about_paragraphs: bio } = await api('personal-info');
    const body = form([['about_paragraphs', 'Bio', 'lines', { note: 'Satu baris = satu kalimat di galeri About. Tiga baris pertama tampil sendiri-sendiri, sisanya digabung di akhir.' }]], {
        about_paragraphs: (bio || []).join('\n').split('\n').filter((line) => line.trim()),
    });
    return card('Bio', { actions: [button('Save', () => savePersonal(body.read()), 'primary')] }, body.node);
};

const PLATFORMS = ['github', 'instagram', 'linkedin', 'tiktok', 'twitter', 'youtube', 'dribbble', 'behance'];
export const socialCard = async () => {
    const body = el('div');
    const refresh = async () => {
        const rows = await api('personal-info?type=social');
        const actions = (row) => {
            const remove = async () => {
                if (!window.confirm(`Hapus link ${row.platform}?`)) return;
                await api(`personal-info?type=social&id=${row.id}`, 'DELETE');
                await refresh();
            };
            return el('div', { className: 'actions' }, button('✏️', () => edit(row)), button('🗑️', remove, 'danger'));
        };
        body.replaceChildren(table(['Platform', 'URL', 'Actions'], rows.map((row) => [tag(row.platform), row.url, actions(row)]), 'Belum ada link.'));
    };
    const edit = (row) => {
        const { node, read } = form([['platform', 'Platform', 'select', { options: PLATFORMS }], ['url', 'URL']], row);
        openModal(`${row ? 'Edit' : 'Add'} social link`, node, async () => {
            await api('personal-info?type=social', row ? 'PUT' : 'POST', { ...row, ...read() });
            toast('Tersimpan. Sudah tampil di situs.');
            await refresh();
        });
    };
    await refresh();
    return card('Social links', { actions: [button('+ Add', () => edit(), 'primary')] }, body);
};

export const messagesCard = async () => {
    const messages = await api('contact');
    const show = ({ name, email, message, created_at: at }) =>
        el(
            'article',
            { className: 'message' },
            el('header', {}, el('strong', { textContent: name }), el('a', { href: `mailto:${email}`, textContent: email }), el('time', { textContent: at ? new Date(at).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }) : '' })),
            el('p', { textContent: message || '-' })
        );
    return card(`Messages (${messages.length})`, {}, messages.length ? messages.map(show) : muted('Belum ada pesan.'));
};
