// Símbolos: cada um tem versão vazada (a fazer) e preenchida (feito).
const P = (n) => n.toFixed(2);
const poly = (n, r, rot, cy = 12) => {
  const p = [];
  for (let i = 0; i < n; i++) { const a = (rot + (i * 360) / n) * Math.PI / 180; p.push(P(12 + r * Math.cos(a)) + ' ' + P(cy + r * Math.sin(a))); }
  return 'M' + p.join('L') + 'Z';
};
const star = (n, ro, ri, cy = 12) => {
  const p = [];
  for (let i = 0; i < n * 2; i++) { const r = i % 2 ? ri : ro, a = (-90 + (i * 180) / n) * Math.PI / 180; p.push(P(12 + r * Math.cos(a)) + ' ' + P(cy + r * Math.sin(a))); }
  return 'M' + p.join('L') + 'Z';
};

export const SHAPES = [
  ['circulo', 'Círculo', 'M5 12a7 7 0 1 0 14 0a7 7 0 1 0-14 0Z'],
  ['ponto', 'Ponto', 'M8.5 12a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0-7 0Z'],
  ['quadrado', 'Quadrado', 'M5.5 5.5h13v13h-13Z'],
  ['arredondado', 'Quadrado arredondado', 'M9 5h6a4 4 0 0 1 4 4v6a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4V9a4 4 0 0 1 4-4Z'],
  ['triangulo', 'Triângulo', poly(3, 8.6, -90, 13.4)],
  ['losango', 'Losango', 'M12 3.6L20.4 12L12 20.4L3.6 12Z'],
  ['pentagono', 'Pentágono', poly(5, 8.2, -90, 12.6)],
  ['hexagono', 'Hexágono', poly(6, 8, -90)],
  ['octogono', 'Octógono', poly(8, 7.8, 22.5)],
  ['estrela', 'Estrela', star(5, 8.8, 3.7, 12.8)],
  ['brilho', 'Brilho', star(4, 8.8, 2.7)],
  ['coracao', 'Coração', 'M12 19.6C6.4 15.9 4 13.1 4 9.6a4 4 0 0 1 8-1.2a4 4 0 0 1 8 1.2c0 3.5-2.4 6.3-8 10Z'],
  ['gota', 'Gota', 'M12 3.6c2.9 3.7 6 7.1 6 10.5a6 6 0 0 1-12 0c0-3.4 3.1-6.8 6-10.5Z'],
  ['lua', 'Lua', 'M16 5.07A8 8 0 1 0 16 18.93A7.5 7.5 0 0 1 16 5.07Z'],
  ['nuvem', 'Nuvem', 'M7.2 18.5a4 4 0 0 1-.6-7.96a5.6 5.6 0 0 1 10.8-.9a4.5 4.5 0 0 1 .1 8.86Z'],
  ['marcador', 'Marcador', 'M7 4.5h10v15l-5-3.8l-5 3.8Z'],
  ['cruz', 'Cruz', 'M9.6 4.5h4.8v5.1h5.1v4.8h-5.1v5.1H9.6v-5.1H4.5V9.6h5.1Z'],
  ['pilula', 'Pílula', 'M8 8h8a4 4 0 0 1 0 8H8a4 4 0 0 1 0-8Z'],
];
const MAP = Object.fromEntries(SHAPES.map((s) => [s[0], s[2]]));

export const COLORS = [
  ['#1d1c1a', 'Preto'], ['#77736b', 'Grafite'], ['#b53b2c', 'Vermelho'], ['#bf6a3d', 'Terracota'],
  ['#c49518', 'Mostarda'], ['#7a7d34', 'Oliva'], ['#3d7a52', 'Verde'], ['#2f6f78', 'Petróleo'],
  ['#2f55a4', 'Azul'], ['#6c4a9a', 'Roxo'], ['#c4577f', 'Rosa'], ['#7a5638', 'Marrom'],
];

const safeColor = (c) => (/^#[0-9a-f]{3,8}$/i.test(c || '') ? c : '#1d1c1a');
/** Cores quase pretas seguem a cor do texto (ficam claras no modo escuro). */
export function inkify(c) {
  const h = safeColor(c);
  if (h.length < 7) return h;
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  return r * 0.299 + g * 0.587 + b * 0.114 < 48 ? 'currentColor' : h;
}

/** SVG de um símbolo. filled = concluído. */
export function svg(shape, color, filled, size = 20) {
  const d = MAP[shape] || MAP.circulo, c = inkify(color);
  return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true"><path d="${d}" fill="${filled ? c : 'none'}" stroke="${c}" stroke-width="1.6" stroke-linejoin="round"/></svg>`;
}
export { safeColor };
