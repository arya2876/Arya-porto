import { useRef, useState } from 'react';
import { portrait } from '../../data/story';
import { SWOOSH } from '../../lib/strokes';
import { gsap, useMotion, prefersReducedMotion } from '../../lib/motion';
import { playSound } from '../../lib/sound';
import { useTone } from '../../lib/tone';
import { getLenis } from '../../utils/smoothScroll';
import { usePortfolioContext } from '../../context/PortfolioDataContext';
import ActionButton from '../fx/ActionButton';
import Arrow from '../fx/Arrow';
import Strokes from '../fx/Strokes';
import Wipe from '../fx/Wipe';
import './Experience.css';

const TYPE_LABELS = { education: 'Education', work: 'Work', project: 'Project', certification: 'Certification' };

const COLUMNS = [
  {
    side: 'left',
    title: 'Work\n*Experience*',
    text: 'Programs, projects and teamwork, helmet on.',
    match: (item) => item.type !== 'education',
  },
  {
    side: 'right',
    title: 'Formal\n*Education*',
    text: 'Information Systems at UDINUS, helmet off.',
    match: (item) => item.type === 'education',
  },
];

/** Satu potret, separuh helm separuh wajah, yang terbelah ke dua sisi layar. */
const Split = ({ onPick }) => {
  const ref = useRef(null);
  const [apart, setApart] = useState(prefersReducedMotion);

  useMotion(ref, ({ desktop }) => {
    const track = ref.current;
    const find = gsap.utils.selector(track);
    const [helmet] = find('.split-half--left');
    const [face] = find('.split-half--right');
    const [columns] = find('.split-columns');
    const state = { p: 0 };
    let split = false;

    const apply = () => {
      const half = helmet.offsetWidth / 2;
      const x = state.p * track.clientWidth * (desktop ? 0.45 : 0.5);
      // Tiap sisi mula-mula hanya separuh, lalu terbuka penuh selama menjauh.
      const hidden = Math.max(0, half - x);
      helmet.style.transform = `translate3d(${-x}px, 0, 0)`;
      helmet.style.clipPath = `inset(0 ${hidden}px 0 0)`;
      face.style.transform = `translate3d(${x}px, 0, 0)`;
      face.style.clipPath = `inset(0 0 0 ${hidden}px)`;
      columns.style.opacity = gsap.utils.clamp(0, 1, state.p * 4 - 1.6);
      setApart((was) => was || state.p > 0.55);
      if (split !== (state.p > 0.06)) {
        split = !split;
        playSound('whoosh', { pitch: split ? 0 : -4 });
      }
    };

    gsap.to(state, {
      p: 1,
      ease: 'power1.inOut',
      onUpdate: apply,
      scrollTrigger: {
        trigger: track,
        start: 'top top',
        end: () => `+=${track.offsetHeight - window.innerHeight * 1.35}`,
        scrub: true,
        invalidateOnRefresh: true,
        onRefresh: apply,
      },
    });
  }, []);

  return (
    <div ref={ref} className="split">
      <div className="split-stage">
        <div className="split-columns">
          {COLUMNS.map(({ side, title, text, match }) => (
            <div key={side} className={`split-column split-column--${side}`}>
              <div className="split-title">
                <Strokes auto play={apart} delay={0.9} duration={0.7} shape={SWOOSH} className="split-swoosh" />
                <Wipe as="h2" className="impact" text={title} play={apart} align={side} from={side === 'left' ? 'right' : 'left'} />
              </div>
              <Wipe className="split-text" text={text} play={apart} align={side} from={side === 'left' ? 'right' : 'left'} delay={0.25} />
              <ActionButton label={`Show ${title.replace(/[*\n]/g, ' ')}`} onClick={() => onPick(match)} />
            </div>
          ))}
        </div>
        <div className="split-portraits">
          <img src={portrait.helmet} alt="" className="split-half split-half--left" />
          <img src={portrait.face} alt="" className="split-half split-half--right" />
        </div>
      </div>
    </div>
  );
};

const Row = ({ item, open, onToggle }) => {
  const bodyId = `experience-${item.id}`;
  return (
    <div className={`row ${open ? 'is-open' : ''}`} data-row={item.id}>
      <button type="button" className="row-head" aria-expanded={open} aria-controls={bodyId} onClick={onToggle}>
        <span className="label row-meta">{item.year}</span>
        <span className="impact row-title">{item.title}</span>
        <span className="label row-meta">{item.role || TYPE_LABELS[item.type] || item.type}</span>
        <Arrow />
      </button>
      <div id={bodyId} className="row-body" {...(open ? {} : { inert: '' })}>
        <div>
          <div className="row-detail">
            <div>
              {item.isCurrent && <span className="label row-now">Current</span>}
              <p className="lead">{item.description}</p>
            </div>
            <div>
              <ul className="row-points">
                {item.achievements.map((point) => (
                  <li key={point}>{point}</li>
                ))}
              </ul>
              <div className="chips">
                {item.technologies.map((tech) => (
                  <span key={tech} className="chip label">
                    {tech}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/** Experience & education: potret yang terbelah, lalu daftar yang bisa dibuka. */
const Experience = () => {
  const { experience } = usePortfolioContext();
  const [openId, setOpenId] = useState(null);
  const ref = useRef(null);
  useTone(ref, 'base');

  const pick = (match) => {
    const item = experience.find(match);
    if (!item) return;
    setOpenId(item.id);
    const row = ref.current.querySelector(`[data-row="${item.id}"]`);
    if (getLenis()) getLenis().scrollTo(row, { offset: -120 });
    else row.scrollIntoView({ block: 'center' });
  };

  return (
    <div ref={ref} className="experience">
      <Split onPick={pick} />
      <div className="rows">
        {experience.map((item) => (
          <Row key={item.id} item={item} open={openId === item.id} onToggle={() => setOpenId(openId === item.id ? null : item.id)} />
        ))}
      </div>
    </div>
  );
};

export default Experience;
