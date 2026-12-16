// Escena de la portada: azotea frente a la Torre Halcyon, de noche y con lluvia. Todo se dibuja aquí,
// en lienzos de baja resolución. Es más ancha que el menú para cubrir pantallas que no sean 16:9.
import type Phaser from 'phaser';
import { Rng } from '../core/rng';

/** Tamaño de la escena y posición del menú de 640x360 dentro de ella. */
export const ART = { width: 1000, height: 480, left: 180, top: 60 } as const;

export const TitleTex = {
  sky: 'title_sky',
  tower: 'title_tower',
  middle: 'title_middle',
  near: 'title_near',
  roof: 'title_roof',
  hero: 'title_hero',
  sign: 'title_sign',
  logo: 'title_logo',
  veil: 'title_veil',
} as const;

export const HERO_FRAMES = 6;
/** El logotipo se dibuja a mayor resolución que el resto, para que quede nítido. */
export const LOGO_SCALE = 4;

/** Rótulos de neón: posición en la escena, tamaño y color. Van sueltos para que parpadeen. */
export const SIGNS = [
  { x: 480, y: 246, width: 15, height: 74, color: '#ff2bd6' },
  { x: 746, y: 190, width: 17, height: 92, color: '#28f0ff' },
  { x: 544, y: 296, width: 30, height: 20, color: '#ffd23f' },
  { x: 92, y: 210, width: 16, height: 80, color: '#28f0ff' },
  { x: 880, y: 230, width: 15, height: 70, color: '#ff2bd6' },
] as const;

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

function sign(g: Context, rng: Rng, { width, height, color }: (typeof SIGNS)[number]): void {
  g.globalAlpha = 0.16;
  g.fillStyle = color;
  g.fillRect(0, 0, width + 12, height + 12);
  g.globalAlpha = 1;
  g.fillStyle = '#0b0820';
  g.fillRect(6, 6, width, height);
  g.strokeStyle = color;
  g.strokeRect(6.5, 6.5, width - 1, height - 1);
  g.fillStyle = color;
  for (let y = 10; y < height + 1; y += 8) {
    g.fillRect(9, y, width - 6, 1);
    g.fillRect(9 + rng.int(0, width - 8), y, 2, 5);
    g.fillRect(9, y + 4, rng.int(3, width - 6), 1);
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

/** Espadachín de espaldas, a contraluz. `sway` mueve los faldones del gabán con el viento. */
function figure(g: Context, sway: number): void {
  const body = '#12092b';
  const shade = '#080418';
  const rim = '#ff6fa8';
  const hat = '#0b0620';
  const blade = '#8ff6ff';
  const s = sway * 5;
  const t = sway * 3;
  const shapes: readonly (readonly [Shape, string])[] = [
    [
      [
        [128, 40],
        [176, 6],
        [178, 9],
        [131, 44],
      ],
      blade,
    ],
    [
      [
        [120, 44],
        [134, 36],
        [137, 41],
        [123, 49],
      ],
      rim,
    ],
    [
      [
        [86, 128],
        [99, 128],
        [97, 170],
        [95, 206],
        [99, 212],
        [78, 212],
        [82, 204],
        [80, 168],
      ],
      body,
    ],
    [
      [
        [102, 128],
        [118, 128],
        [122, 166],
        [120, 204],
        [128, 212],
        [107, 212],
        [108, 204],
        [106, 168],
      ],
      body,
    ],
    [
      [
        [100, 44],
        [122, 52],
        [130, 72],
        [126, 120],
        [132 + t, 158 + t],
        [112, 150],
        [96, 160 - t],
        [84, 150],
        [60 - t, 168 + s],
        [34 - s, 164 + s],
        [12 - s, 174 - s * 1.6],
        [40, 142],
        [66, 118],
        [74, 84],
        [74, 62],
        [82, 50],
      ],
      body,
    ],
    [
      [
        [100, 58],
        [104, 150],
        [96, 158 - t],
        [86, 148],
        [92, 90],
      ],
      shade,
    ],
    [
      [
        [72, 90],
        [68, 120],
        [42, 146],
        [22 - s, 164 - s],
        [58 - t, 150 + s],
        [78, 124],
      ],
      shade,
    ],
    [
      [
        [118, 64],
        [122, 118],
        [126, 146],
        [114, 142],
      ],
      shade,
    ],
    [
      [
        [122, 52],
        [130, 72],
        [126, 120],
        [132 + t, 158 + t],
        [129 + t, 157 + t],
        [122, 120],
        [126, 74],
        [119, 52],
      ],
      rim,
    ],
    [
      [
        [128, 70],
        [138, 92],
        [136, 116],
        [130, 118],
        [124, 92],
      ],
      body,
    ],
    [
      [
        [136, 90],
        [138, 92],
        [136, 116],
        [133, 117],
      ],
      rim,
    ],
    [
      [
        [88, 40],
        [114, 40],
        [114, 52],
        [88, 52],
      ],
      shade,
    ],
    [
      [
        [101, 18],
        [144, 46],
        [130, 49],
        [72, 49],
        [58, 46],
      ],
      hat,
    ],
    [
      [
        [101, 18],
        [144, 46],
        [130, 49],
        [112, 49],
      ],
      rim,
    ],
    [
      [
        [101, 20],
        [96, 49],
        [86, 49],
      ],
      shade,
    ],
    [
      [
        [86, 84],
        [126, 78],
        [126, 83],
        [86, 89],
      ],
      shade,
    ],
  ];
  for (const [shape, color] of shapes) poly(g, shape, color);
  // Sin bordes suavizados: píxel duro, como el resto de los sprites.
  const pixels = g.getImageData(0, 0, 200, 220);
  for (let i = 3; i < pixels.data.length; i += 4) {
    pixels.data[i] = (pixels.data[i] ?? 0) > 120 ? 255 : 0;
  }
  g.putImageData(pixels, 0, 0);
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
    paint(`${TitleTex.sign}${i}`, spec.width + 12, spec.height + 12, (g) =>
      sign(g, rng.stream(`rotulo${i}`), spec),
    );
  });
  for (let i = 0; i < HERO_FRAMES; i++) {
    const sway = Math.sin((i / HERO_FRAMES) * Math.PI * 2);
    paint(`${TitleTex.hero}${i}`, 200, 220, (g) => figure(g, sway));
  }
  paint(TitleTex.logo, 290 * LOGO_SCALE, 124 * LOGO_SCALE, logo);
  paint(TitleTex.veil, ART.left + 330, height, veil);
}
