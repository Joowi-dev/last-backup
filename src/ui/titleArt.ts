// Escena de la portada: azotea frente a la Torre Halcyon, de noche y con lluvia. Todo se dibuja aquí,
// en lienzos de baja resolución. Es más ancha que el menú para cubrir pantallas que no sean 16:9.
import type Phaser from 'phaser';
import { Rng } from '../core/rng';
import { HEROES, type HeroId } from '../data/heroes';

/** Tamaño de la escena y posición del menú de 640x360 dentro de ella. */
export const ART = { width: 1000, height: 480, left: 180, top: 60 } as const;

export const TitleTex = {
  sky: 'title_sky',
  tower: 'title_tower',
  middle: 'title_middle',
  near: 'title_near',
  roof: 'title_roof',
  sign: 'title_sign',
  logo: 'title_logo',
  veil: 'title_veil',
} as const;

/** Poses del viento de la figura de la portada, en bucle: columnas de titleheroes.png. */
const HERO_WIND = [0, 1, 1, 0, 2, 2] as const;
const HERO_POSES = 3;

/** Fotograma de titleheroes.png del protagonista elegido en el paso `step` de la animación. */
export const titleHeroFrame = (id: HeroId, step: number): number =>
  HEROES.findIndex((hero) => hero.id === id) * HERO_POSES +
  (HERO_WIND[step % HERO_WIND.length] ?? 0);
/** El logotipo se dibuja a mayor resolución que el resto, para que quede nítido. */
export const LOGO_SCALE = 4;

/**
 * Rótulos de neón: posición en la escena, tamaño, color, texto y la letra fundida (-1 si no hay).
 * Van sueltos para que parpadeen.
 */
export const SIGNS = [
  { x: 480, y: 246, width: 15, height: 74, color: '#ff2bd6', text: 'ホテル', dead: 1 },
  { x: 792, y: 214, width: 17, height: 92, color: '#28f0ff', text: 'ラーメン', dead: -1 },
  { x: 544, y: 296, width: 30, height: 20, color: '#ffd23f', text: 'バー', dead: -1 },
  { x: 92, y: 210, width: 16, height: 80, color: '#28f0ff', text: 'カラオケ', dead: -1 },
  { x: 880, y: 230, width: 15, height: 70, color: '#ff2bd6', text: 'クラブ', dead: 2 },
] as const;
/** Margen del lienzo de cada rótulo alrededor de la caja, para el halo. */
export const SIGN_PAD = 8;

type Context = CanvasRenderingContext2D;
type Shape = readonly (readonly [number, number])[];

function poly(g: Context, points: Shape, color: string): void {
  g.fillStyle = color;
  g.beginPath();
  points.forEach(([x, y], i) => (i === 0 ? g.moveTo(x, y) : g.lineTo(x, y)));
  g.fill();
}

interface Skyline {
  base: number;
  color: string;
  windows: readonly string[];
  width: readonly [number, number];
  height: readonly [number, number];
  density: number;
}

function city(g: Context, rng: Rng, line: Skyline): void {
  const { base, color, windows, width, height, density } = line;
  let x = -5;
  while (x < ART.width + 5) {
    const w = rng.int(...width);
    const y = base - rng.int(...height);
    g.fillStyle = color;
    g.fillRect(x, y, w, ART.height - y);
    if (rng.chance(0.5)) g.fillRect(x + rng.int(3, w - 6), y - rng.int(8, 24), 2, 30);
    if (rng.chance(0.4)) g.fillRect(x + 4, y - 5, w - 10, 6);
    for (let a = x + 3; a < x + w - 3; a += 4) {
      for (let b = y + 5; b < base + 20; b += 5) {
        if (!rng.chance(density)) continue;
        g.fillStyle = rng.pick(windows);
        g.fillRect(a, b, 2, 2);
      }
    }
    x += w + rng.int(0, 5);
  }
}

function sky(g: Context, rng: Rng): void {
  const { width, height, top } = ART;
  const gradient = g.createLinearGradient(0, top, 0, height);
  gradient.addColorStop(0, '#080620');
  gradient.addColorStop(0.4, '#2a1052');
  gradient.addColorStop(0.63, '#b01f7a');
  gradient.addColorStop(0.75, '#ff6a5c');
  g.fillStyle = gradient;
  g.fillRect(0, 0, width, height);
  g.fillStyle = '#ffb36b';
  g.beginPath();
  g.arc(600, 270, 70, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#e0417a';
  for (let i = 0; i < 9; i++) g.fillRect(520, 256 + i * 9, 160, 1 + Math.floor(i * 0.7));
  city(g, rng, {
    base: 350,
    color: '#4a1a6b',
    windows: ['#ff8fb0', '#ffc27a'],
    width: [16, 34],
    height: [60, 130],
    density: 0.12,
  });
}

/** Torre Halcyon: lienzo de 120x480, centrado en su eje. */
function tower(g: Context, rng: Rng): void {
  g.translate(60, 0);
  poly(
    g,
    [
      [-23, 480],
      [-17, 120],
      [-7, 94],
      [5, 94],
      [17, 120],
      [23, 480],
    ],
    '#1d0d3f',
  );
  poly(
    g,
    [
      [5, 94],
      [17, 120],
      [23, 480],
      [11, 480],
    ],
    '#3a1763',
  );
  g.fillStyle = '#1d0d3f';
  g.fillRect(-2, 68, 2, 30);
  for (let y = 130; y < 420; y += 6) {
    for (let x = -15; x < 15; x += 4) {
      if (!rng.chance(0.5)) continue;
      g.fillStyle = rng.chance(0.8) ? '#49e3ff' : '#ffe9a8';
      g.fillRect(x, y, 2, 2);
    }
  }
}

/**
 * Katakana de tubo de neón, sobre una rejilla de 5 de alto (5 de ancho, 6 con el dakuten).
 * El alargamiento 'ー' se dibuja vertical en los rótulos verticales.
 */
const TUBE_GLYPHS: Record<string, readonly string[]> = {
  ホ: ['..#..', '#####', '..#..', '#.#.#', '..#..'],
  テ: ['.###.', '.....', '#####', '..#..', '.#...'],
  ル: ['.#.#.', '.#.#.', '.#.#.', '.#.#.', '#..##'],
  ラ: ['.###.', '.....', '#####', '....#', '..##.'],
  メ: ['...#.', '.#.#.', '..#..', '.#.#.', '#....'],
  ン: ['#....', '.#..#', '....#', '...#.', '###..'],
  カ: ['.#...', '#####', '.#..#', '.#..#', '#..##'],
  オ: ['...#.', '#####', '..##.', '.#.#.', '#..#.'],
  ケ: ['.#...', '.####', '#..#.', '...#.', '..#..'],
  ク: ['.#...', '.####', '#...#', '...#.', '.##..'],
  ブ: ['####.#', '...#.#', '...#..', '..#...', '##....'],
  バ: ['.#.#.#', '.#.#.#', '.#..#.', '#...#.', '#....#'],
  ー: ['.....', '.....', '#####', '.....', '.....'],
  '|': ['..#..', '..#..', '..#..', '..#..', '..#..'],
};
/** Cada punto de la rejilla ocupa 2x2 píxeles; entre letras quedan 2 (4 en vertical). */
const TUBE = 2;
const TUBE_GAP = 2;

/** Mezcla un color '#rrggbb' con blanco: el núcleo encendido del tubo. */
function whiten(color: string, amount: number): string {
  const channel = (i: number): number => {
    const value = parseInt(color.slice(1 + i * 2, 3 + i * 2), 16);
    return Math.round(value + (255 - value) * amount);
  };
  return `rgb(${channel(0)},${channel(1)},${channel(2)})`;
}

/** Celdas encendidas de cada letra, ya colocadas en vertical u horizontal y centradas en la caja. */
function tubeCells(
  text: string,
  width: number,
  height: number,
): { letter: number; x: number; y: number }[] {
  const vertical = height > width;
  const glyphs = [...text].map((char) => TUBE_GLYPHS[vertical && char === 'ー' ? '|' : char] ?? []);
  const wide = (glyph: readonly string[]): number => (glyph[0]?.length ?? 0) * TUBE;
  const h = 5 * TUBE;
  const count = glyphs.length;
  const total = vertical
    ? count * h + (count - 1) * TUBE_GAP * 2
    : glyphs.reduce((sum, glyph) => sum + wide(glyph), 0) + (count - 1) * TUBE_GAP;
  let ox = vertical ? 0 : Math.floor((width - total) / 2);
  let oy = Math.floor((height - (vertical ? total : h)) / 2);
  const cells: { letter: number; x: number; y: number }[] = [];
  glyphs.forEach((glyph, letter) => {
    const left = vertical ? Math.floor((width - wide(glyph)) / 2) : ox;
    glyph.forEach((row, y) => {
      [...row].forEach((bit, x) => {
        if (bit === '#') cells.push({ letter, x: left + x * TUBE, y: oy + y * TUBE });
      });
    });
    if (vertical) oy += h + TUBE_GAP * 2;
    else ox += wide(glyph) + TUBE_GAP;
  });
  return cells;
}

/**
 * Rótulo de neón colgado de una fachada: halo escalonado, caja oscura con soportes, marco de tubo y
 * letras de tubo con el núcleo más claro. Una letra puede estar fundida.
 */
function sign(g: Context, rng: Rng, spec: (typeof SIGNS)[number]): void {
  const { width, height, color, text, dead } = spec;
  const p = SIGN_PAD;
  // Halo: anillos cada vez más tenues alrededor de la caja, en escalones de píxel.
  g.fillStyle = color;
  for (let r = p; r >= 1; r--) {
    g.globalAlpha = 0.035;
    g.fillRect(p - r, p - r, width + r * 2, height + r * 2);
  }
  g.globalAlpha = 1;
  // Soportes que la sujetan a la pared, por detrás de la caja.
  g.fillStyle = '#05030f';
  const vertical = height > width;
  for (const at of [4, (vertical ? height : width) - 6]) {
    if (vertical) g.fillRect(p - 5, p + at, 5, 2);
    else g.fillRect(p + at, p - 5, 2, 5);
  }
  // Caja: fondo oscuro con un leve reflejo del color y sombra abajo.
  g.fillStyle = '#0b0820';
  g.fillRect(p, p, width, height);
  g.globalAlpha = 0.14;
  g.fillStyle = color;
  g.fillRect(p + 1, p + 1, width - 2, height - 2);
  g.globalAlpha = 1;
  g.fillStyle = '#05030f';
  g.fillRect(p, p + height - 1, width, 1);
  // Marco de tubo, con las esquinas abiertas como en los rótulos de verdad.
  g.fillStyle = color;
  g.fillRect(p + 2, p, width - 4, 1);
  g.fillRect(p + 2, p + height - 2, width - 4, 1);
  g.fillRect(p, p + 2, 1, height - 4);
  g.fillRect(p + width - 1, p + 2, 1, height - 4);
  // Letras: resplandor del color y tubo casi blanco, como un neón encendido.
  const cells = tubeCells(text, width, height);
  const lit = cells.filter((cell) => cell.letter !== dead);
  g.globalAlpha = 0.3;
  for (const { x, y } of lit) g.fillRect(p + x - 1, p + y - 1, TUBE + 2, TUBE + 2);
  g.globalAlpha = 1;
  g.fillStyle = whiten(color, 0.55);
  for (const { x, y } of lit) g.fillRect(p + x, p + y, TUBE, TUBE);
  // La letra fundida: tubo apagado, apenas visible.
  g.fillStyle = color;
  g.globalAlpha = 0.22;
  for (const { x, y, letter } of cells) if (letter === dead) g.fillRect(p + x, p + y, TUBE, TUBE);
  g.globalAlpha = 1;
  // Gotas de lluvia que brillan sobre el marco.
  for (let i = 0; i < 3; i++) {
    g.fillStyle = whiten(color, 0.85);
    g.fillRect(p + rng.int(1, width - 2), p + height - 1, 1, 1);
  }
}

function roof(g: Context): void {
  const dark = '#060413';
  g.fillStyle = dark;
  g.fillRect(560, 378, 440, 102);
  g.fillRect(552, 372, 448, 8);
  g.fillStyle = '#ff5fa2';
  g.fillRect(552, 371, 448, 1);
  g.fillStyle = dark;
  g.fillRect(780, 330, 30, 44);
  g.fillRect(792, 280, 2, 60);
  g.fillRect(860, 346, 70, 28);
  g.fillRect(868, 338, 14, 10);
}

/** Letras propias del título, sobre una rejilla de 10x14. */
const GLYPHS: Record<string, string> = {
  L: 'M0,0h3v11h7l-1.5,3h-8.5z',
  A: 'M0,14V3L3,0H10V14H7V9.5H3V14zM3,3H7V7H3z',
  S: 'M2.5,0H10L9,3H3V5.5H10V11.5L7.5,14H0L1,11H7V8.5H0V2.5z',
  T: 'M0,0H10L9,3H6.5V14H3.5V3H0z',
  B: 'M0,0H8L10,2V5.5L8.8,7L10,8.5V12L8,14H0zM3,3V5.5H7V3zM3,8.5V11H7V8.5z',
  C: 'M2.5,0H10L9,3H3V11H10L9,14H0V2.5z',
  K: 'M0,0H3V5.5H4L7,0H10.5L6.7,7L10.5,14H7L4,8.5H3V14H0z',
  U: 'M0,0H3V11H7V0H10V11.5L7.5,14H0z',
  P: 'M0,0H8L10,2V7L8,9H3V14H0zM3,3V6H7V3z',
};

function word(g: Context, text: string, x: number, y: number, size: number, color: string): void {
  g.save();
  g.translate(x, y);
  g.scale(size, size);
  g.transform(1, 0, Math.tan((-8 * Math.PI) / 180), 1, 0, 0);
  g.fillStyle = color;
  for (const letter of text) {
    g.fill(new Path2D(GLYPHS[letter] ?? ''), 'evenodd');
    g.translate(12, 0);
  }
  g.restore();
}

function logo(g: Context): void {
  g.scale(LOGO_SCALE, LOGO_SCALE);
  word(g, 'LAST', 19, 6, 3.7, '#ff2bd6');
  word(g, 'LAST', 16, 4, 3.7, '#ffffff');
  word(g, 'BACKUP', 15, 66, 3.7, '#ff2bd6');
  word(g, 'BACKUP', 12, 64, 3.7, '#28f0ff');
}

function veil(g: Context): void {
  const gradient = g.createLinearGradient(0, 0, ART.left + 330, 0);
  gradient.addColorStop(0, 'rgba(6,4,20,.94)');
  gradient.addColorStop(0.72, 'rgba(6,4,20,.72)');
  gradient.addColorStop(1, 'rgba(6,4,20,0)');
  g.fillStyle = gradient;
  g.fillRect(0, 0, ART.left + 330, ART.height);
}

/** Crea las texturas de la portada la primera vez que se muestra. */
export function createTitleTextures(scene: Phaser.Scene): void {
  const { textures } = scene;
  if (textures.exists(TitleTex.sky)) return;
  const rng = new Rng('portada');
  const paint = (
    key: string,
    width: number,
    height: number,
    draw: (g: Context) => void,
  ): Phaser.Textures.CanvasTexture | null => {
    const canvas = textures.createCanvas(key, width, height);
    if (canvas === null) return null;
    draw(canvas.getContext());
    canvas.refresh();
    return canvas;
  };
  const { width, height } = ART;
  paint(TitleTex.sky, width, height, (g) => sky(g, rng.stream('cielo')));
  paint(TitleTex.tower, 120, height, (g) => tower(g, rng.stream('torre')));
  paint(TitleTex.middle, width, height, (g) =>
    city(g, rng.stream('medio'), {
      base: 380,
      color: '#231048',
      windows: ['#49e3ff', '#ff4fc3', '#ffd97a'],
      width: [24, 52],
      height: [70, 170],
      density: 0.13,
    }),
  );
  paint(TitleTex.near, width, height, (g) =>
    city(g, rng.stream('cerca'), {
      base: 430,
      color: '#0e0828',
      windows: ['#49e3ff', '#ff4fc3'],
      width: [40, 80],
      height: [60, 120],
      density: 0.04,
    }),
  );
  paint(TitleTex.roof, width, height, roof);
  SIGNS.forEach((spec, i) => {
    paint(`${TitleTex.sign}${i}`, spec.width + SIGN_PAD * 2, spec.height + SIGN_PAD * 2, (g) =>
      sign(g, rng.stream(`rotulo${i}`), spec),
    );
  });
  paint(TitleTex.logo, 290 * LOGO_SCALE, 124 * LOGO_SCALE, logo);
  paint(TitleTex.veil, ART.left + 330, height, veil);
}
