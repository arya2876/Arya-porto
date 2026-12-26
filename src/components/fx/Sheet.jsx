import { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useIsPresent } from 'framer-motion';
import { FaTimes } from 'react-icons/fa';
import { getLenis } from '../../utils/smoothScroll';

const RACE = [0.65, 0.05, 0, 1];

const Panel = ({ title, onClose, children }) => {
  const dialogRef = useRef(null);
  const openerRef = useRef(null);
  const titleId = useId();
  const isPresent = useIsPresent();

  // <dialog> bawaan sudah mengurus jebakan fokus, Esc, dan latar inert.
  useEffect(() => {
    openerRef.current ??= document.activeElement;
    if (!dialogRef.current.open) dialogRef.current.showModal();
    return () => openerRef.current.focus({ preventScroll: true });
  }, []);

  // Halaman bisa di-scroll lagi sejak animasi keluar dimulai, bukan sesudahnya.
  useEffect(() => {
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
      <motion.div
        className="sheet-scrim"
        onClick={onClose}
        variants={{ hidden: { opacity: 0 }, shown: { opacity: 1 } }}
        transition={{ duration: 0.4 }}
      />
      <motion.div
        className="sheet-panel"
        data-lenis-prevent
        variants={{ hidden: { y: '102%' }, shown: { y: 0 } }}
        transition={{ duration: 0.7, ease: RACE }}
      >
        <button type="button" className="race-btn race-btn--line race-btn--square sheet-close" onClick={onClose} aria-label="Close">
          <FaTimes className="w-4 h-4" />
        </button>
        <h3 id={titleId} className="impact sheet-title">
          {title}
        </h3>
        {children}
      </motion.div>
    </motion.dialog>
  );
};

/** Panel detail yang naik dari bawah; dipakai Portfolio, Services, Achievements. */
const Sheet = ({ open, title, onClose, children }) =>
  createPortal(
    <AnimatePresence>
      {open && (
        <Panel title={title} onClose={onClose}>
          {children}
        </Panel>
      )}
    </AnimatePresence>,
    document.body
  );

export default Sheet;
