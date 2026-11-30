// Capas dos cadernos: cor, estampa nativa ou imagem; lombada, etiqueta e elástico opcionais.
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const hex = (c) => (/^#[0-9a-f]{6}$/i.test(c || '') ? c : null);

export const COVER_COLORS = [
  ['#3f5a4a', 'Sálvia escura'], ['#8fa58b', 'Sálvia'], ['#c98f86', 'Rosa antigo'], ['#e6c9c0', 'Rosa claro'],
  ['#6e2f3a', 'Vinho'], ['#b8643b', 'Terracota'], ['#d4a843', 'Mostarda'], ['#c2a27c', 'Kraft'],
  ['#2b3a55', 'Marinho'], ['#7d97b5', 'Azul nublado'], ['#9b8bb4', 'Lavanda'], ['#1d1c1a', 'Preto'],
  ['#e9e3d6', 'Linho'], ['#f4efe6', 'Creme'],
];

/** Escurece (amt < 0) ou clareia (amt > 0) uma cor. */
export function shade(c, amt) {
  const h = hex(c) || '#3f5a4a';
  const n = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const t = amt < 0 ? 0 : 255, a = Math.abs(amt);
  return '#' + n.map((v) => Math.round(v + (t - v) * a).toString(16).padStart(2, '0')).join('');
}
const light = (c) => { const h = hex(c) || '#000000'; const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); return r * 0.299 + g * 0.587 + b * 0.114 > 170; };
const svgUrl = (s) => `url('data:image/svg+xml,${encodeURIComponent(s).replace(/'/g, '%27')}')`;

export const PATTERNS = [
  ['liso', 'Liso'], ['linhas', 'Pautado'], ['pontos', 'Pontilhado'], ['grade', 'Quadriculado'], ['listras', 'Listras'],
  ['xadrez', 'Xadrez'], ['ondas', 'Ondas'], ['flores', 'Florzinhas'], ['folhas', 'Folhagem'], ['ceu', 'Céu'], ['terrazzo', 'Terrazzo'], ['kraft', 'Kraft'],
];

function patternBg(p, c) {
  const ink = light(c) ? 'rgba(29,28,26,.16)' : 'rgba(255,255,255,.3)';
  const inkS = light(c) ? '#1d1c1a' : '#ffffff';
  switch (p) {
    case 'linhas': return `repeating-linear-gradient(0deg, transparent 0 11px, ${ink} 11px 12px), ${c}`;
    case 'pontos': return `radial-gradient(${ink} 1.3px, transparent 1.6px) 0 0/12px 12px, ${c}`;
    case 'grade': return `linear-gradient(${ink} 1px, transparent 1px) 0 0/12px 12px, linear-gradient(90deg, ${ink} 1px, transparent 1px) 0 0/12px 12px, ${c}`;
    case 'listras': return `repeating-linear-gradient(45deg, ${c} 0 9px, ${shade(c, light(c) ? -0.08 : 0.16)} 9px 18px)`;
    case 'xadrez': return `linear-gradient(90deg, ${ink} 50%, transparent 0) 0 0/18px 18px, linear-gradient(${ink} 50%, transparent 0) 0 0/18px 18px, ${c}`;
    case 'ondas': return `${svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" width="40" height="16"><path d="M0 8c5 0 5-5 10-5s5 5 10 5 5 5 10 5 5-5 10-5" fill="none" stroke="${inkS}" stroke-opacity=".35" stroke-width="1.2"/></svg>`)} 0 0/40px 16px, ${c}`;
    case 'flores': {
      const f = (x, y) => [0, 72, 144, 216, 288].map((a) => `<circle cx="${x + 3.2 * Math.cos(a * Math.PI / 180)}" cy="${y + 3.2 * Math.sin(a * Math.PI / 180)}" r="2.2"/>`).join('') + `<circle cx="${x}" cy="${y}" r="1.5" fill="${shade(c, -0.2)}"/>`;
      return `${svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" width="44" height="44"><g fill="${inkS}" fill-opacity=".55">${f(11, 11)}${f(33, 33)}</g></svg>`)} 0 0/44px 44px, ${c}`;
    }
    case 'folhas': return `${svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48"><g fill="none" stroke="${inkS}" stroke-opacity=".4" stroke-width="1.1"><path d="M8 40C14 30 20 22 30 14"/><path d="M14 31c-4-1-6-4-6-7 3 0 6 2 6 7zM19 25c4 0 6-2 7-5-3-1-6 1-7 5zM22 21c-4-1-5-4-5-7 3 0 5 3 5 7z"/></g></svg>`)} 0 0/48px 48px, ${c}`;
    case 'ceu': return `${svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" width="60" height="60"><g fill="${inkS}" fill-opacity=".7"><circle cx="8" cy="10" r=".9"/><circle cx="40" cy="6" r=".6"/><circle cx="52" cy="30" r=".9"/><circle cx="22" cy="44" r=".7"/><circle cx="46" cy="52" r=".5"/><path d="M27 20l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9Z"/></g></svg>`)} 0 0/60px 60px, ${c}`;
    case 'terrazzo': {
      const cs = [shade(c, -0.25), shade(c, 0.35), '#fbfaf7', shade(c, -0.1)];
      const bits = [[6, 8, 3, 2], [30, 5, 2.4, 1.6], [48, 18, 3.4, 2], [16, 30, 2, 1.4], [38, 36, 3, 2.2], [8, 50, 2.6, 1.8], [52, 50, 2, 1.4], [26, 52, 1.6, 1.2]];
      return `${svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" width="60" height="60">${bits.map(([x, y, rx, ry], i) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" transform="rotate(${i * 37} ${x} ${y})" fill="${cs[i % 4]}" fill-opacity=".8"/>`).join('')}</svg>`)} 0 0/60px 60px, ${c}`;
    }
    case 'kraft': return `radial-gradient(rgba(60,40,20,.18) .8px, transparent 1px) 0 0/7px 7px, radial-gradient(rgba(255,255,255,.18) .8px, transparent 1px) 3px 4px/9px 9px, ${c}`;
    default: return c;
  }
}

const okImg = (s) => typeof s === 'string' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(s);

export function defaultCover(i = 0) {
  return { kind: 'cor', color: COVER_COLORS[(i * 5) % 12][0], pattern: 'liso', spine: true, label: 'retangulo', labelPos: 'meio', labelFont: 'sans', labelStyle: 'cracha', labelTop: 'OLÁ', labelSub: 'meu nome é', labelTopColor: '#d23a2c', band: false };
}

/** HTML da capa. img: dataURL da imagem (guardada à parte). */
export function coverHTML(b, img, i = 0) {
  const c = { ...defaultCover(i), ...(b.cover || {}) };
  const color = hex(c.color) || '#3f5a4a';
  let bg = color;
  if (c.kind === 'estampa') bg = patternBg(c.pattern, color);
  if (c.kind === 'imagem' && okImg(img)) bg = `url('${img}') center/cover no-repeat, ${color}`;
  const spine = c.spine ? `<span class="cv-spine" style="background:${hex(c.spineColor) || shade(color, -0.28)}"></span>` : '';
  const band = c.band ? `<span class="cv-band" style="background:${hex(c.bandColor) || '#1d1c1a'}"></span>` : '';
  const text = c.labelText != null && c.labelText !== '' ? c.labelText : b.name;
  let label = '';
  if (c.label && c.label !== 'nenhuma') {
    const body = `<span class="cv-name">${esc(c.labelHide ? '' : text)}</span>`;
    label = c.labelStyle === 'cracha'
      ? `<span class="cv-label cracha cv-${c.label} pos-${c.labelPos || 'meio'}${c.labelFont === 'serif' ? ' serif' : ''}"><span class="cv-top" style="background:${hex(c.labelTopColor) || '#d23a2c'}">${c.labelTop ? `<b>${esc(c.labelTop)}</b>` : ''}${c.labelSub ? `<i>${esc(c.labelSub)}</i>` : ''}</span>${body}</span>`
      : `<span class="cv-label cv-${c.label} pos-${c.labelPos || 'alto'}${c.labelFont === 'serif' ? ' serif' : ''}">${body}</span>`;
  }
  return `<span class="cover${c.spine ? ' sp' : ''}" style="background:${bg}">${spine}${band}${label}</span>`;
}

/** Reduz a imagem para caber na nuvem: 3:4, até 540×720, JPEG. */
export async function resizeImage(file) {
  const url = URL.createObjectURL(file);
  try {
    const im = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const W = 540, H = 720, r = Math.max(W / im.width, H / im.height);
    const w = im.width * r, h = im.height * r;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    cv.getContext('2d').drawImage(im, (W - w) / 2, (H - h) / 2, w, h);
    let q = 0.78, out = cv.toDataURL('image/jpeg', q);
    while (out.length > 180000 && q > 0.4) { q -= 0.1; out = cv.toDataURL('image/jpeg', q); }
    return out;
  } finally { URL.revokeObjectURL(url); }
}
