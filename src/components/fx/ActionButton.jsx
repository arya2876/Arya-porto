import Arrow from './Arrow';
import RollText from './RollText';

/**
 * Tombol utama: teks bergulir + panah berganti saat hover.
 * variant: 'accent' (biru), 'line' (garis), 'cv' (lime, khusus unduh CV).
 * Tanpa `children` menjadi tombol panah persegi; isi `label` untuk pembaca layar.
 */
const ActionButton = ({ href, external = false, variant = 'accent', icon, label, children, className = '', ...rest }) => {
  const Tag = href ? 'a' : 'button';
  const target = external ? { target: '_blank', rel: 'noopener noreferrer' } : {};

  return (
    <Tag
      {...(href ? { href, ...target } : { type: 'button' })}
      aria-label={label}
      className={`race-btn ${variant === 'accent' ? '' : `race-btn--${variant}`} ${children ? '' : 'race-btn--square'} ${className}`}
      {...rest}
    >
      {children && <RollText>{children}</RollText>}
      {icon ?? <Arrow />}
    </Tag>
  );
};

export default ActionButton;
