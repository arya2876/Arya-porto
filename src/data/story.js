/**
 * Teks dan foto bawaan. Semuanya bisa diganti di dashboard admin; yang di sini
 * tampil selama belum diganti. *kata* menjadi serif berwarna, "\n" baris baru.
 */
export const texts = {
  heroRow1: 'Racing mindset, every millisecond counts',
  heroRow2: 'Full-stack developer, from idea to production',
  heroCard: 'Information Systems\nUDINUS Semarang',
  statement:
    '*Building* full-stack web apps and AI-integrated *products*, from a peer-to-peer rental platform to a *game* with a real-time AI character.',
  statValue: '3.53',
  statLabel: 'GPA, semester 4',
  skillsTitle: 'Skills\n*& tools*',
  skillsIntro:
    'Comfortable across the stack, from responsive frontend interfaces to database design and cloud deployment, with cloud certifications from GCP and AWS.',
  workTitle: 'Work\n*Experience*',
  workText: 'Programs, projects and teamwork, helmet on.',
  studyTitle: 'Formal\n*Education*',
  studyText: 'Information Systems at UDINUS, helmet off.',
  projectsTitle: 'Selected\n*Projects*',
  projectsIntro: 'Real products, from a rental platform to an AI-powered game. Open a card for the full story.',
  servicesTitle: 'What\n*I do*',
  servicesQuestion: 'Have a custom project in mind?',
  certificatesTitle: 'Certificates\n*& achievements*',
  certificatesIntro: 'Courses and programs in cloud, AI, data and information systems. Open one to verify it.',
  playlistTitle: 'On\n*repeat*',
  playlistIntro: 'Songs I keep coming back to. Scroll to turn the wheel, pick a title to play it.',
  contactTitle: 'Get in\n*touch*',
  contactIntro: "Have a project in mind? Let's work together to bring your ideas to life.",
  footerLine: "Let's build\nsomething *together*",
};

/**
 * Potret besar di Hero, About, Experience, dan Footer: dua gambar berasio 1284 x 2046 tanpa
 * latar, dengan posisi kepala yang sama persis. Setelah menggantinya, jalankan
 * blender/hero_photo.py supaya model 3D-nya ikut pas.
 */
export const portrait = {
  face: '/images/hero-normal.webp',
  helmet: '/images/hero-helmet.webp',
};

/**
 * Galeri horizontal di About. Kalimat di antaranya diambil dari bio (Supabase
 * about_paragraphs, atau data/personalInfo.js). `focus` = titik object-position,
 * `zoom` = perbesaran di dalam bingkai. Tanpa `src`, gambarnya dari `portrait`.
 */
export const gallery = {
  student: { src: '/images/gambar1.webp', caption: 'Information Systems, UDINUS', focus: '50% 34%', zoom: 1.5 },
  semarang: { src: '/images/Gemini_Generated_Image_pdazn8pdazn8pdaz.webp', caption: 'Based in Semarang', focus: '48% 33%', zoom: 1.5 },
  developer: { src: '/images/Gemini_Generated_Image_15glm215glm215gl.webp', caption: 'Full-stack developer', focus: '52% 36%', zoom: 1.12 },
  face: { caption: 'Problem solver', focus: '50% 6%', zoom: 1.9 },
  helmet: { caption: 'Racing mindset', focus: '50% 0%', zoom: 1.75 },
  suit: { src: '/images/Gemini_Generated_Image_2zmaum2zmaum2zma.webp', caption: 'Open to work', focus: '50% 52%', zoom: 1.12 },
};
