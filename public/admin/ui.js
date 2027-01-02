/** Alat bersama semua halaman dashboard: API, tombol, form, dan unggahan. */

/** Buat elemen. Teks selalu masuk sebagai teks, jadi isi pesan atau data tidak pernah menjadi HTML. */
export const el = (tag, props = {}, ...children) => {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...children.flat(Infinity).filter((child) => child !== null && child !== undefined && child !== false));
    return node;
};

/** Token dibaca tiap kali, jadi login ulang di tab lain langsung berlaku di sini. */
export const api = async (path, method = 'GET', body) => {
    const token = localStorage.getItem('adminToken');
    const res = await fetch(`/api/${path}`, {
        method,
        headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
        body: body && JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 401 && token) throw new Error('Sesi login habis. Login lagi di tab baru, lalu ulangi di sini.');
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
    return data;
};

export const toast = (message, type = 'success') => {
    const node = el('div', { className: `toast toast-${type}`, textContent: message, role: 'status' });
    document.getElementById('toastContainer').append(node);
    setTimeout(() => node.remove(), type === 'error' ? 9000 : 4000);
};

/** Tombol yang mati selama pekerjaannya berjalan, dan menampilkan galatnya. */
export const button = (label, onClick, style = 'ghost') => {
    const node = el('button', { type: 'button', className: `btn btn-${style} btn-sm`, textContent: label });
    node.onclick = async () => {
        node.disabled = true;
        try {
            await onClick(node);
        } catch (err) {
            toast(err.message, 'error');
        } finally {
            node.disabled = false;
        }
    };
    return node;
};

/** Bagian yang belum disimpan; app.js bertanya dulu sebelum halamannya ditinggalkan. */
export const unsaved = new Set();

export const card = (title, { actions = [], note } = {}, ...body) =>
    el(
        'section',
        { className: 'card' },
        el('div', { className: 'card-header' }, el('h2', { textContent: title }), el('div', { className: 'actions' }, actions)),
        el('div', { className: 'card-body' }, note && el('p', { className: 'note', textContent: note }), body)
    );
export const muted = (text) => el('p', { className: 'muted', textContent: text });

/* ---- Jendela ------------------------------------------------------------- */

const overlay = document.getElementById('modalOverlay');
export const closeModal = () => overlay.classList.add('hidden');
/** `onSave` yang gagal membiarkan jendelanya terbuka, jadi isiannya tidak hilang. */
export const openModal = (title, body, onSave, saveLabel = 'Save') => {
    document.getElementById('modalTitle').textContent = title;
    document.getElementById('modalBody').replaceChildren(body);
    const save = async () => {
        await onSave();
        closeModal();
    };
    document.getElementById('modalFooter').replaceChildren(button('Cancel', closeModal), button(saveLabel, save, 'primary'));
    overlay.classList.remove('hidden');
};
overlay.addEventListener('click', (e) => e.target === overlay && closeModal());
document.getElementById('modalClose').addEventListener('click', closeModal);

/* ---- Unggahan ------------------------------------------------------------ */

const MB = 1024 * 1024;
const KINDS = {
    image: { accept: 'image/*', limit: 20 },
    video: { accept: 'video/mp4,video/webm', limit: 5 },
    sound: { accept: 'audio/mpeg,audio/wav,audio/ogg', limit: 2 },
    file: { accept: 'image/*,.pdf,.doc,.docx', limit: 10 },
    app: { accept: '.apk', limit: 50 }, // batas satu berkas di Supabase Free
};
const APK = 'application/vnd.android.package-archive';

/** Perkecil gambar di browser supaya situsnya tetap ringan. `crop` = isi penuh kotaknya, kelebihannya dipotong. */
export const shrink = async (source, { width = 1600, height = 1600, crop = false, type = 'image/webp' } = {}) => {
    const image = await createImageBitmap(source).catch(() => {
        throw new Error('Gambar ini tidak bisa dibaca. Pakai JPG, PNG, atau WebP.');
    });
    const scale = crop ? Math.max(width / image.width, height / image.height) : Math.min(1, width / image.width, height / image.height);
    const [w, h] = [image.width * scale, image.height * scale];
    const canvas = el('canvas', { width: crop ? width : Math.round(w), height: crop ? height : Math.round(h) });
    const context = canvas.getContext('2d');
    context.imageSmoothingQuality = 'high';
    context.drawImage(image, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
    return new Promise((resolve) => { canvas.toBlob(resolve, type, 0.86); });
};

/** Langsung ke Storage, tidak lewat fungsi Vercel yang dibatasi 4,5 MB. */
export const send = async (blob, folder, name = folder) => {
    const { uploadUrl, url } = await api('site?action=upload', 'POST', { folder, name, type: blob.type });
    const res = await fetch(uploadUrl, { method: 'PUT', headers: { 'content-type': blob.type, 'cache-control': 'max-age=31536000' }, body: blob });
    if (!res.ok) throw new Error(`Unggahan ditolak (${res.status}). Coba lagi.`);
    return url;
};

const isImage = (url) => /\.(webp|jpe?g|png|gif|svg)\b/i.test(url);
export const preview = (url, kind = 'image') => {
    if (!url) return muted('Belum ada.');
    if (kind === 'video') return el('video', { src: url, controls: true, muted: true, loop: true, playsInline: true });
    if (kind === 'sound') return el('audio', { src: url, controls: true, preload: 'none' });
    if (kind === 'app') return el('a', { href: url, className: 'btn btn-ghost btn-sm', textContent: `📦 ${decodeURIComponent(url.split('/').pop())}` });
    if (kind === 'file' && !isImage(url)) return el('a', { href: url, target: '_blank', rel: 'noopener', className: 'btn btn-ghost btn-sm', textContent: '📄 View file' });
    return el('img', { src: url, alt: '', loading: 'lazy' });
};

/** Isian berkas: pratinjau, tombol pilih (atau seret ke sini), dan tombol kosongkan. `fallback` = yang dipakai situs selama kosong. */
export const upload = (value, { kind = 'image', box, clear = true, fallback, limit = KINDS[kind].limit } = {}) => {
    const { accept } = KINDS[kind];
    let url = value || '';
    let busy = false;
    const view = el('div', { className: 'upload-view' });
    const pick = el('input', { type: 'file', accept, className: 'hidden' });
    const change = (next) => {
        url = next;
        view.replaceChildren(preview(url || fallback, kind));
        remove.hidden = !clear || !url;
    };
    const take = async (file) => {
        if (!file) return;
        if (file.size > limit * MB) {
            const instead = kind === 'app' ? ' Taruh di GitHub Releases atau Google Drive, lalu isi link-nya.' : '';
            throw new Error(`Berkasnya ${Math.ceil(file.size / MB)} MB, paling besar ${limit} MB.${instead}`);
        }
        const isPicture = file.type.startsWith('image/');
        const isApp = /\.apk$/i.test(file.name);
        if (isApp !== (kind === 'app') || (isPicture ? !accept.startsWith('image/') : kind === 'image')) throw new Error('Jenis berkasnya tidak cocok.');
        busy = true;
        view.replaceChildren(muted('Mengunggah…'));
        try {
            // Tidak semua browser mengenali jenis berkas APK.
            const blob = isPicture ? await shrink(file, box) : isApp ? file.slice(0, file.size, APK) : file;
            url = await send(blob, kind, file.name);
        } finally {
            busy = false;
            change(url);
        }
        node.dispatchEvent(new Event('input', { bubbles: true }));
    };
    const choose = button('📁 Choose', () => new Promise((resolve, reject) => {
        pick.onchange = () => take(pick.files[0]).then(resolve, reject);
        pick.oncancel = resolve;
        pick.value = '';
        pick.click();
    }));
    const remove = button('✕ Remove', () => {
        change('');
        node.dispatchEvent(new Event('input', { bubbles: true }));
    });
    const node = el('div', { className: 'upload' }, view, el('div', { className: 'actions' }, choose, remove), pick);
    node.ondragover = (e) => e.preventDefault();
    node.ondrop = (e) => {
        e.preventDefault();
        take(e.dataTransfer.files[0]).catch((err) => toast(err.message, 'error'));
    };
    change(url);
    const read = () => {
        if (busy) throw new Error('Tunggu unggahannya selesai dulu.');
        return url;
    };
    return { node, read, write: change };
};

/* ---- Form ---------------------------------------------------------------- */

const plain = (node) => ({ node, read: () => node.value.trim() });
const lines = (value) => value.split('\n').map((line) => line.trim()).filter(Boolean);
const INPUTS = {
    text: (value) => plain(el('input', { type: 'text', className: 'form-control', value })),
    password: (value) => plain(el('input', { type: 'password', className: 'form-control', value })),
    area: (value, { rows = 3 }) => plain(el('textarea', { className: 'form-control', rows, value })),
    // Satu baris = satu butir.
    lines: (value) => {
        const node = el('textarea', { className: 'form-control', rows: 5, value: [value || []].flat().join('\n') });
        return { node, read: () => lines(node.value) };
    },
    // Dipisah koma.
    list: (value) => {
        const node = el('input', { type: 'text', className: 'form-control', value: (value || []).join(', ') });
        return { node, read: () => lines(node.value.replaceAll(',', '\n')) };
    },
    check: (value) => {
        const node = el('input', { type: 'checkbox', checked: !!value });
        return { node, read: () => node.checked };
    },
    range: (value, { min, max, step }) => {
        const node = el('input', { type: 'range', min, max, step });
        node.value = value;
        return { node, read: () => Number(node.value) };
    },
    select: (value, { options }) => {
        const choices = options.map((option) => [option].flat());
        if (value && !choices.some(([id]) => id === value)) choices.unshift([value]); // nilai lama tetap ada
        return plain(el('select', { className: 'form-control' }, choices.map(([id, label = id]) => el('option', { value: id, textContent: label, selected: id === value }))));
    },
    upload: (value, options) => upload(value, options),
};

/** fields: [kunci, label, jenis, pilihan]. Pilihan `half` = setengah lebar, `note` = keterangan. */
export const form = (fields, values = {}) => {
    const inputs = {};
    const nodes = fields.map(([key, label, type = 'text', options = {}]) => {
        const input = INPUTS[type](values[key] ?? options.empty ?? '', options);
        inputs[key] = input;
        return el(
            type === 'upload' ? 'div' : 'label',
            { className: `form-group form-${type} ${options.half ? 'form-half' : ''}` },
            el('span', { className: 'form-label', textContent: label }),
            input.node,
            options.note && el('small', { textContent: options.note })
        );
    });
    return {
        node: el('div', { className: 'form' }, nodes),
        inputs,
        read: () => Object.fromEntries(Object.entries(inputs).map(([key, input]) => [key, input.read()])),
    };
};

/** Daftar yang urutannya bisa diubah. `row(item)` = isi barisnya; `items` diubah di tempat. */
export const sortable = (items, row, { empty = 'Masih kosong.' } = {}) => {
    const node = el('div', { className: 'rows' });
    const change = () => {
        draw();
        node.dispatchEvent(new Event('input', { bubbles: true }));
    };
    const move = (from, to) => {
        items.splice(to, 0, ...items.splice(from, 1));
        change();
    };
    const draw = () => {
        const rows = items.map((item, i) => {
            const up = button('↑', () => move(i, i - 1));
            const down = button('↓', () => move(i, i + 1));
            const remove = button('🗑️', () => {
                items.splice(i, 1);
                change();
            });
            Object.assign(up, { hidden: i === 0, title: 'Naik' });
            Object.assign(down, { hidden: i === items.length - 1, title: 'Turun' });
            remove.title = 'Hapus';
            return el('div', { className: 'row' }, el('span', { className: 'row-number', textContent: i + 1 }), row(item, i), el('div', { className: 'actions' }, up, down, remove));
        });
        node.replaceChildren(...(rows.length ? rows : [muted(empty)]));
    };
    draw();
    return { node, change };
};
