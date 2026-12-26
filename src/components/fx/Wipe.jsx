import { useLayoutEffect, useRef } from 'react';
import { gsap, EASE, prefersReducedMotion } from '../../lib/motion';
import { useInViewOnce } from '../../hooks/useInViewOnce';

/**
 * "*kata*" menjadi <em> (serif berwarna), "\n" menjadi baris baru. Word joiner
 * (U+2060) setelah tanda hubung menjaga "real-time" tidak terbelah dua baris.
 */
const rich = (text) =>
  text.replace(/(\w)-(?=\w)/g, '$1-\u2060').split(/(\*[^*]+\*|\n)/).map((part, i) => {
    if (part === '\n') return <br key={i} />;
    if (part.length > 2 && part.startsWith('*') && part.endsWith('*')) return <em key={i}>{part.slice(1, -1)}</em>;
    return part;
  });

const HALF = 0.52;

/**
 * Bungkus tiap baris (menurut pemenggalan browser) dalam .wipe-line. Baris baru
 * dikenali dari posisi vertikal katanya, jadi jumlah baris dan tinggi teks tetap
 * sama selama animasi, juga untuk teks rata tengah.
 */
const splitLines = (el) => {
  const half = parseFloat(getComputedStyle(el).fontSize) / 2;
  const texts = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const ranges = [];
  let last = -Infinity;

  while (texts.nextNode()) {
    const node = texts.currentNode;
    for (const { 0: word, index } of node.data.matchAll(/\S+/g)) {
      const range = document.createRange();
      range.setStart(node, index);
      range.setEnd(node, index + word.length);
      const { bottom } = range.getBoundingClientRect();
      if (bottom - last > half) ranges.push(range);
      else ranges[ranges.length - 1].setEnd(node, index + word.length);
      last = bottom;
    }
  }

  const lines = ranges.map((range) => {
    const words = document.createElement('span');
    words.append(range.cloneContents());
    // Baris yang seluruhnya di dalam <em> kehilangan pembungkusnya saat disalin.
    const { parentNode } = range.commonAncestorContainer;
    if (parentNode !== el && el.contains(parentNode)) {
      const em = parentNode.cloneNode();
      em.append(...words.childNodes);
      words.append(em);
    }
    const block = document.createElement('span');
    block.className = 'wipe-block';
    const line = document.createElement('span');
    line.className = 'wipe-line';
    line.append(words, block);
    return { line, words, block };
  });
  el.replaceChildren(...lines.map(({ line }) => line));
  return lines;
};

const WipeText = ({ as: Tag, text, play, from, align, color, delay, stagger, className, ...rest }) => {
  const ref = useRef(null);
  const seen = useInViewOnce(ref);
  const ready = play ?? seen;
  const still = prefersReducedMotion();

  useLayoutEffect(() => {
    if (!ready || still) return undefined;
    // Teks hanya dipecah selama animasi; sesudahnya DOM kembali utuh sehingga
    // tetap mengalir normal saat layar diubah ukurannya.
    const el = ref.current;
    const html = el.innerHTML;
    const restore = () => (el.innerHTML = html);
    const timeline = gsap.timeline({ onComplete: restore });
    const [near, far] = from === 'right' ? ['100% 50%', '0% 50%'] : ['0% 50%', '100% 50%'];

    splitLines(el).forEach(({ words, block }, i) => {
      const at = delay + i * stagger;
      gsap.set(words, { autoAlpha: 0 });
      timeline
        .fromTo(block, { scaleX: 0, transformOrigin: near }, { scaleX: 1, duration: HALF, ease: EASE }, at)
        .set(words, { autoAlpha: 1 }, at + HALF)
        .set(block, { transformOrigin: far }, at + HALF)
        .to(block, { scaleX: 0, duration: HALF, ease: EASE }, at + HALF + 0.03);
    });

    return () => {
      timeline.kill();
      restore();
    };
  }, [ready, still, from, delay, stagger]);

  return (
    <Tag
      ref={ref}
      className={`wipe ${align ? `wipe--${align}` : ''} ${className}`}
      style={color ? { '--wipe': color } : undefined}
      data-armed={ready || still ? undefined : ''}
      {...rest}
    >
      {rich(text)}
    </Tag>
  );
};

/**
 * Teks yang dibuka baris demi baris oleh blok warna saat masuk layar.
 * `key={text}`: splitLines mengubah isi elemen di luar kendali React, jadi teks
 * baru (mis. data dari Supabase tiba) harus memasang elemen baru.
 */
const Wipe = ({ as = 'p', text = '', from = 'left', delay = 0, stagger = 0.09, className = '', ...rest }) =>
  text ? (
    <WipeText key={text} as={as} text={text} from={from} delay={delay} stagger={stagger} className={className} {...rest} />
  ) : null;

export default Wipe;
