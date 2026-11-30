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

/** Flor/trevo: n pétalas (arcos) em volta do centro. */
const petals = (n, rIn, rArc) => {
  const pts = [];
  for (let i = 0; i < n; i++) { const a = (-90 + (i * 360) / n) * Math.PI / 180; pts.push([12 + rIn * Math.cos(a), 12 + rIn * Math.sin(a)]); }
  let d = `M${P(pts[0][0])} ${P(pts[0][1])}`;
  for (let i = 1; i <= n; i++) { const q = pts[i % n]; d += `A${rArc} ${rArc} 0 1 1 ${P(q[0])} ${P(q[1])}`; }
  return d + 'Z';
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
  ['traco', 'Traço (nota)', 'M5 10.4h14v3.2H5Z'],
  ['pontinho', 'Quadradinho', 'M9 9h6v6H9Z'],
  ['oval', 'Oval', 'M12 4.8c3 0 5 3.2 5 7.2s-2 7.2-5 7.2-5-3.2-5-7.2 2-7.2 5-7.2Z'],
  ['retangulo', 'Retângulo', 'M4.5 8h15v8h-15Z'],
  ['meialua', 'Semicírculo', 'M4.5 15a7.5 7.5 0 0 1 15 0Z'],
  ['arco', 'Arco', 'M6 19.5V11a6 6 0 0 1 12 0v8.5Z'],
  ['anel', 'Anel', 'M12 4.8a7.2 7.2 0 1 0 0 14.4a7.2 7.2 0 1 0 0-14.4Zm0 4a3.2 3.2 0 1 1 0 6.4a3.2 3.2 0 1 1 0-6.4Z'],
  ['triangulobaixo', 'Triângulo para baixo', poly(3, 8.6, 90, 10.6)],
  ['xis', 'X', 'M7.2 4.6L12 9.4l4.8-4.8 2.6 2.6-4.8 4.8 4.8 4.8-2.6 2.6-4.8-4.8-4.8 4.8-2.6-2.6 4.8-4.8-4.8-4.8Z'],
  ['asterisco', 'Asterisco', star(6, 8.8, 2.4)],
  ['estrela6', 'Estrela de 6', star(6, 8.8, 4.6)],
  ['estrela8', 'Estrela de 8', star(8, 8.8, 5.4)],
  ['sol', 'Sol', star(12, 8.8, 6.6)],
  ['flor', 'Flor', petals(5, 3.6, 3.4)],
  ['trevo', 'Trevo', petals(4, 3.4, 3.6)],
  ['folha', 'Folha', 'M5 19C5 10 10 5 19 5c0 9-5 14-14 14Z'],
  ['arvore', 'Árvore', 'M12 3.5l6 8h-2.5l3.5 5H13v3.5h-2v-3.5H5l3.5-5H6Z'],
  ['cogumelo', 'Cogumelo', 'M4.5 12a7.5 7.5 0 0 1 15 0ZM9.8 12h4.4v7h-4.4Z'],
  ['chama', 'Chama', 'M12 3.8c3.8 3.4 6 6.4 6 9.7a6 6 0 0 1-12 0c0-2.2 1.2-3.9 2.6-5.2c.2 1.8 1.1 3 2.4 3.5C10.6 9 11 6.4 12 3.8Z'],
  ['raio', 'Raio', 'M13.5 3.5L6 13.5h5.2L10 20.5l8-10.5h-5.4Z'],
  ['casa', 'Casa', 'M4.5 11L12 4.5l7.5 6.5v8.5h-15Z'],
  ['sino', 'Sino', 'M12 4c3.3 0 5.5 2.6 5.5 6v4l1.8 2.5H4.7L6.5 14v-4C6.5 6.6 8.7 4 12 4ZM10 18.5h4a2 2 0 0 1-4 0Z'],
  ['escudo', 'Escudo', 'M12 3.8l7 2.6v5.1c0 4.3-3 7.4-7 8.7c-4-1.3-7-4.4-7-8.7V6.4Z'],
  ['etiqueta', 'Etiqueta', 'M4.5 4.5h7.2l7.8 7.8-7.2 7.2-7.8-7.8Z'],
  ['balao', 'Balão de fala', 'M5 5.5h14v10h-8l-4 3.5v-3.5H5Z'],
  ['olho', 'Olho', 'M3.5 12C6 8 9 6.5 12 6.5s6 1.5 8.5 5.5c-2.5 4-5.5 5.5-8.5 5.5S6 16 3.5 12Z'],
  ['gema', 'Gema', 'M7.5 5h9l3.5 4.5L12 19.5 4 9.5Z'],
  ['ampulheta', 'Ampulheta', 'M6.5 4.5h11L12 12l5.5 7.5h-11L12 12Z'],
  ['bandeira', 'Bandeira', 'M6 4.5h11l-2.5 4 2.5 4H8v7H6Z'],
  ['alfinete', 'Alfinete de mapa', 'M12 20.5s-6-5.6-6-10.5a6 6 0 0 1 12 0c0 4.9-6 10.5-6 10.5Z'],
  ['coroa', 'Coroa', 'M4.5 8.5l4 3.5L12 6l3.5 6 4-3.5-1.5 9.5h-12Z'],
  ['seta', 'Seta', 'M4.5 9.5h8v-4l7 6.5-7 6.5v-4h-8Z'],
  ['setacima', 'Seta para cima', 'M9.5 19.5v-8h-4L12 4.5l6.5 7h-4v8Z'],
  ['chevron', 'Chevron', 'M7 4.5h5l6 7.5-6 7.5H7l6-7.5Z'],
  ['livro', 'Livro', 'M4.5 5.5c2.5-.8 5-.6 7.5 1 2.5-1.6 5-1.8 7.5-1v13c-2.5-.8-5-.6-7.5 1-2.5-1.6-5-1.8-7.5-1Z'],
  ['xicara', 'Xícara', 'M5 8h11v6a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5ZM16 9.5h1.5a2.5 2.5 0 0 1 0 5H16Z'],
  ['gato', 'Gato', 'M6 5l3 3.2h6L18 5v8a6 6 0 0 1-12 0Z'],
  ['peixe', 'Peixe', 'M3.5 12c2.5-3.5 6-5 9-5c3.5 0 5.5 2.5 6.5 5c-1 2.5-3 5-6.5 5c-3 0-6.5-1.5-9-5ZM19 12l2.5-3v6Z'],
  ['nota', 'Nota musical', 'M10 16.5V5.5l8-1.5v10.5M10 16.5a2.5 2.5 0 1 1-5 0a2.5 2.5 0 1 1 5 0ZM18 14.5a2.5 2.5 0 1 1-5 0a2.5 2.5 0 1 1 5 0Z'],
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

/** Ícones Phosphor em uso: nome → [vazado, preenchido] (conteúdo do svg 256×256). */
export const PH = {};
export const registerIcons = (o) => Object.assign(PH, o || {});
const escT = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/** SVG de um símbolo. filled = concluído. shape "txt:X" usa uma letra ou emoji como símbolo. */
export function svg(shape, color, filled, size = 20) {
  const c = inkify(color);
  if (typeof shape === 'string' && shape.startsWith('txt:')) {
    const ch = escT([...shape.slice(4)].slice(0, 2).join('') || '•');
    return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true">${filled ? `<circle cx="12" cy="12" r="10" fill="${c}"/>` : `<circle cx="12" cy="12" r="10" fill="none" stroke="${c}" stroke-width="1.2" stroke-dasharray="2 2.4" opacity=".55"/>`}<text x="12" y="12.6" text-anchor="middle" dominant-baseline="middle" font-size="12" font-family="Jost, system-ui, sans-serif" font-weight="500" style="fill:${filled ? 'var(--paper)' : c}">${ch}</text></svg>`;
  }
  if (typeof shape === 'string' && shape.startsWith('ph:')) {
    const ic = PH[shape.slice(3)];
    if (!ic) return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true"><circle cx="12" cy="12" r="7" fill="none" stroke="${c}" stroke-width="1.4" stroke-dasharray="2 2"/></svg>`;
    return `<svg viewBox="0 0 256 256" width="${size}" height="${size}" aria-hidden="true" style="fill:${c}">${filled ? ic[1] : ic[0]}</svg>`;
  }
  const d = MAP[shape] || MAP.circulo;
  return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true"><path d="${d}" fill="${filled ? c : 'none'}" fill-rule="evenodd" stroke="${c}" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
}
export { safeColor };
