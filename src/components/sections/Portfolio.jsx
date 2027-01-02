import { useEffect, useMemo, useRef, useState } from 'react';
import { FaAndroid, FaExternalLinkAlt, FaGithub } from 'react-icons/fa';
import { prefersReducedMotion } from '../../lib/motion';
import { useNavOnDark } from '../../lib/tone';
import { useInViewOnce } from '../../hooks/useInViewOnce';
import { useSocialLinks } from '../../hooks/useSocialLinks';
import { usePortfolioContext } from '../../context/PortfolioDataContext';
import ActionButton from '../fx/ActionButton';
import Arrow from '../fx/Arrow';
import Curve from '../fx/Curve';
import NotchedFrame from '../fx/NotchedFrame';
import Sheet from '../fx/Sheet';
import Wipe from '../fx/Wipe';
import Films from '../ui/Films';
import Listen from '../voice/Listen';
import './Portfolio.css';

/** "PS Rental Dashboard" -> "PS", "RENLE" -> "R": sampul bila tidak ada gambar. */
const initials = (title) => {
  const words = title.replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter(Boolean);
  if (words[0]?.length === 2) return words[0].toUpperCase();
  return words.slice(0, words.length > 1 ? 2 : 1).map((word) => word[0]).join('').toUpperCase();
};

const notch = (width) => ({ notchW: Math.min(width * 0.64, 250), notchH: 40, slant: 30, r: 13 });

/** Video sampul berjalan selama kartunya disorot; di layar sentuh, selama kartunya terlihat. */
const useCoverVideo = (cardRef) => {
  const videoRef = useRef(null);
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return undefined;
    const card = cardRef.current;
    const play = () => video.play().catch(() => {}); // mis. mode hemat daya: sampul diamnya tetap tampil
    const pause = () => video.pause();

    if (window.matchMedia('(hover: none)').matches) {
      const observer = new IntersectionObserver(([entry]) => (entry.isIntersecting ? play() : pause()), { threshold: 0.4 });
      observer.observe(card);
      return () => observer.disconnect();
    }
    const listeners = { pointerenter: play, focus: play, pointerleave: pause, blur: pause };
    Object.entries(listeners).forEach(([type, run]) => card.addEventListener(type, run));
    return () => Object.entries(listeners).forEach(([type, run]) => card.removeEventListener(type, run));
  }, [cardRef]);
  return videoRef;
};

const ProjectCard = ({ project, media, category, order, onOpen }) => {
  const ref = useRef(null);
  const seen = useInViewOnce(ref);
  const { cover, video, mark, films = [] } = media;
  const videoRef = useCoverVideo(ref);
  const image = cover || project.image;

  return (
    <button ref={ref} type="button" onClick={onOpen} className={`project ${seen ? 'is-seen' : ''}`} style={{ '--n': order % 3 }}>
      <NotchedFrame
        notch={notch}
        label={
          <span className="label project-label">
            {category} <b>{project.year}</b>
          </span>
        }
      >
        <span className="project-cover">
          {image ? <img src={image} alt="" loading="lazy" /> : <span className="serif project-initials">{initials(project.title)}</span>}
        </span>
        <span className="project-reveal" aria-hidden="true">
          {image ? (
            <img src={image} alt="" loading="lazy" />
          ) : (
            <span className="impact project-tags">
              {(project.tags.length ? project.tags : project.technologies).slice(0, 4).map((tag) => (
                <span key={tag}>{tag}</span>
              ))}
            </span>
          )}
          {video && !prefersReducedMotion() && <video ref={videoRef} src={video} muted loop playsInline preload="none" />}
        </span>
        {(cover || films.length > 0) && <span className="label project-mark">{mark || (cover ? 'Illustration' : 'Film')}</span>}
      </NotchedFrame>
      <span className="project-caption">
        <span className="impact project-title">{project.title}</span>
        <Arrow />
      </span>
      <span className="project-note">{project.description}</span>
    </button>
  );
};

const Fact = ({ term, children }) =>
  children ? (
    <div>
      <dt className="label">{term}</dt>
      <dd>{children}</dd>
    </div>
  ) : null;

/** Semua kolom proyek dari Admin Panel ditampilkan di sini. */
const ProjectDetail = ({ project, media, category }) => {
  const { cover, alt, mark, voice, screenshots = [], films = [], app = {} } = media;
  const download = app.file || app.link;
  // Gambar utama proyek film hanya potongan filmnya: cukup di kartu.
  const own = [!films.length && project.image, ...project.images].filter(Boolean);
  const images = [...new Set(own.length ? own : screenshots)];
  const paragraphs = (project.fullDescription || project.description || '').split('\n').filter((line) => line.trim());

  return (
    <>
      <div className="detail-actions">
        {download && (
          // Berkasnya langsung terunduh; halaman lain (Google Play, Drive) dibuka di tab baru.
          <ActionButton href={download} external={!/\.apk$/i.test(download)} icon={<FaAndroid className="w-4 h-4" />}>
            {app.label || 'Download for Android'}
          </ActionButton>
        )}
        {project.liveUrl && project.liveUrl !== '#' && (
          <ActionButton href={project.liveUrl} external icon={<FaExternalLinkAlt className="w-3 h-3" />}>
            Live site
          </ActionButton>
        )}
        {project.githubUrl && project.githubUrl !== '#' && (
          <ActionButton href={project.githubUrl} external variant="line" icon={<FaGithub className="w-4 h-4" />}>
            Source code
          </ActionButton>
        )}
      </div>
      {download && app.note && <p className="label detail-note">{app.note}</p>}
      {voice && <Listen voice={voice} />}
      {films.length > 0 && <Films films={films} />}
      {images.map((src) => (
        <img key={src} src={src} alt={`Screenshot of ${project.title}`} className="detail-image" />
      ))}
      {!images.length && !films.length && cover && (
        <figure>
          <img src={cover} alt={alt} className="detail-image" />
          <figcaption className="label detail-note">{mark || 'Illustration'}</figcaption>
        </figure>
      )}
      <div className="detail-columns">
        <div className="detail-copy">
          {project.fullDescription && project.description && <p className="detail-summary">{project.description}</p>}
          {paragraphs.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </div>
        <dl className="detail-facts">
          <Fact term="Category">{category}</Fact>
          <Fact term="Year">{project.year}</Fact>
          <Fact term="Client">{project.client}</Fact>
          <Fact term="Duration">{project.duration}</Fact>
          <Fact term="Technologies">{project.technologies.join(', ')}</Fact>
          <Fact term="Tags">{project.tags.join(', ')}</Fact>
          <Fact term="Status">{project.featured ? 'Featured project' : ''}</Fact>
        </dl>
      </div>
    </>
  );
};

/** Portfolio: grid kartu bertakik di atas section gelap, detail di Sheet. */
const Portfolio = () => {
  const ref = useRef(null);
  const { projects, projectMedia, portfolioCategories, texts } = usePortfolioContext();
  const { github } = useSocialLinks();
  const [active, setActive] = useState('all');
  const [selected, setSelected] = useState(null);
  useNavOnDark(ref);

  const labels = useMemo(() => Object.fromEntries(portfolioCategories.map(({ id, label }) => [id, label])), [portfolioCategories]);
  // Kategori kosong tidak ditawarkan sebagai filter.
  const filters = portfolioCategories.filter(({ id }) => id === 'all' || projects.some((project) => project.category === id));
  const visible = active === 'all' ? projects : projects.filter((project) => project.category === active);
  const categoryOf = (project) => labels[project?.category] || project?.category;
  const mediaOf = (project) => projectMedia[project.id] ?? {};

  return (
    <div ref={ref} className="portfolio ink">
      <Curve edge="top" />
      <div className="shell portfolio-head">
        <Wipe as="h2" className="impact" text={texts.projectsTitle} />
        <div>
          <Wipe className="lead" text={texts.projectsIntro} />
          {filters.length > 2 && (
            <div className="chips portfolio-filters" role="group" aria-label="Filter projects">
              {filters.map(({ id, label }) => (
                <button key={id} type="button" className="chip label" aria-pressed={active === id} onClick={() => setActive(id)}>
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <div key={active} className="shell projects">
        {visible.map((project, i) => (
          <ProjectCard key={project.id} project={project} media={mediaOf(project)} category={categoryOf(project)} order={i} onOpen={() => setSelected(project)} />
        ))}
        {github && (
          <a href={github} target="_blank" rel="noopener noreferrer" className="project project--more" style={{ '--n': visible.length % 3 }}>
            <NotchedFrame notch={notch} label={<span className="label project-label">GitHub</span>}>
              <span className="project-more">
                <FaGithub className="w-10 h-10" />
                <span className="impact project-title">
                  More code
                  <br />
                  on GitHub
                </span>
                <Arrow />
              </span>
            </NotchedFrame>
          </a>
        )}
      </div>

      <Sheet open={!!selected} title={selected?.title} onClose={() => setSelected(null)}>
        {selected && <ProjectDetail project={selected} media={mediaOf(selected)} category={categoryOf(selected)} />}
      </Sheet>
      <Curve />
    </div>
  );
};

export default Portfolio;
