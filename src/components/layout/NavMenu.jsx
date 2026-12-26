import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { FaDownload, FaHeadset, FaMoon, FaSun, FaVolumeMute, FaVolumeUp } from 'react-icons/fa';
import { NAV_ITEMS } from '../../data/navigation';
import { scrollToId, getLenis } from '../../utils/smoothScroll';
import { ScrollTrigger } from '../../lib/motion';
import { playSound, setSound, useSound } from '../../lib/sound';
import { startTour } from '../../lib/voice';
import { useTheme } from '../../hooks/useTheme';
import { useSocialList } from '../../hooks/useSocialLinks';
import { useLoading } from '../../context/LoadingContext';
import { usePortfolioContext } from '../../context/PortfolioDataContext';
import ActionButton from '../fx/ActionButton';
import RollText from '../fx/RollText';
import './NavMenu.css';

const PHOTOS = [
  ['/images/gambar1.webp', '/images/Gemini_Generated_Image_2zmaum2zmaum2zma.webp'],
  ['/images/Gemini_Generated_Image_pdazn8pdazn8pdaz.webp', '/images/Gemini_Generated_Image_15glm215glm215gl.webp'],
];

/**
 * Navbar + menu layar penuh. Urutan menu dari NAV_ITEMS, sosial dari Supabase.
 * Baris nama depan terlipat setelah scroll; warnanya ikut tone section
 * (lib/tone.js) dan selalu terang di atas section gelap.
 */
const NavMenu = () => {
  const [open, setOpen] = useState(false);
  const headerRef = useRef(null);
  const menuRef = useRef(null);
  const { isLoaded } = useLoading();
  const { theme, toggleTheme } = useTheme();
  const sound = useSound();
  const { personalInfo } = usePortfolioContext();
  const socials = useSocialList();
  const [firstName, ...lastName] = personalInfo.name.split(' ');

  useEffect(() => {
    const trigger = ScrollTrigger.create({
      start: 60,
      end: 99999, // bukan 'max': di ujung halaman 'max' sudah tidak aktif
      toggleClass: { targets: headerRef.current, className: 'is-scrolled' },
    });
    return () => trigger.kill();
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    const page = document.querySelectorAll('main, footer, .radio');
    const burger = headerRef.current.querySelector('.nav-burger');
    const onKey = (e) => e.key === 'Escape' && setOpen(false);

    page.forEach((el) => (el.inert = true));
    getLenis()?.stop();
    window.addEventListener('keydown', onKey);
    menuRef.current.querySelector('a').focus({ preventScroll: true });

    return () => {
      page.forEach((el) => (el.inert = false));
      getLenis()?.start();
      window.removeEventListener('keydown', onKey);
      burger.focus({ preventScroll: true });
    };
  }, [open]);

  const go = (e, id) => {
    e.preventDefault();
    setOpen(false);
    // Tunggu cleanup di atas menyalakan Lenis lagi sebelum scroll.
    requestAnimationFrame(() => scrollToId(id));
  };

  const tour = () => {
    flushSync(() => setOpen(false)); // cleanup di atas mengembalikan fokus dulu, baru kartunya mengambil alih
    startTour();
    document.querySelector('.radio-mover')?.focus({ preventScroll: true }); // tur yang tadinya dijeda
  };

  const toggleSound = async () => {
    await setSound(!sound);
    playSound('switch');
  };

  // Tampil di navbar (desktop) atau di dalam menu (HP).
  const tools = (place) => (
    <>
      <button
        type="button"
        onClick={toggleSound}
        className={`race-btn race-btn--line race-btn--square ${place}-tool`}
        aria-label="Sound"
        aria-pressed={sound}
        data-sound=""
      >
        {sound ? <FaVolumeUp className="w-4 h-4" /> : <FaVolumeMute className="w-4 h-4" />}
      </button>
      <button
        type="button"
        onClick={toggleTheme}
        className={`race-btn race-btn--line race-btn--square ${place}-tool ${place}-theme`}
        aria-label={theme === 'dark' ? 'Use light theme' : 'Use dark theme'}
        data-sound="switch"
      >
        {theme === 'dark' ? <FaSun className="w-4 h-4" /> : <FaMoon className="w-4 h-4" />}
      </button>
    </>
  );

  return (
    <>
      <header ref={headerRef} className={`nav toned ${isLoaded ? 'is-in' : ''} ${open ? 'is-open' : ''}`}>
        <a href="#home" onClick={(e) => go(e, 'home')} className="nav-brand" aria-label={`${personalInfo.name}, home`}>
          <span className="nav-first">
            <span className="serif">{firstName}</span>
          </span>
          <span className="nav-last">{lastName.join(' ')}</span>
        </a>

        <img src="/logo-aw.svg" alt="" className="nav-logo" />

        <div className="nav-actions">
          {personalInfo.cv_url &&
            ['Download CV', 'CV'].map((text, i) => (
              <ActionButton
                key={text}
                variant="cv"
                href={personalInfo.cv_url}
                external
                label="Download CV"
                icon={<FaDownload className="w-3.5 h-3.5" />}
                className={i ? 'nav-cv-short' : 'nav-cv-full'}
              >
                {text}
              </ActionButton>
            ))}
          {tools('nav')}
          <button
            type="button"
            className="race-btn race-btn--line race-btn--square nav-burger"
            aria-expanded={open}
            aria-controls="site-menu"
            aria-label={open ? 'Close menu' : 'Open menu'}
            data-sound="whoosh"
            onClick={() => setOpen((value) => !value)}
          >
            <span />
            <span />
          </button>
        </div>
      </header>

      <div id="site-menu" ref={menuRef} className={`menu ink ${open ? 'is-open' : ''}`} {...(open ? {} : { inert: '' })}>
        {PHOTOS.map((column, side) => (
          <div key={column[0]} className={`menu-photos menu-photos--${side ? 'right' : 'left'}`} aria-hidden="true">
            {column.map((src) => (
              <img key={src} src={src} alt="" loading="lazy" />
            ))}
          </div>
        ))}

        <nav className="menu-links" aria-label="Main">
          {NAV_ITEMS.map(({ id, num, label }, i) => (
            <a key={id} href={`#${id}`} onClick={(e) => go(e, id)} className="menu-link" style={{ '--n': i }}>
              <span className="label">{num}</span>
              <span className="impact">
                <RollText>{label}</RollText>
              </span>
            </a>
          ))}
        </nav>

        <div className="menu-foot">
          <div className="menu-socials">
            {socials.map(({ key, label, href }) => (
              <a key={key} href={href} target="_blank" rel="noopener noreferrer" className="label">
                <RollText>{label}</RollText>
              </a>
            ))}
          </div>
          <a href={`mailto:${personalInfo.email}`} className="label">
            <RollText>{personalInfo.email}</RollText>
          </a>
          <button type="button" className="label menu-radio" data-sound="" onClick={tour}>
            <FaHeadset className="w-4 h-4" />
            <RollText>Team radio tour</RollText>
          </button>
          <div className="menu-tools">{tools('menu')}</div>
        </div>
      </div>
    </>
  );
};

export default NavMenu;
