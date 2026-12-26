/**
 * Naskah narasi proyek, direkam satu kali dengan `node scripts/narrate.mjs`.
 * Situs memutar rekamannya di public/audio/stories, bukan membaca berkas ini,
 * jadi rekam ulang setelah mengubah kalimat.
 *
 * `file` = nama berkas rekaman, dipasangkan ke proyeknya di projectMedia.js.
 * {tulisan|ucapan} dipakai bila yang tampil berbeda dari yang diucapkan.
 */
export const stories = [
  {
    file: 'renle',
    en: "Radio check. First up: {RENLE|/ˈrɛn.leɪ/}, Arya's own product, in development since September 2025. It's a peer-to-peer rental platform. One person lists an item, another books it, and the whole transaction runs in the same place. Arya built it end to end with Next.js, Tailwind CSS and MongoDB, with every key screen designed for phones first. It's live now, at {renle.id|/ˈrɛn.leɪ/ dot I D}.",
    id: 'Cek radio. Proyek pertama: {RENLE|Ren-lé}, produk milik Arya sendiri, dikembangkan sejak September 2025. Ini platform sewa-menyewa antarpengguna. Satu orang memasang barang, orang lain memesannya, dan seluruh transaksinya berjalan di tempat yang sama. Arya membangunnya dari awal sampai akhir dengan Next.js, Tailwind CSS, dan MongoDB, dan setiap layar utamanya dirancang untuk ponsel lebih dulu. Sekarang sudah bisa dibuka di {renle.id|Ren-lé titik I D}.',
  },
  {
    file: 'ps-rental',
    en: 'Next: a management dashboard for a PlayStation rental business in Semarang. Two branches, and a lot of record-keeping by hand. Arya put bookings, revenue reports and running sessions in one dashboard, with a central database that keeps both branches in sync in real time. The result: up to seventy percent less time spent on manual records. Built in May and June 2026. Good pace.',
    id: 'Berikutnya, dashboard untuk usaha rental PlayStation di Semarang. Ada dua cabang, dan pencatatannya dulu banyak dikerjakan manual. Arya menyatukan pemesanan, laporan pendapatan, dan sesi yang sedang berjalan di satu dashboard, dengan database terpusat yang membuat kedua cabang selalu sinkron. Hasilnya, waktu untuk pencatatan manual berkurang sampai tujuh puluh persen. Dikerjakan Mei sampai Juni 2026. Kecepatan yang bagus.',
  },
  {
    file: 'digital-wellbeing',
    en: 'This one is still in the garage. A mobile app that helps people cut down on doomscrolling. It monitors screen time, blocks the apps that pull you in, and tracks the habits you want to keep instead. Arya has been building it solo since June 2026, with React Native and Expo. These are early {laps|/læps/}, so expect changes.',
    id: 'Yang ini masih di garasi. Aplikasi ponsel untuk membantu orang mengurangi doomscrolling. Aplikasinya memantau waktu layar, memblokir aplikasi yang bikin lupa waktu, dan mencatat kebiasaan yang ingin kamu jaga sebagai gantinya. Arya mengerjakannya sendiri sejak Juni 2026, dengan React Native dan Expo. Masih putaran awal, jadi isinya bisa berubah.',
  },
  {
    file: 'kartini',
    en: "Kartini: Pelita di Kegelapan. An eight-bit game about Kartini's fight for women's education in colonial Indonesia. The difference is in the conversation. Players talk with a character in the game, and it answers in real time through the Google Gemini API. Arya built it for the Google Gemini Arena challenge, in December 2025.",
    id: 'Kartini: Pelita di Kegelapan. Gim delapan bit tentang perjuangan Kartini untuk pendidikan perempuan di masa kolonial. Yang berbeda ada di percakapannya. Pemain bisa mengobrol dengan tokoh di dalam gim, dan tokoh itu menjawab saat itu juga lewat Google Gemini API. Arya membuatnya untuk tantangan Google Gemini Arena, Desember 2025.',
  },
  {
    file: 'portfolio',
    en: "Last one, and you're already in it. This portfolio started in December 2025 as an entry for the Google Gemini Arena challenge, with 3D particles, a magnetic cursor and smooth scrolling. It has since been rebuilt to feel like a race. Want to see what Arya can build for you? The contact form is at the bottom of the page. Over and out.",
    id: 'Proyek terakhir, dan kamu sedang berada di dalamnya. Portofolio ini lahir Desember 2025 untuk tantangan Google Gemini Arena, dengan partikel 3D, kursor magnetik, dan scroll yang halus. Sejak itu dibangun ulang supaya terasa seperti balapan. Mau lihat apa yang bisa Arya buat untukmu? Formulir kontaknya ada di bagian bawah halaman. Selesai.',
  },
];
