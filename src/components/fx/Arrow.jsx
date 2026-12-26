const Shape = () => (
  <svg viewBox="0 0 13 13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="square" aria-hidden="true">
    <path d="M2 11 10.4 2.6M4 2h7v7" />
  </svg>
);

/** Panah yang keluar lalu digantikan kembarannya saat induknya di-hover. */
const Arrow = ({ className = '' }) => (
  <span className={`arrow ${className}`}>
    <Shape />
    <Shape />
  </span>
);

export default Arrow;
