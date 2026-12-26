/**
 * Huruf bergulir ke atas satu per satu saat <a>/<button> induknya di-hover;
 * huruf penggantinya adalah text-shadow (lihat .roll di styles/race.css).
 */
const RollText = ({ children }) => (
  <>
    <span className="sr-only">{children}</span>
    <span className="roll" aria-hidden="true">
      {[...String(children)].map((char, i) => (
        <span key={i} className="roll-char" style={{ '--i': i }}>
          {char}
        </span>
      ))}
    </span>
  </>
);

export default RollText;
