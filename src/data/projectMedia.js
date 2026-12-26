/**
 * Ilustrasi, video, cerita suara, dan tangkapan layar tiap proyek, dipasangkan
 * lewat awal judulnya di Admin Panel: "PS Rental" juga cocok dengan "PS Rental
 * Management Dashboard". Semua kolom boleh kosong, dan proyek yang tidak ada di
 * sini tampil dengan gambarnya sendiri.
 *
 * cover       = ilustrasi 16:9, bagian tengahnya dipakai di kartu
 * video       = versi bergerak dari bagian tengah itu (persegi, berulang)
 * story       = nama rekaman dari scripts/narrate.mjs
 * screenshots = untuk panel detail selama proyeknya belum punya gambar
 */
const media = [
  {
    project: 'RENLE',
    cover: '/images/projects/renle.webp',
    video: '/videos/projects/renle.mp4',
    alt: 'Two hands reach out of two phones and pass a camera between them',
    story: 'renle',
  },
  {
    project: 'PS Rental',
    cover: '/images/projects/ps-rental.webp',
    video: '/videos/projects/ps-rental.mp4',
    alt: 'A dashboard on a counter, connected to two game rooms behind it',
    story: 'ps-rental',
    screenshots: ['/images/projects/ps-rental-live.webp'],
  },
  {
    project: 'Digital Wellbeing',
    cover: '/images/projects/digital-wellbeing.webp',
    video: '/videos/projects/digital-wellbeing.mp4',
    alt: 'A hand closes a tap that pours an endless feed out of a phone, next to a growing seedling',
    story: 'digital-wellbeing',
  },
  {
    project: 'Kartini',
    cover: '/images/projects/kartini.webp',
    video: '/videos/projects/kartini.mp4',
    alt: 'Kartini writes by the light of an oil lamp whose sparks turn into pixels',
    story: 'kartini',
  },
  {
    project: 'Interactive Portfolio',
    cover: '/images/projects/portfolio.webp',
    video: '/videos/projects/portfolio.mp4',
    alt: 'A racing helmet dissolves into particles that follow a cursor',
    story: 'portfolio',
  },
];

export const mediaOf = ({ title }) => media.find(({ project }) => title.startsWith(project)) ?? {};
