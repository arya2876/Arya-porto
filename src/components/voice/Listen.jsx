import { useEffect, useState } from 'react';
import { useIsPresent } from 'framer-motion';
import { FaPause, FaPlay } from 'react-icons/fa';
import { pauseVoice, playVoice, useTimes, useVoice } from '../../lib/voice';
import ActionButton from '../fx/ActionButton';
import { VoiceLanguage, VoiceWords } from './VoiceParts';

const clock = (seconds) => `${Math.floor(seconds / 60)}:${String(Math.round(seconds % 60)).padStart(2, '0')}`;

/** Cerita proyek yang dibacakan, dengan teks yang mengikuti suaranya. `story` = nama berkas rekaman. */
const Listen = ({ story }) => {
  const { src, playing, ended, failed, language } = useVoice();
  const times = useTimes(`/audio/stories/${story}.json`);
  const [started, setStarted] = useState(false);
  const isPresent = useIsPresent();
  const file = (id) => `/audio/stories/${story}-${id}.mp3`;
  const active = playing && src === file(language);

  // Menutup panel langsung menghentikan suaranya.
  useEffect(() => {
    if (!isPresent) pauseVoice();
  }, [isPresent]);

  const toggle = () => {
    if (active) return pauseVoice();
    setStarted(true);
    return playVoice(file(language), started ? undefined : 0);
  };

  const label = () => {
    if (active) return 'Pause';
    if (!started) return 'Hear the story';
    return ended ? 'Play again' : 'Keep listening';
  };

  return (
    <div className="listen">
      <div className="listen-bar">
        <ActionButton variant="line" icon={active ? <FaPause className="w-3 h-3" /> : <FaPlay className="w-3 h-3" />} data-sound="" onClick={toggle}>
          {label()}
        </ActionButton>
        <VoiceLanguage onPick={(next) => (active ? playVoice(file(next), 0) : setStarted(false))} />
        <span className="label voice-note">{times && `${clock(times[language].seconds)} · `}AI voice</span>
      </div>
      <div className={`listen-text ${started ? 'is-open' : ''}`}>
        <div>
          {started && failed && <p>The recording can&apos;t be loaded right now.</p>}
          {started && !failed && times && <VoiceWords words={times[language].words} active={active} />}
        </div>
      </div>
    </div>
  );
};

export default Listen;
