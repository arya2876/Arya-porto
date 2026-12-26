/**
 * Sampul, foto artis, dan player resmi Spotify, tanpa API key. Aturan Spotify:
 * gambar selalu dimuat dari server mereka, tampil utuh, dan disertai logo + link.
 */
const OEMBED = 'https://open.spotify.com/oembed?url=';
const PLAYER_API = 'https://open.spotify.com/embed/iframe-api/v1';
const PATIENCE = 12000; // ms menunggu player-nya siap

// Sesekali Spotify menolak satu permintaan, jadi yang gagal diulang dulu.
const requestArtwork = async (link, retries = 2) => {
  try {
    const res = await fetch(OEMBED + encodeURIComponent(link));
    if (!res.ok) throw new Error(`Spotify menjawab ${res.status}`);
    return (await res.json()).thumbnail_url;
  } catch (error) {
    if (!retries) throw error;
    await new Promise((resolve) => setTimeout(resolve, 1500));
    return requestArtwork(link, retries - 1);
  }
};

const artwork = {};
/** Alamat gambar untuk link lagu (sampul album) atau link artis (fotonya). */
export const fetchArtwork = (link) => (artwork[link] ??= requestArtwork(link));

/** Sampul 640 px. Pola alamatnya tidak didokumentasikan: sediakan yang 300 px saat gagal. */
export const largeCover = (image) => image.replace('ab67616d00001e02', 'ab67616d0000b273');

/** Warna paling hidup di sampul, atau undefined bila sampulnya hitam-putih. */
export const vividColor = (image) => {
  const size = 24;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  context.drawImage(image, 0, 0, size, size);
  const { data } = context.getImageData(0, 0, size, size);

  let color;
  let best = 40; // selisih kanal minimal supaya tidak terhitung abu-abu
  for (let i = 0; i < data.length; i += 4) {
    const rgb = [data[i], data[i + 1], data[i + 2]];
    const chroma = Math.max(...rgb) - Math.min(...rgb);
    if (chroma > best) {
      best = chroma;
      color = `rgb(${rgb.join(' ')})`;
    }
  }
  return color;
};

let api;
/** Skrip resminya, atau undefined kalau tidak tiba; dicoba lagi pada klik berikutnya. */
const loadApi = () => {
  api ??= new Promise((resolve) => {
    const script = document.createElement('script');
    const finish = (spotify) => {
      clearTimeout(timer);
      resolve(spotify);
      if (spotify) return;
      api = undefined;
      window.SpotifyIframeConfig = undefined; // tanda "sudah dipasang" milik skripnya
      script.remove();
    };
    const timer = setTimeout(finish, PATIENCE);
    window.onSpotifyIframeApiReady = finish;
    script.src = PLAYER_API;
    script.onerror = () => finish();
    document.head.append(script);
  });
  return api;
};

/**
 * Pasang player berisi `link` di dalam `host`. Selesai saat siap diputar, atau dengan
 * undefined kalau Spotify tidak menjawab. `onPlaying(boolean)` dipanggil tiap mulai dan berhenti.
 *
 * Satu player untuk satu lagu: kalau lagunya diganti di player yang sama, tiap lagu
 * masuk ke riwayat browser dan tombol Back harus ditekan sebanyak itu.
 */
export const createPlayer = async (host, link, onPlaying) => {
  const spotify = await loadApi();
  if (!spotify) return undefined;
  // Spotify mengganti elemen ini dengan iframe, jadi jangan pakai elemen milik React.
  const slot = document.createElement('div');
  host.replaceChildren(slot);
  return new Promise((resolve) => {
    setTimeout(resolve, PATIENCE);
    spotify.createController(slot, { url: link, width: '100%', height: 80, theme: 'dark' }, (player) => {
      let playing = false;
      host.querySelector('iframe')?.setAttribute('loading', 'eager'); // tur memuatnya jauh sebelum terlihat
      player.addListener('playback_update', ({ data }) => {
        const now = !data.isPaused && data.position < data.duration; // saat lagunya habis isPaused tetap false
        if (now === playing) return;
        playing = now;
        onPlaying(playing);
      });
      player.addListener('ready', () => resolve(player));
    });
  });
};
