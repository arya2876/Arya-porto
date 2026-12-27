import { useRef, useState } from 'react';
import { FaCode, FaMobile, FaPalette, FaRobot } from 'react-icons/fa';
import { gsap, useMotion } from '../../lib/motion';
import { playSound, soundOnCross } from '../../lib/sound';
import { useTone } from '../../lib/tone';
import { scrollToId } from '../../utils/smoothScroll';
import { usePortfolioContext } from '../../context/PortfolioDataContext';
import ActionButton from '../fx/ActionButton';
import Sheet from '../fx/Sheet';
import Wipe from '../fx/Wipe';
import './Services.css';

// Nama ikon yang bisa dipakai di kolom `icon` Admin Panel
const ICONS = { FaCode, FaMobile, FaPalette, FaRobot };

const ServiceDetail = ({ service, onContact }) => (
  <>
    <p className="lead mt-4">{service.description}</p>
    <div className="detail-columns">
      <div>
        <h4 className="label mb-4">What&apos;s included</h4>
        <ul className="row-points">
          {service.features.map((feature) => (
            <li key={feature}>{feature}</li>
          ))}
        </ul>
      </div>
      <dl className="detail-facts">
        <div>
          <dt className="label">Technologies</dt>
          <dd>{service.technologies.join(', ')}</dd>
        </div>
        {service.pricing && (
          <div>
            <dt className="label">Pricing</dt>
            <dd>{service.pricing}</dd>
          </div>
        )}
        {service.deliveryTime && (
          <div>
            <dt className="label">Delivery</dt>
            <dd>{service.deliveryTime}</dd>
          </div>
        )}
      </dl>
    </div>
    <div className="detail-actions">
      <ActionButton onClick={onContact}>Get started</ActionButton>
    </div>
  </>
);

/** What I Do: tumpukan kartu yang mengembang seperti kipas saat di-scroll. */
const Services = () => {
  const ref = useRef(null);
  const { services, texts } = usePortfolioContext();
  const [selected, setSelected] = useState(null);
  useTone(ref, 'base');

  useMotion(ref, ({ desktop }) => {
    const cards = gsap.utils.toArray('.fan-card', ref.current);
    // Layar kecil: kartu menumpuk lewat position: sticky.
    if (!desktop) return soundOnCross(cards, 'card', { vertical: true });
    const middle = (cards.length - 1) / 2;
    let dealt = 0;
    const timeline = gsap.timeline({
      defaults: { ease: 'power1.out' },
      scrollTrigger: {
        trigger: ref.current,
        start: 'top 45%',
        end: 'bottom bottom',
        scrub: true,
        invalidateOnRefresh: true,
        onUpdate: ({ progress }) => {
          const count = Math.floor(progress * cards.length);
          if (count !== dealt) playSound('card');
          dealt = count;
        },
      },
    });

    cards.forEach((card, i) => {
      const side = i - middle;
      timeline.fromTo(
        card,
        { xPercent: side * 5, y: () => window.innerHeight * 0.5, rotation: side * 2.5 },
        { xPercent: side * 88, y: () => Math.abs(side) ** 1.6 * window.innerWidth * 0.018, rotation: side * 7 },
        0
      );
    });
    return undefined;
  }, [services]);

  const contact = () => {
    setSelected(null);
    requestAnimationFrame(() => scrollToId('contact'));
  };

  return (
    <div className="services">
      <div ref={ref} className="services-track">
        <div className="services-stage">
          <div className="shell services-head">
            <Wipe as="h2" className="impact" align="center" text={texts.servicesTitle} />
          </div>
          <div className="fan">
            {services.map((service, i) => {
              const Icon = ICONS[service.icon] || FaCode;
              return (
                <article key={service.id} className="fan-card" style={{ '--n': i }}>
                  <div className={`fan-face fan-face--${i % 4}`}>
                    <div className="fan-top">
                      <span className="serif fan-number">{service.number || i + 1}</span>
                      <Icon className="w-6 h-6" />
                    </div>
                    <h3 className="impact fan-title">{service.title}</h3>
                    <p>{service.description}</p>
                    <ul className="label fan-list">
                      {service.features.slice(0, 4).map((feature) => (
                        <li key={feature}>{feature}</li>
                      ))}
                    </ul>
                    <ActionButton label={`Details: ${service.title}`} onClick={() => setSelected(service)} />
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </div>

      <div className="shell services-cta">
        <Wipe className="serif" align="center" text={texts.servicesQuestion} />
        <ActionButton onClick={contact}>Get a free quote</ActionButton>
      </div>

      <Sheet open={!!selected} title={selected?.title} onClose={() => setSelected(null)}>
        {selected && <ServiceDetail service={selected} onContact={contact} />}
      </Sheet>
    </div>
  );
};

export default Services;
