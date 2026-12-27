// Fallback Portfolio — disalin dari CV. Tanpa `image`, kartu memakai sampul
// yang digambar otomatis dari judulnya.
export const projects = [
  {
    id: 13,
    title: 'RENLE',
    category: 'web',
    description: 'Peer-to-peer rental platform with listing, booking and transaction flows.',
    fullDescription:
      'An end-to-end peer-to-peer rental ecosystem built with Next.js and Tailwind CSS, covering the listing, booking and transaction flows. Responsive, mobile-first UI on every key flow, with MongoDB as the primary database.',
    image:
      'https://aeivkxuwmfgalaqrilan.supabase.co/storage/v1/object/public/certificates/1788278071369_Screenshot_2026-09-01_225249.png',
    images: [],
    technologies: ['Next.js', 'Tailwind CSS', 'MongoDB'],
    tags: ['P2P', 'Marketplace', 'Mobile-first'],
    liveUrl: 'https://www.renle.id/',
    githubUrl: '',
    featured: true,
    year: '2025',
    client: 'Own product (Full-Stack Developer)',
    duration: 'Sept 2025 - Present',
  },
  {
    id: 2,
    title: 'PS Rental Dashboard',
    category: 'web',
    description: 'Management dashboard for a PlayStation rental business with two branches in Semarang.',
    fullDescription:
      'A web-based dashboard for a PlayStation rental business: booking tracking, revenue reporting and session monitoring, reducing manual record-keeping time by up to 70%. A centralized database keeps both branches in sync in real time.',
    image: '',
    images: [],
    technologies: [],
    tags: ['Booking tracking', 'Revenue reporting', 'Session monitoring'],
    liveUrl: '',
    githubUrl: '',
    featured: true,
    year: '2026',
    client: 'PS rental, Semarang (Web Developer)',
    duration: 'May - June 2026',
  },
  {
    id: 16,
    title: 'Digital Wellbeing App',
    category: 'mobile',
    description: 'Mobile app that combines app-usage blocking with habit tracking to help reduce doomscrolling.',
    fullDescription:
      'An early-stage solo project in React Native and Expo. The core features are screen-time monitoring, app blocking and habit tracking, designed to help users reduce doomscrolling.',
    image: '',
    images: [],
    technologies: ['React Native', 'Expo'],
    tags: ['Mobile', 'Habit tracking', 'In progress'],
    liveUrl: '',
    githubUrl: '',
    featured: false,
    year: '2026',
    client: 'Own product (Mobile Developer, solo)',
    duration: 'June 2026 - Present',
  },
  {
    id: 15,
    title: 'Kartini: Pelita di Kegelapan',
    category: 'web',
    description: '8-bit educational game with an NPC that answers in real time through the Google Gemini API.',
    fullDescription:
      "An 8-bit educational game about Kartini's fight for women's education in colonial-era Indonesia. Players hold real-time conversations with an in-game character powered by the Google Gemini API. Submitted for the Google Gemini Arena challenge.",
    image: '',
    images: [],
    technologies: ['Google Gemini API'],
    tags: ['Game', 'AI character', 'Education'],
    liveUrl: '',
    githubUrl: '',
    featured: false,
    year: '2025',
    client: 'Google Gemini Arena (Developer)',
    duration: 'Dec 2025',
  },
  {
    id: 14,
    title: 'Interactive Portfolio',
    category: 'ui',
    description: 'Portfolio website with 3D particles, a magnetic cursor and smooth scrolling.',
    fullDescription:
      'An interactive portfolio submitted for the Google Gemini Arena challenge: 3D particle animation with GSAP and Three.js, a custom magnetic cursor, Lenis smooth scrolling and optimized asset loading.',
    image: '',
    images: [],
    technologies: ['GSAP', 'Three.js', 'Lenis'],
    tags: ['Animation', '3D', 'Performance'],
    liveUrl: 'https://arya-porto.vercel.app',
    githubUrl: '',
    featured: false,
    year: '2025',
    client: 'Google Gemini Arena (Frontend Developer)',
    duration: 'Dec 2025',
  },
];

// Portfolio Categories
export const portfolioCategories = [
  { id: 'all', label: 'All Projects' },
  { id: 'web', label: 'Web Development' },
  { id: 'ui', label: 'UI/UX Design' },
  { id: 'mobile', label: 'Mobile App' },
];

export default projects;
