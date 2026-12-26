/**
 * useSocialLinks — single hook untuk social links dari Supabase/context.
 *
 * Urutan prioritas:
 * 1. Data dari Supabase (via PortfolioDataContext → socialLinks object)
 * 2. Fallback ke personalInfo.socialLinks (data/personalInfo.js)
 *
 * Return: object { instagram, tiktok, linkedin, github, ... }
 * Setiap key hanya ada jika URL-nya valid (bukan '#' atau kosong).
 */
import {
    FaInstagram, FaTiktok, FaLinkedin, FaGithub, FaYoutube, FaTwitter, FaDribbble, FaBehance, FaLink,
} from 'react-icons/fa';
import { usePortfolioContext } from '../context/PortfolioDataContext';
import { socialLinks as staticSocialLinks } from '../data/personalInfo';

export function useSocialLinks() {
    const { socialLinks: contextSocial } = usePortfolioContext();

    // Gabungkan: context menang, fallback ke static
    const merged = {
        ...staticSocialLinks,       // static fallback
        ...(contextSocial || {}),   // override dengan data dari Supabase
    };

    // Filter: buang yang kosong atau '#'
    const clean = {};
    Object.entries(merged).forEach(([platform, url]) => {
        if (url && url !== '#' && url.trim() !== '') {
            clean[platform] = url;
        }
    });

    return clean;
}

const PLATFORMS = {
    instagram: ['Instagram', FaInstagram],
    tiktok: ['TikTok', FaTiktok],
    linkedin: ['LinkedIn', FaLinkedin],
    github: ['GitHub', FaGithub],
    youtube: ['YouTube', FaYoutube],
    twitter: ['Twitter', FaTwitter],
    dribbble: ['Dribbble', FaDribbble],
    behance: ['Behance', FaBehance],
};

/** Daftar siap render: [{ key, label, icon, href }], urut seperti PLATFORMS. */
export function useSocialList() {
    const links = useSocialLinks();
    const order = Object.keys(PLATFORMS);
    return Object.keys(links)
        .sort((a, b) => (order.indexOf(a) + 1 || 99) - (order.indexOf(b) + 1 || 99))
        .map((key) => {
            const [label, icon] = PLATFORMS[key] || [key, FaLink];
            return { key, label, icon, href: links[key] };
        });
}

/** Helper: ambil satu platform, kembalikan url atau '#' */
export function useSocialUrl(platform) {
    const links = useSocialLinks();
    return links[platform] || '#';
}

export default useSocialLinks;
