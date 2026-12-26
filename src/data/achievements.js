// Fallback Achievements — sertifikat yang tercantum di CV. Dipakai bila data
// certificates dari Supabase kosong; daftar lengkapnya diatur di Admin Panel.
const STORAGE = 'https://aeivkxuwmfgalaqrilan.supabase.co/storage/v1/object/public/certificates';

export const achievementsFallback = [
  {
    id: 1,
    title: 'Vibe Coding Study (#JuaraVibeCoding)',
    issuer: 'Google Developer Groups',
    date: 'May 2026',
    category: 'certification',
    credential_url: 'https://goo.gle/jvc-cert-verifier',
    image: `${STORAGE}/1788277597452_Arya_Winata_Certificate.pdf`,
  },
  {
    id: 2,
    title: 'Data Integration, Data Storage, & Data Migration',
    issuer: 'SkillUp and Coursera',
    date: 'Apr 2026',
    category: 'certification',
    credential_url: 'https://coursera.org/verify/6YE51QOYJ0B3',
    image: `${STORAGE}/1788277643995_Coursera_6YE51QOYJ0B3.pdf`,
  },
  {
    id: 3,
    title: 'Enterprise Systems',
    issuer: 'University of Minnesota and Coursera',
    date: 'Apr 2026',
    category: 'certification',
    credential_url: 'https://coursera.org/verify/ZZKLQ3DECLRI',
    image: `${STORAGE}/1788277690727_Coursera_ZZKLQ3DECLRI.pdf`,
  },
];

export default achievementsFallback;
