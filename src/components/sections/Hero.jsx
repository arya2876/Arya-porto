import { useEffect, useRef } from 'react';
import { FaCode, FaHeadset } from 'react-icons/fa';
import { heroRows } from '../../data/story';
import { SIGNATURE } from '../../lib/strokes';
import { drawStrokes, gsap, useMotion } from '../../lib/motion';
import { setTone } from '../../lib/tone';
import { startTour } from '../../lib/voice';
import { scrollToId } from '../../utils/smoothScroll';
import { usePortfolioContext } from '../../context/PortfolioDataContext';
import { useSocialList } from '../../hooks/useSocialLinks';
import { useLoading } from '../../context/LoadingContext';
import CatPawButton from '../ui/CatPawButton';
import ActionButton from '../fx/ActionButton';
import HelmetReveal from '../fx/HelmetReveal';
import Magnetic from '../fx/Magnetic';
import NotchedFrame from '../fx/NotchedFrame';
import Strokes from '../fx/Strokes';
import './Hero.css';

// Posisi kepala di foto (1284 x 2046), sebagai bagian dari tinggi foto.
const FACE_RATIO = 2046 / 1284;
const HEAD_CENTER = 0.186;
const HEAD_HEIGHT = 0.26;

/**
 * Hero: potret besar dengan helm yang tersingkap kursor. Saat scroll, potret
 * mengecil menjadi kartu duotone, dua baris teks melintas di belakangnya, lalu
 * tanda tangan tergambar di atasnya.
 */
const Hero = () => {
  const trackRef = useRef(null);
  const portraitRef = useRef(null);
  const signRef = useRef(null);
  const scrollRef = useRef(null);
  const { personalInfo } = usePortfolioContext();
  const { isLoading, isLoaded } = useLoading();
  const socials = useSocialList();

  useMotion(trackRef, ({ desktop }) => {
    const track = trackRef.current;
    const find = gsap.utils.selector(track);
    const stage = find('.hero-stage')[0];
    const portrait = find('.hero-portrait')[0];

    const card = () => {
      const width = stage.clientWidth * (desktop ? 0.33 : 0.74);
      return { width, height: width * (desktop ? 0.65 : 0.92) };
    };
    const clip = () => {
      const { width, height } = card();
      const y = (stage.clientHeight - height) / 2;
      const x = (stage.clientWidth - width) / 2;
      return `inset(${y}px ${x}px ${y}px ${x}px round 8px)`;
    };
    const photoHeight = () => portrait.offsetWidth * FACE_RATIO;
    const scale = () => (card().height * 0.9) / (photoHeight() * HEAD_HEIGHT);
    const drop = () => stage.clientHeight / 2 - (portrait.offsetTop + photoHeight() * HEAD_CENTER) + card().height * 0.04;

    gsap.set(portrait, { transformOrigin: () => `50% ${photoHeight() * HEAD_CENTER}px` });

    // Panjang timeline = 1 = seluruh perjalanan hero sampai keluar layar.
    // Panggung berhenti menempel di ~0.62 (260svh - 100svh dari 260svh).
    scrollRef.current = gsap
      .timeline({
        defaults: { ease: 'none' },
        scrollTrigger: {
          trigger: track,
          start: 'top top',
          end: 'bottom top',
          scrub: true,
          invalidateOnRefresh: true,
          onUpdate: (self) => self.isActive && setTone(self.progress > 0.11 ? 'deep' : 'base'),
        },
      })
      .fromTo('.hero-frame', { clipPath: 'inset(0px 0px 0px 0px round 0px)' }, { clipPath: clip, duration: 0.3, ease: 'power1.inOut' }, 0)
      .to(portrait, { scale, y: drop, duration: 0.3, ease: 'power1.inOut' }, 0)
      .to('.hero-ui', { autoAlpha: 0, y: 40, duration: 0.07 }, 0)
      .to('.hero-backdrop', { opacity: 1, duration: 0.1 }, 0.03)
      .to(
        { gray: 0 },
        {
          gray: 1,
          duration: 0.18,
          onUpdate() {
            portraitRef.current?.setGray(this.targets()[0].gray);
          },
        },
        0.12
      )
      .fromTo('.hero-row:first-child', { x: () => stage.clientWidth }, { x: (i, el) => stage.clientWidth * 0.3 - el.offsetWidth, duration: 0.9 }, 0.1)
      .fromTo('.hero-row:last-child', { x: (i, el) => -el.offsetWidth }, { x: () => -stage.clientWidth * 0.3, duration: 0.9 }, 0.1)
      .add(drawStrokes(signRef.current, { duration: 0.28 }), 0.3)
      .set({}, {}, 1);
  }, []);

  // Browser butuh ±0,5 detik saat efek scroll ini digambar pertama kali. Gambar
  // dulu di balik layar loading, supaya scroll pertama tidak tersendat.
  useEffect(() => {
    const timeline = scrollRef.current;
    if (!isLoading || !timeline) return undefined;
    const settle = () => timeline.progress(timeline.scrollTrigger?.progress ?? 0);
    const warmUp = gsap.timeline({ delay: 0.4 });
    [0.07, 0.17, 0.29].forEach((progress, i) => warmUp.call(() => timeline.progress(progress), null, i * 0.25));
    warmUp.call(settle, null, 0.75);
    return () => {
      warmUp.kill();
      settle();
    };
  }, [isLoading]);

  return (
    <section id="home" ref={trackRef} className={`hero ${isLoaded ? 'is-in' : ''}`}>
      <h1 className="sr-only">
        {personalInfo.name}, {personalInfo.primaryRole}
      </h1>

      <div className="hero-stage">
        <div className="hero-rows tone-deep" aria-hidden="true">
          {heroRows.map((row) => (
            <div key={row} className="hero-row">
              {[0, 1, 2].map((copy) => (
                <span key={copy}>{row}</span>
              ))}
            </div>
          ))}
        </div>

        <div className="hero-frame">
          <div className="hero-backdrop" />
          <div className="hero-portrait">
            <HelmetReveal ref={portraitRef} alt={`Illustration of ${personalInfo.name} in a red racing suit`} />
          </div>
        </div>

        <Strokes ref={signRef} shape={SIGNATURE} className="hero-sign tone-deep" />

        <div className="hero-ui">
          <NotchedFrame
            flip
            notch={(width) => ({ notchW: width * 0.72, notchH: 30, slant: 20, r: 9 })}
            className="hero-card"
            label={<span className="label">{personalInfo.status}</span>}
          >
            <div className="hero-card-body">
              <FaCode className="w-6 h-6" />
              <span className="label">{personalInfo.primaryRole}</span>
              <span className="hero-card-rule" />
              <span className="label">
                Information Systems
                <br />
                UDINUS Semarang
              </span>
            </div>
          </NotchedFrame>

          <div className="hero-contact">
            <ActionButton variant="line" icon={<FaHeadset className="w-4 h-4" />} data-sound="" className="hero-radio" onClick={startTour}>
              Team radio tour
            </ActionButton>
            <Magnetic>
              <CatPawButton onClick={() => scrollToId('contact')} className="race-btn race-btn--line hero-cat">
                Contact
              </CatPawButton>
            </Magnetic>
            <ul className="hero-socials">
              {socials.map(({ key, label, icon: Icon, href }) => (
                <li key={key}>
                  <a href={href} target="_blank" rel="noopener noreferrer" aria-label={label} className="race-btn race-btn--line race-btn--square">
                    <Icon className="w-4 h-4" />
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
};

export default Hero;
