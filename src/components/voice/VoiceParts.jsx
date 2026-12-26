import { useMemo } from 'react';
import { setLanguage, useSpoken, useVoice } from '../../lib/voice';
import './voice.css';

const LANGUAGES = { en: 'English', id: 'Bahasa Indonesia' };

/** Teks rekaman; tiap kata menyala saat diucapkan. */
export const VoiceWords = ({ words, active }) => {
  const { language } = useVoice();
  const at = useSpoken(
    useMemo(() => words.map(([, start]) => start), [words]),
    active
  );
  return (
    <p lang={language} className="voice-words">
      {words.map(([word], i) => (
        <span key={i} className={i < at ? 'is-said' : i === at ? 'is-now' : undefined}>
          {word}{' '}
        </span>
      ))}
    </p>
  );
};

/** Pilihan bahasa, sama untuk semua rekaman. `onPick(bahasa)` dipanggil di dalam klik. */
export const VoiceLanguage = ({ onPick }) => {
  const { language } = useVoice();
  const pick = (next) => {
    if (next === language) return;
    setLanguage(next);
    onPick(next);
  };
  return (
    <span className="voice-language" role="group" aria-label="Voice language">
      {Object.entries(LANGUAGES).map(([id, name]) => (
        <button key={id} type="button" className="chip label" aria-label={name} aria-pressed={id === language} onClick={() => pick(id)}>
          {id}
        </button>
      ))}
    </span>
  );
};
