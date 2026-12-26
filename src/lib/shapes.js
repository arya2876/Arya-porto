/** Bentuk panel bertakik sebagai path SVG dalam piksel (sudut tidak ikut melar). */

const roundedPolygon = (points, radius) => {
  const n = points.length;
  const toward = (from, to, r) => {
    const dx = to[0] - from[0];
    const dy = to[1] - from[1];
    const len = Math.hypot(dx, dy) || 1;
    const d = Math.min(r, len / 2);
    return [from[0] + (dx / len) * d, from[1] + (dy / len) * d];
  };
  const f = (p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`;

  return `${points
    .map((p, i) => {
      const a = toward(p, points[(i - 1 + n) % n], radius);
      const b = toward(p, points[(i + 1) % n], radius);
      return `${i === 0 ? 'M' : 'L'}${f(a)}Q${f(p)} ${f(b)}`;
    })
    .join('')}Z`;
};

/** Kartu dengan takik di kanan bawah untuk label; `flip` memindahkannya ke kiri atas. */
export const cardPath = (w, h, { notchW = w * 0.55, notchH = 40, slant = 30, r = 14, inset = 0.5, flip = false } = {}) => {
  const points = [
    [inset, inset],
    [w - inset, inset],
    [w - inset, h - notchH],
    [w - notchW + slant, h - notchH],
    [w - notchW, h - inset],
    [inset, h - inset],
  ];
  return roundedPolygon(flip ? points.map(([x, y]) => [w - x, h - y]) : points, r);
};

/** Panel footer: bagian tengah menonjol ke atas dan ke bawah. */
export const panelPath = (w, h, { tabW, tabH, footW, footH, slant, r }) => {
  const c = w / 2;
  return roundedPolygon(
    [
      [0, tabH],
      [c - tabW / 2 - slant, tabH],
      [c - tabW / 2, 0],
      [c + tabW / 2, 0],
      [c + tabW / 2 + slant, tabH],
      [w, tabH],
      [w, h - footH],
      [c + footW / 2 + slant, h - footH],
      [c + footW / 2, h],
      [c - footW / 2, h],
      [c - footW / 2 - slant, h - footH],
      [0, h - footH],
    ],
    r
  );
};
