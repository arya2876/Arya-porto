import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { FaVolumeMute, FaVolumeUp } from 'react-icons/fa';
import { curtain } from '../../lib/motion';
import { loadSound, playSound, setSound } from '../../lib/sound';
import { usePortfolioContext } from '../../context/PortfolioDataContext';
import ActionButton from '../fx/ActionButton';
import Typed from '../fx/Typed';
import './VideoLoader.css';

const COUNT_TIME = 7.5; // detik hitungan 000-100, sepanjang animasi logonya
const ANSWER_TIME = 5; // detik sesudahnya, lalu situs terbuka sendiri tanpa suara
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Layar pembuka, urutannya seperti lucaradez.com dan tampil di setiap
 * kunjungan: garis bantu membingkai logo selama hitungan 000-100, pindah ke
 * tombol masuk, lalu melebar menjadi jendela berwarna tempat sapaannya diketik.
 */
const VideoLoader = ({ onFinish }) => {
  const rootRef = useRef(null);
  const videoRef = useRef(null);
  const entered = useRef(false);
  const finished = useRef(false);
  const [step, setStep] = useState('logo'); // yang dibingkai: logo -> enter -> open (seluruh layar)
  const [progress, setProgress] = useState(0);
  const [still, setStill] = useState(false); // videonya tidak bisa diputar: logonya tampil diam
  const [countdown, setCountdown] = useState(ANSWER_TIME);
  const [greeting, setGreeting] = useState(''); // '' -> hello -> first -> last -> role
  const { personalInfo } = usePortfolioContext();
  const [firstName, ...lastName] = personalInfo.name.split(' ');

  const finish = useCallback(() => {
    if (finished.current) return;
    finished.current = true;
    curtain.down = false;
    document.documentElement.style.background = ''; // hitamnya dipasang di index.html
    onFinish?.();
  }, [onFinish]);
  useEffect(() => {
    curtain.down = true;
  }, []);

  // Garis dan jendelanya mengikuti ukuran elemen yang sedang dibingkai.
  useLayoutEffect(() => {
    const root = rootRef.current;
    let current = true;
    const fit = () => {
      if (!current) return;
      const target = step === 'open' ? root : root.querySelector(`.gate-${step}`);
      const { x, y, width: w, height: h } = target.getBoundingClientRect();
      Object.entries({ x, y, w, h }).forEach(([name, value]) => root.style.setProperty(`--gate-${name}`, `${value}px`));
    };
    fit();
    document.fonts.ready.then(fit); // lebar tombolnya berubah saat hurufnya baru tiba
    window.addEventListener('resize', fit);
    return () => {
      current = false;
      window.removeEventListener('resize', fit);
    };
  }, [step]);

  // Esc atau Spasi melewati.
  useEffect(() => {
    const onKey = ({ key, target }) => (key === 'Escape' || (key === ' ' && !target.closest('button'))) && finish();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [finish]);

  // Hitungannya mengikuti jam, bukan videonya: video yang lambat atau ditolak (iPhone hemat
  // daya) tidak boleh menahan pengunjung. Tab di latar belakang menunggu sampai dibuka.
  useEffect(() => {
    let timer = 0;
    const start = () => {
      if (document.hidden || timer) return;
      videoRef.current.play().catch(() => setStill(true));
      const began = performance.now();
      timer = setInterval(() => {
        const percent = Math.min(100, Math.floor((performance.now() - began) / COUNT_TIME / 10));
        setProgress(percent);
        if (percent < 100) return;
        clearInterval(timer);
        setStep((now) => (now === 'logo' ? 'enter' : now));
      }, 50);
    };
    start();
    document.addEventListener('visibilitychange', start);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', start);
    };
  }, []);

  const enter = useCallback(async (withSound) => {
    if (entered.current) return;
    entered.current = true;
    // Koneksi lambat menahan ketikannya paling lama 2 detik.
    const sound = Promise.race([setSound(withSound), pause(2000)]).then(() => playSound('whoosh'));
    setStep('open');
    await Promise.all([sound, pause(700)]);
    setGreeting('hello');
  }, []);

  useEffect(() => {
    if (step !== 'enter') return undefined;
    const timer = setTimeout(() => (countdown > 1 ? setCountdown(countdown - 1) : enter(false)), 1000);
    return () => clearTimeout(timer);
  }, [step, countdown, enter]);

  const introduce = useCallback(() => setTimeout(() => setGreeting('first'), 550), []);
  const nextName = useCallback(() => setGreeting('last'), []);
  const leave = useCallback(() => {
    setGreeting('role');
    setTimeout(finish, 850);
  }, [finish]);

  return (
    <motion.div
      ref={rootRef}
      className={`gate gate--${step} tone-deep`}
      initial={{ clipPath: 'ellipse(150% 130% at 50% 0%)' }}
      exit={{ clipPath: 'ellipse(150% 0% at 50% 0%)' }}
      transition={{ duration: 0.95, ease: [0.65, 0.05, 0, 1] }}
    >
      <Typed play text={personalInfo.primaryRole} className="label gate-corner" />
      <Typed play text={personalInfo.location} className="label gate-corner" />
      <Typed play text={`Portfolio ${new Date().getFullYear()}`} className="label gate-corner" />

      <div className="gate-stage" {...(step === 'open' ? { inert: '' } : {})}>
        <div className="gate-logo">
          <video
            ref={videoRef}
            src="/images/logo-reveal-loader.mp4"
            poster={still ? '/logo-aw.svg' : undefined}
            muted
            playsInline
            preload="auto"
          />
        </div>
        <p className="label gate-status">
          <span>
            {step === 'logo' && 'Loading'}
            {step === 'enter' && `Opening without sound in ${countdown}`}
          </span>
          <span>{String(progress).padStart(3, '0')}</span>
        </p>
        <div className="gate-enter">
          <ActionButton icon={<FaVolumeUp className="w-4 h-4" />} onPointerEnter={loadSound} onFocus={loadSound} onClick={() => enter(true)}>
            Enter with sound
          </ActionButton>
          <ActionButton variant="line" icon={<FaVolumeMute className="w-4 h-4" />} onClick={() => enter(false)}>
            Enter without sound
          </ActionButton>
        </div>
      </div>

      <div className="gate-lines" aria-hidden="true">
        <i /> <i /> <i /> <i />
        <b /> <b /> <b /> <b />
      </div>

      <div className="gate-window">
        {greeting && (
          <Typed play speed={62} text="Hello." onDone={introduce} className={`gate-hello ${greeting === 'hello' ? '' : 'is-gone'}`} />
        )}
        {greeting && greeting !== 'hello' && (
          <div className="gate-name">
            <p>I&apos;m</p>
            <p>
              <Typed as="span" play speed={52} text={firstName} onDone={nextName} />{' '}
              <Typed as="b" play={greeting !== 'first'} speed={52} text={lastName.join(' ')} onDone={leave} />
            </p>
            <p className={`label ${greeting === 'role' ? 'is-in' : ''}`}>{personalInfo.primaryRole}</p>
          </div>
        )}
      </div>
    </motion.div>
  );
};

export default VideoLoader;
