import { useRef, useState } from 'react';
import { FaCertificate, FaExternalLinkAlt, FaFileAlt, FaFileWord } from 'react-icons/fa';
import { gsap, useMotion } from '../../lib/motion';
import { useTone } from '../../lib/tone';
import { usePortfolioContext } from '../../context/PortfolioDataContext';
import PdfThumbnail from '../ui/PdfThumbnail';
import ActionButton from '../fx/ActionButton';
import Arrow from '../fx/Arrow';
import Sheet from '../fx/Sheet';
import Wipe from '../fx/Wipe';
import './Achievements.css';

/** Deteksi tipe file dari URL */
const fileType = (url) => {
  if (!url) return 'none';
  const lower = url.toLowerCase();
  if (lower.includes('.pdf')) return 'pdf';
  if (lower.includes('.doc')) return 'word';
  return 'image';
};

const Preview = ({ certificate, scale, className }) => {
  const type = fileType(certificate.image);
  if (type === 'pdf') return <PdfThumbnail url={certificate.image} scale={scale} className={className} />;
  if (type === 'image') return <img src={certificate.image} alt="" className={className} />;
  const Icon = type === 'word' ? FaFileWord : FaCertificate;
  return (
    <div className={`peek-empty ${className}`}>
      <Icon className="w-16 h-16" />
    </div>
  );
};

const CertificateDetail = ({ certificate }) => (
  <div className="detail-columns">
    <Preview certificate={certificate} scale={2} className="certificate-preview" />
    <div>
      <dl className="detail-facts">
        {[
          ['Issued by', certificate.issuer],
          ['Date', certificate.date],
          ['Category', certificate.category],
        ].map(
          ([term, value]) =>
            value && (
              <div key={term}>
                <dt className="label">{term}</dt>
                <dd className="capitalize">{value}</dd>
              </div>
            )
        )}
      </dl>
      <div className="detail-actions">
        {certificate.credential_url && (
          <ActionButton href={certificate.credential_url} external icon={<FaExternalLinkAlt className="w-3 h-3" />}>
            Verify credential
          </ActionButton>
        )}
        {certificate.image && (
          <ActionButton href={certificate.image} external variant="line" icon={<FaFileAlt className="w-3.5 h-3.5" />}>
            Open file
          </ActionButton>
        )}
      </div>
    </div>
  </div>
);

/**
 * Achievements: daftar sertifikat dari Supabase. Di desktop, pratinjau file
 * mengikuti kursor; klik/tap membuka detailnya.
 */
const Achievements = () => {
  const ref = useRef(null);
  const peekRef = useRef(null);
  const { certificates } = usePortfolioContext();
  const [filter, setFilter] = useState('all');
  const [selected, setSelected] = useState(null);
  const [hovered, setHovered] = useState(null);
  // Pratinjau yang pernah dibuka tetap terpasang, jadi PDF-nya dirender sekali saja.
  const [opened, setOpened] = useState([]);
  useTone(ref, 'base');

  const categories = [...new Set(certificates.map((item) => item.category).filter(Boolean))];
  const visible = filter === 'all' ? certificates : certificates.filter((item) => item.category === filter);

  useMotion(ref, ({ desktop }) => {
    if (!desktop) return undefined;
    const list = ref.current;
    const move = {
      x: gsap.quickTo(peekRef.current, 'x', { duration: 0.7, ease: 'power3' }),
      y: gsap.quickTo(peekRef.current, 'y', { duration: 0.7, ease: 'power3' }),
      rotation: gsap.quickTo(peekRef.current, 'rotation', { duration: 0.9, ease: 'power3' }),
    };
    const onMove = (e) => {
      move.x(e.clientX);
      move.y(e.clientY);
      move.rotation(gsap.utils.clamp(-7, 7, e.movementX * 0.6));
    };
    list.addEventListener('pointermove', onMove, { passive: true });
    return () => list.removeEventListener('pointermove', onMove);
  }, []);

  const peek = (item) => {
    setHovered(item.id);
    setOpened((list) => (list.includes(item) ? list : [...list, item]));
  };

  return (
    <div ref={ref} className="achievements">
      <div className="shell achievements-head">
        <Wipe as="h2" className="impact" text={'Certificates\n*& achievements*'} />
        <div>
          <Wipe className="lead" text="Courses and programs in cloud, AI, data and information systems. Open one to verify it." />
          {categories.length > 1 && (
            <div className="chips mt-6" role="group" aria-label="Filter certificates">
              {['all', ...categories].map((category) => (
                <button key={category} type="button" className="chip label" aria-pressed={filter === category} onClick={() => setFilter(category)}>
                  {category}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="rows" onPointerLeave={() => setHovered(null)}>
        {visible.map((item) => (
          <div key={item.id} className="row">
            <button
              type="button"
              className="row-head"
              onClick={() => setSelected(item)}
              onPointerEnter={(e) => e.pointerType === 'mouse' && peek(item)}
            >
              <span className="label row-meta">{item.date}</span>
              <span className="impact row-title certificate-title">{item.title}</span>
              <span className="label row-meta">{item.issuer}</span>
              <Arrow />
            </button>
          </div>
        ))}
      </div>

      <div ref={peekRef} className={`peek ${hovered && !selected ? 'is-open' : ''}`} aria-hidden="true">
        <div className="peek-frame">
          {opened.map((item) => (
            <div key={item.id} className={`peek-item ${hovered === item.id ? 'is-active' : ''}`}>
              <Preview certificate={item} scale={1} className="peek-file" />
            </div>
          ))}
        </div>
      </div>

      <Sheet open={!!selected} title={selected?.title} onClose={() => setSelected(null)}>
        {selected && <CertificateDetail certificate={selected} />}
      </Sheet>
    </div>
  );
};

export default Achievements;
