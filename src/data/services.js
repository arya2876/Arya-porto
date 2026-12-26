// Fallback What I Do. `icon` = nama ikon react-icons, sama seperti kolom di Supabase
// (daftar yang dikenali ada di sections/Services.jsx).
export const services = [
  {
    id: 1,
    number: '01',
    icon: 'FaCode',
    title: 'Web Development',
    description: 'Full-stack web applications, from a responsive interface to the database and cloud deployment.',
    features: ['Responsive design', 'Booking & transaction flows', 'Dashboards & reporting', 'Database design', 'Cloud deployment', 'Performance optimization'],
    technologies: ['Next.js', 'React', 'Tailwind CSS', 'PHP', 'MongoDB', 'MySQL'],
    pricing: 'Custom Quote',
    deliveryTime: '2-4 weeks',
  },
  {
    id: 2,
    number: '02',
    icon: 'FaMobile',
    title: 'Mobile Development',
    description: 'Cross-platform mobile apps with one codebase for Android and iOS.',
    features: ['Cross-platform', 'Mobile-first interface', 'Habit & screen-time tracking', 'App-usage blocking'],
    technologies: ['React Native', 'Expo'],
    pricing: 'Custom Quote',
    deliveryTime: '4-8 weeks',
  },
  {
    id: 3,
    number: '03',
    icon: 'FaPalette',
    title: 'UI/UX Design',
    description: 'Interfaces that are clear to use and carry motion with a purpose.',
    features: ['Wireframing', 'Prototyping', 'Visual design', 'Interaction & motion'],
    technologies: ['Figma', 'GSAP', 'Three.js'],
    pricing: 'Custom Quote',
    deliveryTime: '1-3 weeks',
  },
  {
    id: 4,
    number: '04',
    icon: 'FaRobot',
    title: 'AI Integration',
    description: 'Products with AI built in, like a game character that answers in real time.',
    features: ['Gemini API integration', 'Interactive AI characters', 'AI-assisted development'],
    technologies: ['Gemini API', 'Claude AI', 'Google AI Studio'],
    pricing: 'Custom Quote',
    deliveryTime: 'Depends on scope',
  },
];

export default services;
