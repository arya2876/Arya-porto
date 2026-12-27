import { prefersReducedMotion } from '../../lib/motion';

const RATE = 20; // contoh keras suara per detik, sama dengan `levels` di radio-en.json
const BAR = 7; // px per batang gelombang, termasuk celahnya
const FOLDED = -90; // derajat: kartu terlipat, sejajar dengan pandangan
const SWAY = 9; // derajat per layar-per-detik scroll
const limit = (value, max) => Math.max(-max, Math.min(max, value));

/**
 * Gerak kartu Team Radio. Kartunya menggantung pada engsel di tepi atas: jatuh
 * terbuka, berayun mengikuti laju scroll, dan terlipat lagi saat ditutup.
 * Gelombangnya digambar dari keras-pelannya suara yang sedang terdengar.
 *
 * `live.current` = { on: () => sedang terdengar, time: () => detik, level: (n) => 0..1, closing }.
 */
export const moveCard = (card, canvas, live) => {
  if (prefersReducedMotion()) return undefined;
  const context = canvas.getContext('2d');
  let ratio = 1;
  let red;
  const resize = () => {
    ratio = Math.min(2, window.devicePixelRatio);
    canvas.width = canvas.clientWidth * ratio;
    canvas.height = canvas.clientHeight * ratio;
    red = context.createLinearGradient(0, 0, 0, canvas.height);
    red.addColorStop(0, 'rgba(240, 38, 61, 0.25)');
    red.addColorStop(0.7, 'rgba(240, 38, 61, 0.9)');
    red.addColorStop(1, '#ff6b7b');
  };
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);

  // Contoh terbaru masuk dari kanan dan bergeser ke kiri.
  const drawWave = (now, level, power) => {
    const { width, height } = canvas;
    const step = BAR * ratio;
    context.clearRect(0, 0, width, height);
    context.fillStyle = red;
    for (let i = 0; i * step < width + step; i += 1) {
      const size = level(Math.floor(now) - i) * power * height;
      context.fillRect(width - (i + (now % 1)) * step, height - size, step - 2 * ratio, size);
    }
  };

  let raf = 0;
  let last = performance.now();
  let page = window.scrollY;
  let tilt = FOLDED;
  let speed = 0;
  let power = 0;
  const tick = (now) => {
    raf = requestAnimationFrame(tick);
    // Waktu frame pertama bisa lebih tua dari saat kartunya dipasang, jadi selisihnya bisa negatif.
    const delta = Math.min(1 / 30, Math.max(0, now - last) / 1000) || 1 / 60;
    last = now;
    const { on, time, level, closing } = live.current;

    // Pegas: kartu tertarik ke sudut tujuannya, lewat sedikit, lalu diam.
    const pace = (window.scrollY - page) / window.innerHeight / delta;
    page = window.scrollY;
    const target = closing ? FOLDED : limit(-pace * SWAY, 30);
    speed += ((target - tilt) * (closing ? 240 : 105) - speed * (closing ? 22 : 7.5)) * delta;
    tilt += speed * delta;
    card.style.transform = `perspective(56rem) rotateX(${tilt.toFixed(2)}deg)`;

    // Saat dijeda, gelombangnya surut dulu lalu tidak digambar lagi.
    if (!on() && power < 0.005) return;
    power += ((on() ? 1 : 0) - power) * Math.min(1, delta * 8);
    canvas.parentElement.style.setProperty('--loud', (level(Math.floor(time() * RATE)) * power).toFixed(2));
    drawWave(time() * RATE, level, power);
  };
  tick(last); // langsung, supaya kartunya sudah terlipat saat pertama kali digambar
  return () => {
    cancelAnimationFrame(raf);
    observer.disconnect();
  };
};
