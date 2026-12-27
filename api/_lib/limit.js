/**
 * Batas permintaan per alamat IP: fungsi hasilnya menjawab true kalau alamat itu
 * sudah `max` kali meminta dalam `seconds` terakhir. Dicatat di memori, jadi
 * hilang saat fungsinya dimulai ulang: penghambat, bukan tembok.
 */
export const limiter = (max, seconds) => {
    const hits = new Map();
    return (req) => {
        const ip = (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket?.remoteAddress || 'unknown';
        const now = Date.now();
        const recent = (hits.get(ip) || []).filter((time) => now - time < seconds * 1000);
        const limited = recent.length >= max;
        if (!limited) recent.push(now);
        hits.set(ip, recent);
        return limited;
    };
};
