import { useRef } from 'react';
import { FaArrowUp } from 'react-icons/fa';
import { NAV_ITEMS } from '../../data/navigation';
import { footerLine, portrait } from '../../data/story';
import { SIGNATURE } from '../../lib/strokes';
import { panelPath } from '../../lib/shapes';
import { gsap, useMotion } from '../../lib/motion';
import { useNavOnDark } from '../../lib/tone';
import { scrollToId, scrollToTop } from '../../utils/smoothScroll';
import { useElementSize } from '../../hooks/useElementSize';
import { useSocialList } from '../../hooks/useSocialLinks';
import { usePortfolioContext } from '../../context/PortfolioDataContext';
import SkillsLoop from '../ui/SkillsLoop';
import ActionButton from '../fx/ActionButton';
import ContourCanvas from '../fx/ContourCanvas';
import RollText from '../fx/RollText';
import Strokes from '../fx/Strokes';
import Wipe from '../fx/Wipe';
import './Footer.css';

const tabHeight = (width) => Math.max(width * 0.026, 20);

const shape = (width, height) =>
  panelPath(width, height, {
    tabW: Math.max(width * 0.15, 96),
    tabH: tabHeight(width),
    footW: Math.max(width * 0.26, 210),
    footH: Math.max(width * 0.03, 44),
    slant: Math.max(width * 0.035, 22),
    r: Math.max(width * 0.022, 18),
  });

/** Panel gelap bertakik di atas cahaya aksen; potret berhelm naik dari bawah. */
const Footer = () => {
  const ref = useRef(null);
  const panelRef = useRef(null);
  const { width, height } = useElementSize(panelRef);
  const { personalInfo } = usePortfolioContext();
  const socials = useSocialList();
  useNavOnDark(panelRef, tabHeight);

  useMotion(ref, () => {
    gsap.fromTo(
      '.footer-portrait',
      { yPercent: 55 },
      { yPercent: 0, ease: 'none', scrollTrigger: { trigger: panelRef.current, start: 'top 60%', end: 'bottom bottom', scrub: true } }
    );
  }, []);

  const go = (e, id) => {
    e.preventDefault();
    scrollToId(id);
  };

  return (
    <footer ref={ref} className="footer">
      <div ref={panelRef} className="footer-panel ink" style={width ? { clipPath: `path("${shape(width, height)}")` } : undefined}>
        <ContourCanvas />
        <div className="footer-head">
          <Strokes auto delay={0.9} shape={SIGNATURE} className="footer-sign" />
          <Wipe className="impact impact--xl" align="center" text={footerLine} />
        </div>

        <nav className="footer-column footer-column--left" aria-label="Footer">
          <span className="label">Pages</span>
          {NAV_ITEMS.map(({ id, label }) => (
            <a key={id} href={`#${id}`} onClick={(e) => go(e, id)}>
              <RollText>{label}</RollText>
            </a>
          ))}
        </nav>
        <div className="footer-column footer-column--right">
          <span className="label">Follow on</span>
          {socials.map(({ key, label, href }) => (
            <a key={key} href={href} target="_blank" rel="noopener noreferrer">
              <RollText>{label}</RollText>
            </a>
          ))}
        </div>

        <div className="footer-logos" aria-hidden="true" {...{ inert: '' }}>
          <SkillsLoop rows={[1]} />
        </div>
        <img src={portrait.helmet} alt="" loading="lazy" className="footer-portrait" />
        <ActionButton href={`mailto:${personalInfo.email}`} className="footer-cta">
          Start a project
        </ActionButton>
      </div>

      <div className="footer-legal label">
        <span>
          © {new Date().getFullYear()} {personalInfo.name}. All rights reserved
        </span>
        <button type="button" onClick={scrollToTop}>
          <RollText>Back to top</RollText>
          <FaArrowUp className="w-3 h-3" />
        </button>
      </div>
    </footer>
  );
};

export default Footer;
