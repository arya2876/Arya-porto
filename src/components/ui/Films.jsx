import { useEffect, useRef } from 'react';
import { useIsPresent } from 'framer-motion';
import { holdSound } from '../../lib/sound';

const Film = ({ src, poster, title, note }) => {
  const ref = useRef(null);
  const isPresent = useIsPresent();

  // Selama filmnya berbunyi, lagu, cerita suara, dan film lain berhenti.
  useEffect(() => {
    const video = ref.current;
    const follow = () => holdSound(src, !video.paused, () => video.pause());
    const types = ['play', 'pause', 'ended'];
    types.forEach((type) => video.addEventListener(type, follow));
    return () => {
      types.forEach((type) => video.removeEventListener(type, follow));
      video.pause();
      holdSound(src, false);
    };
  }, [src]);

  // Menutup panel langsung menghentikannya.
  useEffect(() => {
    if (!isPresent) ref.current.pause();
  }, [isPresent]);

  return (
    <figure className="film">
      <video ref={ref} src={src} poster={poster || undefined} controls playsInline preload={poster ? 'none' : 'metadata'} aria-label={title || 'Film'} />
      {(title || note) && (
        <figcaption>
          {title && <strong>{title}</strong>}
          {note && <span>{note}</span>}
        </figcaption>
      )}
    </figure>
  );
};

/** Film bersuara di panel detail proyek; bentuk isinya di data/projectMedia.js. */
const Films = ({ films }) => (
  <div className="films">
    {films.filter(({ src }) => src).map((film) => (
      <Film key={film.src} {...film} />
    ))}
  </div>
);

export default Films;
