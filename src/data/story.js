/**
 * Kalimat pendek dan foto untuk Hero, About, dan Footer.
 * *kata* ditampilkan sebagai serif berwarna.
 */
export const heroRows = [
  'Racing mindset, every millisecond counts',
  'Full-stack developer, from idea to production',
];

export const statement =
  '*Building* full-stack web apps and AI-integrated *products*, from a peer-to-peer rental platform to a *game* with a real-time AI character.';

export const skillsIntro =
  'Comfortable across the stack, from responsive frontend interfaces to database design and cloud deployment, with cloud certifications from GCP and AWS.';

/** Potret besar dengan livery AW: Hero, About, Experience, dan Footer. */
export const portrait = {
  face: '/images/portrait-face.webp',
  helmet: '/images/portrait-helmet.webp',
};

/**
 * Foto galeri horizontal di About. Kalimat di antaranya diambil dari bio
 * (Supabase about_paragraphs, atau data/personalInfo.js).
 * `focus` = titik object-position, `zoom` = perbesaran di dalam bingkai.
 */
export const journeyPhotos = {
  student: { src: '/images/gambar1.webp', caption: 'Information Systems, UDINUS', focus: '50% 34%', zoom: 1.5 },
  semarang: { src: '/images/Gemini_Generated_Image_pdazn8pdazn8pdaz.webp', caption: 'Based in Semarang', focus: '48% 33%', zoom: 1.5 },
  developer: { src: '/images/Gemini_Generated_Image_15glm215glm215gl.webp', caption: 'Full-stack developer', focus: '52% 36%', zoom: 1.12 },
  face: { src: portrait.face, caption: 'Problem solver', focus: '50% 6%', zoom: 1.9 },
  helmet: { src: portrait.helmet, caption: 'Racing mindset', focus: '50% 0%', zoom: 1.75 },
  suit: { src: '/images/Gemini_Generated_Image_2zmaum2zmaum2zma.webp', caption: 'Open to work', focus: '50% 52%', zoom: 1.12 },
};

export const journeyStat = { value: '3.53', label: 'GPA, semester 4' };

export const footerLine = "Let's build\nsomething *together*";
