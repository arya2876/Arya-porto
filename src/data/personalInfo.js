// Isi fallback bila Supabase tidak terjangkau. Sumbernya CV (CV_Arya_Winata_EN.pdf);
// yang tampil di produksi diatur lewat Admin Panel.
export const personalInfo = {
  name: 'Arya Winata',
  roles: ['Full Stack Developer', 'Mobile Developer', 'Information Systems Student'],
  primaryRole: 'Full Stack Developer',
  tagline: 'Building full-stack web applications and AI-integrated products',
  description:
    'Information Systems student building full-stack web applications and AI-integrated products, from a peer-to-peer rental platform to an interactive game featuring a real-time AI-powered character.',
  profileImage: '/images/gambar1.webp',
  profileImageFallback: 'https://api.dicebear.com/7.x/initials/svg?seed=AW&backgroundColor=0891b2', // Avatar fallback
  status: 'Open to work',
  email: 'aryawinata.work@gmail.com',
  phone: '+62 821-3754-1389',
  location: 'Semarang, Indonesia',
  cv_url:
    'https://aeivkxuwmfgalaqrilan.supabase.co/storage/v1/object/public/certificates/1785266393363_CV_Arya_Winata_EN.pdf',
};

// Statistics — angka jujur skala mahasiswa (bukan klaim agensi)
export const statistics = [
  { value: 10, suffix: '+', label: 'Projects Built' },
  { value: 2, suffix: '+', label: 'Years Learning & Building' },
  { value: 3, suffix: '+', label: 'Real Products Shipped' },
];

// Social Media Links — fallback statis jika database belum diisi.
// Edit lewat Admin Panel → Personal Info → Social Links agar sinkron di seluruh halaman.
export const socialLinks = {
  github: 'https://github.com/arya2876',
  linkedin: 'https://www.linkedin.com/in/arya-winata-b142292a3/',
  // Platform lain akan tampil otomatis setelah diisi di Admin Panel
};

// Bio: satu item = satu kalimat di galeri About
export const aboutJourney = {
  paragraphs: [
    'Information Systems student at Universitas Dian Nuswantoro, learning by building real products.',
    'From RENLE, a peer-to-peer rental platform, to a management dashboard for a rental business with two branches in Semarang.',
    'Going deeper into AI-integrated development: how tools like Google Gemini make products smarter and more interactive.',
    'Comfortable across the stack, from responsive interfaces to database design and cloud deployment.',
  ],
};

// Skills dari CV
export const skills = [
  { name: 'HTML', category: 'frontend' },
  { name: 'CSS', category: 'frontend' },
  { name: 'JavaScript', category: 'frontend' },
  { name: 'Next.js', category: 'frontend' },
  { name: 'React Native (Expo)', category: 'frontend' },
  { name: 'Tailwind CSS', category: 'frontend' },
  { name: 'GSAP', category: 'frontend' },
  { name: 'Three.js', category: 'frontend' },
  { name: 'PHP', category: 'backend' },
  { name: 'MongoDB', category: 'backend' },
  { name: 'MySQL', category: 'backend' },
  { name: 'Google Cloud', category: 'cloud' },
  { name: 'AWS', category: 'cloud' },
  { name: 'Gemini API', category: 'ai' },
  { name: 'Claude AI', category: 'ai' },
  { name: 'Git & GitHub', category: 'tools' },
];

// Tech Stack
export const techStack = [
  'HTML', 'CSS', 'JavaScript', 'PHP', 'Next.js', 'React Native', 'Tailwind CSS', 'GSAP',
  'Three.js', 'MongoDB', 'MySQL', 'Git', 'Google Cloud', 'AWS',
];

export default personalInfo;
