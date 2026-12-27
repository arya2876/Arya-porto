/**
 * Sampul, video, dan cerita suara bawaan tiap proyek; kuncinya id proyek di database.
 * Bisa diganti di dashboard admin (04 PORTFOLIO > Media). Semua kolom boleh kosong.
 *
 * cover       = ilustrasi 16:9, bagian tengahnya dipakai di kartu
 * video       = versi bergerak dari bagian tengah itu (persegi, berulang)
 * voice       = rekaman tiap bahasa, tanpa akhiran: <nama>.mp3 dan <nama>.json
 * screenshots = untuk panel detail selama proyeknya belum punya gambar
 */
export const projectMedia = {
  13: {
    cover: '/images/projects/renle.webp',
    video: '/videos/projects/renle.mp4',
    alt: 'Two hands reach out of two phones and pass a camera between them',
    voice: { en: '/audio/stories/renle-en', id: '/audio/stories/renle-id' },
  },
  2: {
    cover: '/images/projects/ps-rental.webp',
    video: '/videos/projects/ps-rental.mp4',
    alt: 'A dashboard on a counter, connected to two game rooms behind it',
    voice: { en: '/audio/stories/ps-rental-en', id: '/audio/stories/ps-rental-id' },
    screenshots: ['/images/projects/ps-rental-live.webp'],
  },
  16: {
    cover: '/images/projects/digital-wellbeing.webp',
    video: '/videos/projects/digital-wellbeing.mp4',
    alt: 'A hand closes a tap that pours an endless feed out of a phone, next to a growing seedling',
    voice: { en: '/audio/stories/digital-wellbeing-en', id: '/audio/stories/digital-wellbeing-id' },
  },
  15: {
    cover: '/images/projects/kartini.webp',
    video: '/videos/projects/kartini.mp4',
    alt: 'Kartini writes by the light of an oil lamp whose sparks turn into pixels',
    voice: { en: '/audio/stories/kartini-en', id: '/audio/stories/kartini-id' },
  },
  14: {
    cover: '/images/projects/portfolio.webp',
    video: '/videos/projects/portfolio.mp4',
    alt: 'A racing helmet dissolves into particles that follow a cursor',
    voice: { en: '/audio/stories/portfolio-en', id: '/audio/stories/portfolio-id' },
  },
};
