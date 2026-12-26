import { useState, useRef, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import { FaVolumeMute, FaVolumeUp } from 'react-icons/fa';
import { loadSound, setSound, soundChoice } from '../../lib/sound';
import { usePortfolioContext } from '../../context/PortfolioDataContext';
import ActionButton from '../fx/ActionButton';
import Typed from '../fx/Typed';

const ANSWER_TIME = 6; // detik setelah video habis, lalu situs terbuka sendiri tanpa suara

/**
 * VideoLoader Component
 * Fullscreen minimalist line-reveal video loading screen for Arya Winata's portfolio.
 *
 * Kunjungan pertama: pengunjung memilih masuk dengan atau tanpa suara, lalu
 * disapa. Setelah pilihannya tersimpan, loader selesai sendiri bersama videonya.
 */
const VideoLoader = ({ onFinish }) => {
  const videoRef = useRef(null);
  const [progress, setProgress] = useState(0);
  const [isReady, setIsReady] = useState(false);
  const [asking] = useState(() => soundChoice() === null);
  const [countdown, setCountdown] = useState(null);
  const [greeting, setGreeting] = useState(false);
  const [typing, setTyping] = useState(false);
  const finishTriggeredRef = useRef(false);
  const { personalInfo } = usePortfolioContext();
  const [firstName] = personalInfo.name.split(' ');

  const handleFinish = useCallback(() => {
    if (finishTriggeredRef.current) return;
    finishTriggeredRef.current = true;
    if (onFinish) onFinish();
  }, [onFinish]);

  // Handle video playback events
  const handleTimeUpdate = () => {
    if (videoRef.current && videoRef.current.duration) {
      const current = videoRef.current.currentTime;
      const total = videoRef.current.duration;
      setProgress(Math.min((current / total) * 100, 100));
    }
  };

  const handleVideoEnded = useCallback(() => {
    if (asking) {
      setCountdown((left) => left ?? ANSWER_TIME);
      return;
    }
    // Hold final logo frame briefly so the user can appreciate the revealed AW logo
    setTimeout(handleFinish, 400);
  }, [asking, handleFinish]);

  useEffect(() => {
    if (countdown === null || greeting) return undefined;
    if (countdown === 0) {
      handleFinish();
      return undefined;
    }
    const timer = setTimeout(() => setCountdown(countdown - 1), 1000);
    return () => clearTimeout(timer);
  }, [countdown, greeting, handleFinish]);

  const enter = async (withSound) => {
    setGreeting(true);
    // Kursor berkedip sampai bunyinya siap; koneksi lambat tidak menahan pengunjung.
    await Promise.race([setSound(withSound), new Promise((resolve) => setTimeout(resolve, 2000))]);
    setTyping(true);
  };

  const handleGreeted = useCallback(() => setTimeout(handleFinish, 450), [handleFinish]);

  // Keyboard shortcut (Escape or Space to skip) & fallback timer
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' || (e.key === ' ' && !e.target.closest('button'))) {
        handleFinish();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    // Fallback timer: a stalled video must never block the visitor (max 8.5s)
    const fallbackTimer = setTimeout(handleVideoEnded, 8500);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      clearTimeout(fallbackTimer);
    };
  }, [handleFinish, handleVideoEnded]);

  // Attempt autoplay with promise catch for stubborn mobile browsers
  useEffect(() => {
    const vid = videoRef.current;
    if (!vid) return;

    const playPromise = vid.play();
    if (playPromise !== undefined) {
      playPromise
        .then(() => {
          setIsReady(true);
        })
        .catch(() => {
          // Autoplay was prevented or stalled, still mark ready
          setIsReady(true);
        });
    }
  }, []);

  return (
    <motion.div
      className="tone-deep fixed inset-0 z-[999999] flex flex-col items-center justify-center bg-[#000000] select-none overflow-hidden cursor-default"
      initial={{ clipPath: 'ellipse(150% 130% at 50% 0%)' }}
      exit={{ clipPath: 'ellipse(150% 0% at 50% 0%)' }}
      transition={{ duration: 0.95, ease: [0.65, 0.05, 0, 1] }}
    >
      {/* Ambient background glow behind the logo */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
        <div className="w-[320px] sm:w-[500px] h-[320px] sm:h-[500px] rounded-full bg-gradient-to-tr from-blue-600/15 via-cyan-400/10 to-purple-600/10 blur-[100px] animate-pulse" />
      </div>

      {greeting && <Typed play={typing} speed={52} text={`Hello, I'm ${firstName}`} onDone={handleGreeted} className="loader-greeting impact" />}

      {/* Main Video Presentation */}
      <div
        className={`relative z-10 w-full max-w-4xl px-4 flex flex-col items-center justify-center transition-opacity duration-300 ${greeting ? 'opacity-0' : ''}`}
        {...(greeting ? { inert: '' } : {})}
      >
        <video
          ref={videoRef}
          className={`w-full aspect-video max-h-[65vh] object-contain transition-opacity duration-500 ${isReady ? 'opacity-100' : 'opacity-0'
            }`}
          autoPlay
          muted
          playsInline
          preload="auto"
          onTimeUpdate={handleTimeUpdate}
          onEnded={handleVideoEnded}
          onError={handleVideoEnded}
        >
          <source src="/images/logo-reveal-loader.mp4" type="video/mp4" />
          <source
            src="/images/Minimalist_logo_line_reveal_anim%E2%80%A6_20260917225901.mp4"
            type="video/mp4"
          />
        </video>

        {/* Minimalist Subtitle & Brand Tagline */}
        <motion.div
          className="mt-6 flex flex-col items-center text-center space-y-2"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4, duration: 0.6 }}
        >
          <span className="text-xs sm:text-sm uppercase tracking-[0.35em] text-white/70 font-mono font-medium">
            ARYA WINATA
          </span>
          <span className="text-[10px] sm:text-xs uppercase tracking-[0.2em] text-white/30 font-light">
            {countdown === null ? 'Loading Experience' : `Opening without sound in ${countdown}`}
          </span>
        </motion.div>

        {/* Minimal Progress Bar */}
        <div className="w-48 sm:w-64 h-[2px] bg-white/10 rounded-full mt-5 overflow-hidden">
          <motion.div
            className="h-full bg-gradient-to-r from-blue-500 via-cyan-400 to-white shadow-[0_0_8px_rgba(56,189,248,0.8)]"
            style={{ width: `${progress}%` }}
            transition={{ ease: 'linear' }}
          />
        </div>

        {asking && (
          <motion.div
            className="mt-8 flex flex-wrap justify-center gap-2"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.8, duration: 0.5 }}
          >
            <ActionButton
              icon={<FaVolumeUp className="w-4 h-4" />}
              onPointerEnter={loadSound}
              onFocus={loadSound}
              onClick={() => enter(true)}
            >
              Enter with sound
            </ActionButton>
            <ActionButton variant="line" icon={<FaVolumeMute className="w-4 h-4" />} onClick={() => enter(false)}>
              Enter without sound
            </ActionButton>
          </motion.div>
        )}
      </div>

      {/* Skip Button in Bottom-Right Corner */}
      {!asking && (
        <motion.button
          type="button"
          onClick={handleFinish}
          className="absolute bottom-6 right-6 z-20 flex items-center gap-2 px-3.5 py-1.5 rounded-full text-[11px] font-mono tracking-widest text-white/40 hover:text-white/90 bg-white/[0.04] hover:bg-white/[0.1] border border-white/10 hover:border-white/30 backdrop-blur-md transition-all duration-200 group"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1.2, duration: 0.5 }}
        >
          <span>SKIP</span>
          <span className="text-white/20 group-hover:text-white/60 text-[9px] border border-white/20 px-1 py-0.2 rounded">
            ESC
          </span>
        </motion.button>
      )}
    </motion.div>
  );
};

export default VideoLoader;
