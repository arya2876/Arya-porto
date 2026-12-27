import { useRef } from 'react';
import { SIGNATURE, SKILLS_WORD } from '../../lib/strokes';
import { gsap, useMotion } from '../../lib/motion';
import { soundOnCross } from '../../lib/sound';
import { setTone, useTone } from '../../lib/tone';
import { usePortfolioContext } from '../../context/PortfolioDataContext';
import SkillsLoop from '../ui/SkillsLoop';
import Strokes from '../fx/Strokes';
import Wipe from '../fx/Wipe';
import './About.css';

/** Pernyataan besar yang dibuka baris demi baris. */
const Statement = () => {
  const ref = useRef(null);
  const { personalInfo, texts } = usePortfolioContext();
  useTone(ref, 'deep');

  return (
    <div ref={ref} className="statement shell tone-deep">
      <img src="/logo-aw.svg" alt="" className="statement-mark" />
      <Wipe className="label" align="center" text={`${personalInfo.status}, ${personalInfo.location}`} />
      <Wipe as="h2" className="impact impact--xl" align="center" color="var(--hot)" text={texts.statement} />
    </div>
  );
};

/** Foto berbingkai: gambarnya sedikit lebih lebar supaya bisa bergeser (parallax). */
const Shot = ({ photo, name, duo = false, children }) => (
  <figure className={`shot shot--${name} ${duo ? 'shot--duo' : ''}`}>
    <Wipe as="figcaption" className="label" text={photo.caption} />
    <div className="shot-frame">
      <div className="shot-shift">
        <img src={photo.src} alt="" loading="lazy" style={{ objectPosition: photo.focus, transformOrigin: photo.focus, scale: `${photo.zoom}` }} />
      </div>
    </div>
    {children}
  </figure>
);

const Callout = ({ text, slot }) =>
  text ? (
    <div className={`callout callout--${slot}`}>
      <Wipe className="serif" text={text} />
      <Strokes auto delay={0.6} shape={SIGNATURE} className="callout-sign" />
    </div>
  ) : null;

/**
 * Galeri yang bergeser ke samping selama halaman di-scroll ke bawah, sementara
 * latarnya berubah dari gelap ke terang. Di layar kecil: tumpukan vertikal.
 */
const Journey = () => {
  const ref = useRef(null);
  const { aboutJourney, projects, gallery, portrait, texts } = usePortfolioContext();
  const [first, second, third, ...rest] = aboutJourney.paragraphs;
  const showcase = projects.find((project) => project.image);
  const photo = (name) => ({ ...gallery[name], src: gallery[name].src || portrait[name] });

  useMotion(ref, ({ desktop }) => {
    const track = ref.current;
    const rail = track.querySelector('.journey-rail');
    const timeline = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: {
        trigger: track,
        start: desktop ? 'top top' : 'top bottom',
        end: desktop ? 'bottom bottom' : 'bottom top',
        scrub: true,
        invalidateOnRefresh: true,
        onUpdate: (self) => self.isActive && setTone(self.progress > 0.4 ? 'base' : 'deep'),
      },
    });

    if (desktop) timeline.to(rail, { x: () => window.innerWidth - rail.offsetWidth }, 0);
    timeline.fromTo('.shot-shift', { xPercent: desktop ? -12 : 0, yPercent: desktop ? 0 : -8 }, { xPercent: 0, yPercent: 0 }, 0);
    return soundOnCross(track.querySelectorAll('.shot-frame'), 'shutter', { vertical: !desktop });
  }, []);

  return (
    <div ref={ref} className="journey toned">
      <div className="journey-stage">
        <div className="journey-rail">
          <Shot name="student" photo={photo('student')} />
          <Shot name="semarang" photo={photo('semarang')} duo />
          <Callout slot="1" text={first} />
          <Shot name="developer" photo={photo('developer')} />
          <Shot name="face" photo={photo('face')} duo />
          <Shot name="helmet" photo={photo('helmet')}>
            <div className="shot-stat">
              <span className="impact">{texts.statValue}</span>
              <span className="label">{texts.statLabel}</span>
            </div>
          </Shot>
          <Callout slot="2" text={second} />
          <Shot name="suit" photo={photo('suit')} />
          <Callout slot="3" text={third} />
          {showcase && (
            <Shot name="work" photo={{ src: showcase.image, caption: showcase.title, focus: '50% 0%', zoom: 1 }} />
          )}
          <Callout slot="4" text={rest.join(' ')} />
        </div>
      </div>
    </div>
  );
};

/** Tulisan tangan raksasa "Skills" di belakang logo yang berjalan. */
const Skills = () => {
  const ref = useRef(null);
  const { texts } = usePortfolioContext();
  useTone(ref, 'base');

  return (
    <div ref={ref} className="skills">
      <Strokes auto duration={2.6} shape={SKILLS_WORD} className="skills-word" />
      <div className="shell skills-head">
        <Wipe as="h2" className="impact" text={texts.skillsTitle} />
        <Wipe className="lead" text={texts.skillsIntro} />
      </div>
      <SkillsLoop />
    </div>
  );
};

/** About Section: pernyataan, galeri perjalanan, lalu skill. */
const About = () => (
  <>
    <Statement />
    <Journey />
    <Skills />
  </>
);

export default About;
