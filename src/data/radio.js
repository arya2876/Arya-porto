/**
 * Naskah tur Team Radio, kira-kira satu menit. `section` = id di navigation.js;
 * halaman bergulir ke section itu selama kalimatnya diputar.
 *
 * Situs memutar rekamannya (public/audio/radio-en.mp3, radio-id.mp3, dan
 * waktunya di radio.json), bukan membaca berkas ini. Setelah mengubah kalimat,
 * rekam ulang dengan `node scripts/radio.mjs`. {tulisan|ucapan} sama seperti di
 * stories.js.
 */
export const radio = [
  {
    section: 'home',
    en: "Radio check. Welcome to Arya Winata's portfolio. I'm your engineer for this {lap|/læp/}. It takes about a minute, then the track is yours.",
    id: 'Cek radio. Selamat datang di portofolio Arya Winata. Aku engineer-mu untuk putaran ini. Kira-kira satu menit, setelah itu lintasannya milikmu.',
  },
  {
    section: 'about',
    en: 'Arya is a full-stack developer and an Information Systems student in Semarang, with a GPA of {3.53|three point five three}.',
    id: 'Arya adalah full-stack developer dan mahasiswa Sistem Informasi di Semarang, dengan IPK {3,53|tiga koma lima tiga}.',
  },
  {
    section: 'experience',
    en: "Beyond the code: selected for the Wadhwani Foundation's Venture Ignition program and chosen for its Demo Day, plus cloud and AI programs from Google and AWS.",
    id: 'Di luar kode: terpilih di program Venture Ignition dari Wadhwani Foundation dan tampil di Demo Day, ditambah program cloud dan AI dari Google dan AWS.',
  },
  {
    section: 'portfolio',
    en: "Here's the race pace. {RENLE|/ˈrɛn.leɪ/}, a rental platform that's already live. A dashboard for a PlayStation rental with two branches. And a game with an AI character that answers back.",
    id: 'Ini kecepatan balapnya. {RENLE|Ren-lé}, platform sewa yang sudah online. Dashboard untuk rental PlayStation dengan dua cabang. Dan gim dengan tokoh AI yang bisa menjawab.',
  },
  {
    section: 'services',
    en: 'Need something built? Web, mobile, interface design, or AI inside your product.',
    id: 'Butuh sesuatu dibuatkan? Web, aplikasi ponsel, desain antarmuka, atau AI di dalam produkmu.',
  },
  {
    section: 'achievements',
    en: 'The certificates are here, from Google to the University of Minnesota.',
    id: 'Sertifikatnya ada di sini, dari Google sampai University of Minnesota.',
  },
  {
    section: 'playlist',
    en: "And this is what's playing in the garage.",
    id: 'Dan ini yang sedang diputar di garasi.',
  },
  {
    section: 'contact',
    en: 'Final corner. Arya is open to work, so leave a message here. Box, box.',
    id: 'Tikungan terakhir. Arya terbuka untuk pekerjaan baru, jadi tinggalkan pesan di sini. Box, box.',
  },
];
