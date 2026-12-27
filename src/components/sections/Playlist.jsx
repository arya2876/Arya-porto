import { memo, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { FaPlay, FaRandom } from 'react-icons/fa';
import { gsap, ScrollTrigger, useMotion } from '../../lib/motion';
import { holdSound, isHeld, playSound } from '../../lib/sound';
import { createPlayer, fetchArtwork, largeCover, vividColor } from '../../lib/spotify';
import { useNavOnDark } from '../../lib/tone';
import { jukebox } from '../../lib/voice';
import { getLenis } from '../../utils/smoothScroll';
import { usePortfolioContext } from '../../context/PortfolioDataContext';
import { useInViewOnce } from '../../hooks/useInViewOnce';
import ActionButton from '../fx/ActionButton';
import Arrow from '../fx/Arrow';
import ContourCanvas from '../fx/ContourCanvas';
import Curve from '../fx/Curve';
import Typed from '../fx/Typed';
import Wipe from '../fx/Wipe';
import './Playlist.css';

const SLOT = 17; // derajat antar judul di roda
const number = (i) => String(i + 1).padStart(2, '0');

const useArtwork = (link, near) => {
  const [image, setImage] = useState('');
  useEffect(() => {
    if (near) fetchArtwork(link).then(setImage, () => {}); // gagal: tetap tampil tanpa gambar
  }, [link, near]);
  return image;
};

/**
 * Satu lagu: sampul utuh, foto artis, dan link ke Spotify. `side`: 0 = sedang
 * tampil, -1 / 1 = sudah lewat / belum. memo: tiap ganti lagu cukup dua yang dirender.
 */
const Slide = memo(function Slide({ song, i, side, near, onColor }) {
  const cover = useArtwork(song.track, near);
  const photo = useArtwork(song.profile, near);
  const [small, setSmall] = useState(false);

  return (
    <li className={`slide ${side ? '' : 'is-active'}`} style={{ '--at': side }} {...(side ? { inert: '' } : {})}>
      <div className="slide-cover">
        {cover ? (
          <img
            src={small ? cover : largeCover(cover)}
            alt={`Album cover of ${song.title}`}
            crossOrigin="anonymous"
            draggable={false}
            onError={() => setSmall(true)}
            onLoad={(e) => onColor(i, vividColor(e.currentTarget))}
          />
        ) : (
          <span className="serif">{number(i)}</span>
        )}
      </div>
      <div className="slide-info">
        {photo && <img src={photo} alt="" className="slide-photo" draggable={false} />}
        <div className="slide-names">
          <p>{song.title}</p>
          <p>{song.artist}</p>
        </div>
        <a href={song.track} target="_blank" rel="noopener noreferrer" className="slide-link" aria-label={`Open ${song.title} on Spotify`}>
          <img src="/images/spotify-logo.svg" alt="Spotify" />
          <Arrow />
        </a>
      </div>
    </li>
  );
});

// memo: tidak ikut dirender ulang saat lagu berganti.
const Head = memo(function Head() {
  const { texts, playlist } = usePortfolioContext();
  return (
    <div className="shell playlist-head">
      <Wipe as="h2" className="impact impact--xl" text={texts.playlistTitle} />
      <div>
        <Typed className="lead" text={texts.playlistIntro} />
        {playlist.link && (
          <ActionButton href={playlist.link} external variant="line" className="playlist-all">
            My playlist on Spotify
          </ActionButton>
        )}
      </div>
    </div>
  );
});

/**
 * On repeat: roda judul yang berputar satu gerigi per lagu mengikuti scroll,
 * dengan sampul dan foto artisnya di samping. Klik judul memutar lagunya di
 * player resmi Spotify, yang baru dimuat pada klik pertama.
 */
const Songs = () => {
  const { songs } = usePortfolioContext().playlist;
  const COUNT = songs.length;
  const ref = useRef(null);
  const trackRef = useRef(null);
  const playerRef = useRef(null);
  const controls = useRef({});
  const player = useRef(null);
  const near = useInViewOnce(ref, '1500px 0px');
  const [active, setActive] = useState(0);
  const [ahead, setAhead] = useState(null); // lagu tujuan roda: sampulnya dimuat sebelum sampai
  const [colors, setColors] = useState([]);
  const [loaded, setLoaded] = useState(null); // lagu yang ada di player
  const [failed, setFailed] = useState(false);
  useNavOnDark(ref);

  useMotion(trackRef, () => {
    const mod = (value) => ((value % COUNT) + COUNT) % COUNT;
    // Jarak ke depan roda, -COUNT/2 .. COUNT/2: roda tidak punya ujung.
    const around = (value) => mod(value + COUNT / 2) - COUNT / 2;
    const items = [...trackRef.current.querySelectorAll('.wheel li')];
    // turn: posisi roda sekarang, goal: gerigi tujuan, lean: condong sedikit di antara dua gerigi
    const wheel = { turn: 0, goal: 0, lean: 0 };
    let notch = 0;
    let radius = 0;
    let spinning = null;

    const place = () => {
      items.forEach((item, i) => {
        const at = around(i - wheel.turn - wheel.lean);
        const hidden = Math.abs(at) > 3.4;
        item.style.visibility = hidden ? 'hidden' : 'visible';
        if (hidden) return;
        item.style.transform = `translate3d(0, -50%, ${-radius}px) rotateX(${-at * SLOT}deg) translateZ(${radius}px)`;
        item.style.opacity = Math.max(0, 1 - Math.abs(at) * 0.27);
      });
      if (Math.round(wheel.turn) !== notch) {
        notch = Math.round(wheel.turn);
        playSound('ratchet');
      }
    };
    const measure = () => {
      const row = items[0].parentElement.offsetHeight * 0.19;
      radius = row / Math.tan((SLOT * Math.PI) / 180);
      place();
    };

    const turnTo = (index) => {
      wheel.goal += index - mod(wheel.goal);
      gsap.to(wheel, { turn: wheel.goal, duration: 0.6, ease: 'back.out(1.7)', overwrite: true, onUpdate: place });
      setActive(index);
    };

    const trigger = ScrollTrigger.create({
      trigger: trackRef.current,
      start: 'top top',
      end: 'bottom bottom',
      onRefresh: measure,
      onUpdate: ({ progress }) => {
        if (spinning) return;
        const raw = progress * COUNT - 0.5;
        const index = gsap.utils.clamp(0, COUNT - 1, Math.round(raw));
        wheel.lean = (raw - index) * 0.35;
        if (index !== mod(wheel.goal)) turnTo(index);
        else place();
      },
    });
    const yOf = (index) => trigger.start + ((index + 0.5) / COUNT) * (trigger.end - trigger.start);

    // Scroll, sentuhan, atau tombol apa pun menghentikan putaran dan mengambil alih roda.
    const stopSpin = () => {
      if (!spinning) return;
      spinning.kill();
      spinning = null;
      wheel.goal = Math.round(wheel.turn);
      turnTo(mod(wheel.goal));
    };
    const cancels = ['wheel', 'pointerdown', 'keydown'];
    cancels.forEach((type) => window.addEventListener(type, stopSpin, { passive: true }));

    controls.current = {
      go: (index, duration = 0.8) => getLenis()?.scrollTo(yOf(index), { duration }),
      spin: (onStop) => {
        if (spinning) return;
        const pick = mod(mod(wheel.goal) + 1 + Math.floor(Math.random() * (COUNT - 1)));
        // Sekitar 20 lagu terlewati, berapa pun jumlah lagunya.
        const steps = mod(pick - wheel.goal) + COUNT * Math.round(20 / COUNT);
        wheel.lean = 0;
        setAhead(pick);
        spinning = gsap.to(wheel, {
          turn: wheel.goal + steps,
          duration: 3.2,
          ease: 'power3.out',
          overwrite: true,
          onUpdate: place,
          onComplete: () => {
            wheel.goal += steps;
            setActive(pick);
            playSound('lock');
            getLenis()?.scrollTo(yOf(pick), { immediate: true, force: true });
            spinning = null;
            onStop(pick);
          },
        });
      },
    };

    return () => {
      cancels.forEach((type) => window.removeEventListener(type, stopSpin));
      controls.current = {};
    };
  }, []);

  useEffect(
    () => () => {
      player.current?.then((it) => it?.destroy());
      holdSound('request', false);
      holdSound('spotify', false);
    },
    []
  );

  const follow = (playing) => {
    if (playing) holdSound('request', false);
    holdSound('spotify', playing, () => player.current?.then((it) => it?.pause()));
  };

  /** Pasang player berisi lagunya, menggantikan yang lama; undefined kalau Spotify tidak bisa dihubungi. */
  const load = async (index) => {
    player.current?.then((it) => it?.destroy());
    holdSound('spotify', false);
    setLoaded(index);
    setFailed(false);
    const mine = createPlayer(playerRef.current, songs[index].track, follow);
    player.current = mine;
    const it = await mine;
    if (player.current !== mine) return undefined; // sudah diganti lagu lain
    if (it) return it;
    player.current = null;
    holdSound('request', false);
    setLoaded(null);
    setFailed(true);
    return undefined;
  };
  const cue = (index) => (loaded === index ? player.current : load(index));

  /** Berhenti, termasuk lagu yang sudah diminta tapi belum terdengar. */
  const stop = () => {
    const heard = isHeld('spotify');
    holdSound('request', false);
    player.current?.then((it) => (heard ? it?.pause() : it?.destroy()));
    if (heard) return;
    // pause() tidak membatalkan lagu yang masih dimuat, jadi player-nya dilepas supaya tidak menyusul.
    player.current = null;
    setLoaded(null);
  };

  const play = async (index) => {
    if (loaded === index && isHeld('spotify')) return; // sudah terdengar
    holdSound('request', true, stop);
    (await cue(index))?.play();
  };

  // Reduced motion tidak punya roda yang mengikuti scroll: judul langsung dipilih.
  const select = (index) => (controls.current.go ? controls.current.go(index) : setActive(index));

  // Tur Team Radio memutar potongan salah satu lagu lewat player yang sama.
  useImperativeHandle(jukebox, () => ({
    cue: (index) => {
      setAhead(index);
      return cue(index);
    },
    show: (index, seconds) => {
      if (controls.current.go) return controls.current.go(index, seconds);
      setActive(index);
      return trackRef.current.scrollIntoView();
    },
    stop,
  }));

  const spin = () => controls.current.spin?.((index) => player.current && play(index));
  const open = loaded !== null;

  const keepColor = useCallback((index, color) => {
    setColors((list) => {
      const next = [...list];
      next[index] = color;
      return next;
    });
  }, []);

  return (
    <div ref={ref} className="playlist ink">
      <Curve edge="top" />
      <Head />

      <div ref={trackRef} className="playlist-track" style={{ '--songs': COUNT }}>
        <div className="playlist-stage">
          <ContourCanvas />
          <div className="playlist-glow" style={{ backgroundColor: colors[active] }} />

          <div className="wheel">
            <ol>
              {songs.map(({ title, artist, track }, i) => (
                <li key={track} className={i === active ? 'is-active' : ''} style={{ '--length': title.length }}>
                  <button
                    type="button"
                    className="impact"
                    aria-current={i === active}
                    aria-label={`Play ${title} by ${artist}`}
                    onFocus={(e) => e.target.matches(':focus-visible') && select(i)}
                    onClick={() => {
                      select(i);
                      play(i);
                    }}
                  >
                    {title}
                  </button>
                </li>
              ))}
            </ol>
          </div>

          <ul className="slides">
            {songs.map((song, i) => (
              <Slide
                key={song.track}
                song={song}
                i={i}
                side={Math.sign(i - active)}
                near={(near && Math.abs(i - active) < 5) || i === ahead}
                onColor={keepColor}
              />
            ))}
          </ul>

          <div className="deck">
            <div ref={playerRef} className={`deck-player ${open ? 'is-open' : ''}`} />
            {loaded !== active && (
              <ActionButton icon={<FaPlay className="w-3 h-3" />} label={open ? `Play ${songs[active].title}` : undefined} onClick={() => play(active)}>
                {!open && (failed ? 'Try again' : 'Play song')}
              </ActionButton>
            )}
            <ActionButton
              variant="line"
              icon={<FaRandom className="w-4 h-4" />}
              label="Spin the wheel"
              data-sound="whoosh"
              className="deck-spin"
              onClick={spin}
            >
              {!open && 'Spin'}
            </ActionButton>
            {failed && <p className="deck-note">Spotify can&apos;t be reached right now.</p>}
            <span className="label deck-count">
              {number(active)} / {String(COUNT).padStart(2, '0')}
            </span>
          </div>
        </div>
      </div>
      <Curve />
    </div>
  );
};

/** Selama belum ada lagu, hanya judulnya yang tampil. */
const Playlist = () =>
  usePortfolioContext().playlist.songs.length ? (
    <Songs />
  ) : (
    <div className="playlist ink">
      <Curve edge="top" />
      <Head />
      <Curve />
    </div>
  );

export default Playlist;
