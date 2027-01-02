import { createContext, useContext, useState, useEffect } from 'react';

// Static fallback data (from original constants & data files)
import { personalInfo, statistics, socialLinks, skills, techStack, aboutJourney } from '../data/personalInfo';
import { experienceTimeline } from '../data/experience';
import { projects, portfolioCategories } from '../data/projects';
import { services } from '../data/services';
import { testimonials } from '../data/testimonials';
import { workingProcess } from '../data/workingProcess';
import { achievementsFallback } from '../data/achievements';
import { site as defaultSite } from '../data/site';

const PATIENCE = 6000; // ms menunggu API, lalu situs tampil dengan data bawaannya
const get = async (path) => {
    const res = await fetch(`/api/${path}`, { signal: AbortSignal.timeout(PATIENCE) });
    if (!res.ok) throw new Error(`/api/${path}: ${res.status}`);
    return res.json();
};

const defaultData = {
    personalInfo,
    statistics,
    socialLinks,
    skills,
    techStack,
    aboutJourney,
    experience: experienceTimeline,
    projects,
    portfolioCategories,
    services,
    testimonials,
    workingProcess,
    certificates: achievementsFallback,
    ...defaultSite,
    loaded: false,
};

const PortfolioDataContext = createContext(defaultData);

/* ---- Samakan bentuk data Supabase (snake_case) dengan data statis --------- */

/** "coursera.org/x " -> "https://coursera.org/x"; kosong tetap ''. */
const cleanUrl = (url) => {
    const trimmed = (url || '').trim();
    if (!trimmed || trimmed === '#' || /^(https?:|mailto:|\/)/i.test(trimmed)) return trimmed;
    return `https://${trimmed}`;
};

const toExperience = (row) => ({
    ...row,
    isCurrent: row.isCurrent ?? row.is_current ?? false,
    achievements: row.achievements || [],
    technologies: row.technologies || [],
});

const toService = (row) => ({
    ...row,
    deliveryTime: row.deliveryTime || row.delivery_time || '',
    features: row.features || [],
    technologies: row.technologies || [],
});

const toProject = (row) => ({
    ...row,
    fullDescription: row.fullDescription || row.full_description || '',
    liveUrl: cleanUrl(row.liveUrl || row.live_url),
    githubUrl: cleanUrl(row.githubUrl || row.github_url),
    images: row.images || [],
    technologies: row.technologies || [],
    tags: row.tags || [],
});

const toCertificate = (row) => ({ ...row, credential_url: cleanUrl(row.credential_url) });

/** Rekaman yang belum dibuat tersimpan sebagai alamat kosong: buang, supaya tombolnya tidak muncul. */
const toMedia = ({ voice = {}, app, ...media }) => {
    const recorded = Object.entries(voice).filter(([, src]) => src);
    return { ...media, app: app && { ...app, link: cleanUrl(app.link) }, voice: recorded.length ? Object.fromEntries(recorded) : undefined };
};

/** Kategori di DB memakai `slug` dan sudah memuat 'all'; id angkanya diabaikan. */
const toCategories = (rows) => [
    { id: 'all', label: 'All Projects' },
    ...rows.map((row) => ({ id: row.slug, label: row.label })).filter((c) => c.id && c.id !== 'all'),
];

/** Admin panel menyimpan bio sebagai satu teks berbaris; pecah jadi per kalimat/baris. */
const toParagraphs = (value) =>
    [value].flat().filter(Boolean).flatMap((text) => text.split('\n')).map((text) => text.trim()).filter(Boolean);

/**
 * Transform API response to match the format expected by components
 */
function transformAllData(apiData, staticData) {
    // personal-info?type=all returns { personalInfo, statistics, socialLinks, skills, techStack }
    const info = apiData.personalInfo || {};

    // Convert social links from array to object format
    const socialObj = {};
    (apiData.socialLinks || []).forEach(link => {
        socialObj[link.platform] = cleanUrl(link.url);
    });

    const paragraphs = toParagraphs(info.about_paragraphs);

    return {
        personalInfo: {
            ...staticData.personalInfo,
            name: info.name || staticData.personalInfo.name,
            roles: info.roles || staticData.personalInfo.roles,
            primaryRole: info.primary_role || staticData.personalInfo.primaryRole,
            tagline: info.tagline || staticData.personalInfo.tagline,
            description: info.description || staticData.personalInfo.description,
            profileImage: info.profile_image || staticData.personalInfo.profileImage,
            profileImageFallback: info.profile_image_fallback || staticData.personalInfo.profileImageFallback,
            status: info.status || staticData.personalInfo.status,
            email: info.email || staticData.personalInfo.email,
            phone: info.phone || staticData.personalInfo.phone,
            location: info.location || staticData.personalInfo.location,
            cv_url: info.cv_url || staticData.personalInfo.cv_url,
        },
        statistics: (apiData.statistics || []).map(s => ({
            value: parseInt(s.value),
            suffix: s.suffix,
            label: s.label,
        })),
        socialLinks: socialObj,
        skills: (apiData.skills || []).map(s => ({
            name: s.name,
            level: parseInt(s.level),
            category: s.category,
        })),
        techStack: (apiData.techStack || []).map(t => t.name),
        aboutJourney: {
            paragraphs: paragraphs.length ? paragraphs : staticData.aboutJourney.paragraphs,
        },
    };
}

export function PortfolioDataProvider({ children }) {
    const [data, setData] = useState(defaultData);

    useEffect(() => {
        async function fetchAll() {
            try {
                const results = await Promise.allSettled([
                    get('personal-info?type=all'),
                    get('experience'),
                    get('projects'),
                    get('services'),
                    get('certificates'),
                    get('projects?type=categories'),
                    get('site'),
                ]);

                const [allPersonal, exp, proj, svc, cert, cats, saved] = results.map(
                    r => r.status === 'fulfilled' ? r.value : null
                );

                const transformed = allPersonal ? transformAllData(allPersonal, defaultData) : {};

                setData({
                    ...defaultData,
                    ...saved, // isi dari dashboard admin, lihat data/site.js
                    ...(saved && { projectMedia: Object.fromEntries(Object.entries(saved.projectMedia).map(([id, media]) => [id, toMedia(media)])) }),
                    personalInfo: transformed.personalInfo || defaultData.personalInfo,
                    statistics: transformed.statistics?.length ? transformed.statistics : defaultData.statistics,
                    socialLinks: Object.keys(transformed.socialLinks || {}).length ? transformed.socialLinks : defaultData.socialLinks,
                    skills: transformed.skills?.length ? transformed.skills : defaultData.skills,
                    techStack: transformed.techStack?.length ? transformed.techStack : defaultData.techStack,
                    aboutJourney: transformed.aboutJourney || defaultData.aboutJourney,
                    experience: exp?.length ? exp.map(toExperience) : defaultData.experience,
                    projects: proj?.length ? proj.map(toProject) : defaultData.projects,
                    portfolioCategories: cats?.length ? toCategories(cats) : defaultData.portfolioCategories,
                    services: svc?.length ? svc.map(toService) : defaultData.services,
                    certificates: cert?.length ? cert.map(toCertificate) : defaultData.certificates,
                    loaded: true,
                });
            } catch (err) {
                console.warn('[Portfolio] API unavailable, using static data:', err.message);
                setData({ ...defaultData, loaded: true });
            }
        }
        fetchAll();
    }, []);

    return (
        <PortfolioDataContext.Provider value={data}>
            {children}
        </PortfolioDataContext.Provider>
    );
}

/**
 * Hook to access portfolio data from the API (with static fallback)
 */
export function usePortfolioContext() {
    return useContext(PortfolioDataContext);
}

export default PortfolioDataContext;
