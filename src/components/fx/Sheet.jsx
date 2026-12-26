import { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useIsPresent } from 'framer-motion';
import { FaTimes } from 'react-icons/fa';
import { prefersReducedMotion } from '../../lib/motion';
import { playSound } from '../../lib/sound';
import { getLenis } from '../../utils/smoothScroll';

const RACE = [0.65, 0.05, 0, 1];
const FULL = 'inset(0px 0px 0px 0px round 0px)';

/** Jendela sebesar kartu yang diklik; tanpa kartu, jendelanya mulai dari tepi bawah. */
const windowOver = (opener) => {
  const card = opener?.closest('article') ?? opener;
  if (!card?.isConnected) return `inset(${window.innerHeight}px 0px 0px 0px round 0px)`;
  const { top, right, bottom, left } = card.getBoundingClientRect();
  const sides = [top, window.innerWidth - right, window.innerHeight - bottom, left];
  return `inset(${sides.map((side) => `${Math.max(0, side).toFixed(1)}px`).join(' ')} round 12px)`;
};

const Panel = ({ title, opener, onClose, children }) => {
  const dialogRef = useRef(null);
  const titleId = useId();
  const isPresent = useIsPresent();
  const fade = { hidden: { opacity: 0 }, shown: { opacity: 1 } };
  const still = prefersReducedMotion();

  // <dialog> bawaan sudah mengurus jebakan fokus, Esc, dan latar inert.
  useEffect(() => {
    if (!dialogRef.current.open) dialogRef.current.showModal();
    return () => opener?.focus({ preventScroll: true });
  }, [opener]);

  // Halaman bisa di-scroll lagi sejak animasi keluar dimulai, bukan sesudahnya.
  useEffect(() => {
    playSound('sheet', { pitch: isPresent ? 0 : -4 });
    if (!isPresent) return undefined;
    getLenis()?.stop();
    return () => getLenis()?.start();
  }, [isPresent]);

  return (
    <motion.dialog
      ref={dialogRef}
      className="sheet"
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault(); // biarkan animasi keluar selesai dulu
        onClose();
      }}
      initial="hidden"
      animate="shown"
      exit="hidden"
    >
      <motion.div className="sheet-scrim" onClick={onClose} variants={fade} transition={{ duration: 0.4 }} />
      <motion.div
        className="sheet-window"
        variants={still ? fade : { hidden: () => ({ clipPath: windowOver(opener) }), shown: { clipPath: FULL } }}
        transition={{ duration: still ? 0.3 : 0.75, ease: RACE }}
      >
        <motion.div
          className="sheet-panel"
          data-lenis-prevent
          variants={still ? undefined : { hidden: { y: 80 }, shown: { y: 0 } }}
          transition={{ duration: 0.75, ease: RACE }}
        >
          <button type="button" className="race-btn race-btn--line race-btn--square sheet-close" onClick={onClose} aria-label="Close">
            <FaTimes className="w-4 h-4" />
          </button>
          <h3 id={titleId} className="impact sheet-title">
            {title}
          </h3>
          {children}
        </motion.div>
      </motion.div>
    </motion.dialog>
  );
};

/** Panel detail yang terbuka dari kartu yang diklik; dipakai Portfolio, Services, Achievements. */
const Sheet = ({ open, title, onClose, children }) => {
  const opener = useRef(null);

  // Dicatat dari klik, bukan document.activeElement: Safari tidak memberi fokus
  // ke tombol yang diklik.
  useEffect(() => {
    if (open) return undefined;
    const remember = (e) => {
      opener.current = e.target.closest('button, a');
    };
    document.addEventListener('click', remember, true);
    return () => document.removeEventListener('click', remember, true);
  }, [open]);

  return createPortal(
    <AnimatePresence>
      {open && (
        <Panel title={title} opener={opener.current} onClose={onClose}>
          {children}
        </Panel>
      )}
    </AnimatePresence>,
    document.body
  );
};

export default Sheet;
