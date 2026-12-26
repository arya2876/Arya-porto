import { useRef } from 'react';
import { cardPath } from '../../lib/shapes';
import { useElementSize } from '../../hooks/useElementSize';

/**
 * Bingkai kartu dengan satu sudut bertakik. `children` dipotong mengikuti
 * bentuknya; `label` duduk di ruang kosong takik (kanan bawah, atau kiri atas
 * dengan `flip`). `notch(lebar)` mengembalikan ukuran takik untuk cardPath.
 */
const NotchedFrame = ({ children, label, notch, flip = false, className = '' }) => {
  const ref = useRef(null);
  const { width, height } = useElementSize(ref);
  const d = width && height ? cardPath(width, height, { ...notch?.(width), flip }) : '';

  return (
    <div ref={ref} className={`notched ${flip ? 'notched--flip' : ''} ${className}`}>
      <div className="notched-body" style={d ? { clipPath: `path("${d}")` } : undefined}>
        {children}
      </div>
      {d && (
        <svg className="notched-line" width={width} height={height} aria-hidden="true">
          <path d={d} />
        </svg>
      )}
      {label && <div className="notched-label">{label}</div>}
    </div>
  );
};

export default NotchedFrame;
