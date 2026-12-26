// Fallback Experience — disalin dari CV. type: 'education' masuk kolom Education,
// selain itu masuk kolom Experience.
export const experienceTimeline = [
  {
    id: 1,
    year: '2024 - 2027',
    title: 'Universitas Dian Nuswantoro',
    role: 'Bachelor of Information Systems (In Progress)',
    type: 'education',
    description: 'Information Systems undergraduate in Semarang. GPA 3.53 as of semester 4, expected to graduate in 2027.',
    achievements: ['GPA 3.53 as of semester 4', 'Expected graduation: 2027'],
    technologies: ['ERP & Business Process Analysis', 'Business Analysis'],
    isCurrent: true,
  },
  {
    id: 2,
    year: 'Jan - Jul 2026',
    title: 'Cloud & AI Enablement Programs',
    role: 'Program Participant',
    type: 'work',
    description: 'Cloud and AI programs from Google and AWS.',
    achievements: [
      'Completed #JuaraVibeCoding with Google AI Studio (certified)',
      'JuaraGCP: Google Cloud Platform services and deployment practices',
      'AWS AI Academy: AWS cloud infrastructure and AI integration',
    ],
    technologies: ['Google AI Studio', 'Google Cloud', 'AWS'],
    isCurrent: false,
  },
  {
    id: 3,
    year: 'Jan - Mar 2026',
    title: 'Project & Event Management',
    role: 'Project Coordinator / Proposal Writer',
    type: 'work',
    description: 'Coordinated proposals and technical documentation for student innovation and business programs.',
    achievements: [
      'Authored a PKM research funding proposal that passed the university-level internal selection',
      'Completed the PKM and P2MW proposal-writing bootcamps and authored a P2MW business proposal',
      'Produced the technical documentation for RENLE to support handoff and maintenance',
    ],
    technologies: ['Proposal Writing', 'Technical Writing', 'Coordination'],
    isCurrent: false,
  },
  {
    id: 4,
    year: 'Dec 2025 - Jan 2026',
    title: 'Venture Ignition by Wadhwani Foundation',
    role: 'Selected Participant, Demo Day Showcase',
    type: 'work',
    description: 'A semester-long business incubation program.',
    achievements: [
      'Selected through a faculty-wide screening at the Faculty of Computer Science, UDINUS',
      'Developed a business prototype from concept to go-to-market assets, including a banner and a video ad',
      'Chosen among all incubated teams as a top business idea for the 3-day Demo Day',
    ],
    technologies: ['Prototyping', 'Go-to-Market', 'Pitching'],
    isCurrent: false,
  },
];

export default experienceTimeline;
