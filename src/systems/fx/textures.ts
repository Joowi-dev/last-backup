// Texturas del juego: hojas de sprites de public/assets/sprites y un par de brillos hechos en el momento.
import type Phaser from 'phaser';
import type { ShotShape } from '../../data/balance';
import { PET_IDS } from '../../data/pets';
import { HEROES, type HeroId } from '../../data/heroes';
import {
  ACTORS,
  BOSS_ART_HEIGHT,
  BOSS_ART_WIDTH,
  SEAMSTRESS,
  type ActorKind,
  ICON_RES,
} from '../../data/sprites';

export const Tex = {
  bullet: 'bullet',
  muzzle: 'muzzle',
  shots: 'shots',
  impact: 'impact',
  decals: 'decals',
  walls: 'walls',
  doorOpen: 'door_open',
  guns: 'guns',
  icons: 'icons',
  abilities: 'abilities',
  implants: 'implants',
  relics: 'relics',
  pets: 'pets',
  petAnim: 'petanim',
  debris: 'debris',
  forms: 'forms',
  portraits: 'portraits',
  faces: 'faces',
  titleHeroes: 'titleheroes',
  blackout: 'blackout',
  tiles: 'tiles',
  doors: 'doors',
  props: 'props',
  cars: 'cars',
  facade: 'facade',
  counter: 'counter',
  seamstress: 'seamstress',
  bossArt: 'bossart',
  explosion: 'explosion',
  room: 'room',
  shadow: 'shadow',
  glow: 'glow',
  spark: 'spark',
} as const;

export const actorTexture = (kind: Exclude<ActorKind, 'player'>): string => `actor_${kind}`;
/** Fotograma de portraits.png y de faces.png (la cara recortada), en el orden de HEROES. */
export const portraitFrame = (id: HeroId): number => HEROES.findIndex((hero) => hero.id === id);
export const heroTexture = (id: HeroId): string => `hero_${id}`;
/** Atlas del escenario de cada personaje: fondo y objetos (tools/sprites/homes.mjs). */
export const homeTexture = (id: HeroId): string => `home_${id}`;

const path = (name: string): string => `assets/sprites/${name}.png`;

export function loadSprites(scene: Phaser.Scene): void {
  const { load } = scene;
  const sheet = (key: string, file: string, kind: ActorKind): void => {
    const { width, height } = ACTORS[kind];
    load.spritesheet(key, path(file), { frameWidth: width, frameHeight: height });
  };
  for (const kind of Object.keys(ACTORS) as ActorKind[]) {
    if (kind !== 'player') sheet(actorTexture(kind), kind, kind);
  }
  for (const { id } of HEROES) sheet(heroTexture(id), heroTexture(id), 'player');
  load.image(Tex.bullet, path('bullet'));
  load.image(Tex.muzzle, path('muzzle'));
  load.spritesheet(Tex.guns, path('guns'), {
    frameWidth: 32 * ICON_RES,
    frameHeight: 16 * ICON_RES,
  });
  const icon = { frameWidth: 16 * ICON_RES, frameHeight: 16 * ICON_RES };
  load.spritesheet(Tex.icons, path('icons'), icon);
  load.spritesheet(Tex.abilities, path('abilities'), icon);
  load.spritesheet(Tex.implants, path('implants'), icon);
  load.spritesheet(Tex.relics, path('relics'), icon);
  load.spritesheet(Tex.pets, path('pets'), icon);
  load.spritesheet(Tex.petAnim, path('petanim'), icon);
  load.spritesheet(Tex.debris, path('debris'), { frameWidth: 8, frameHeight: 8 });
  load.spritesheet(Tex.forms, path('forms'), { frameWidth: 48, frameHeight: 60 });
  load.spritesheet(Tex.portraits, path('portraits'), { frameWidth: 96, frameHeight: 96 });
  load.spritesheet(Tex.faces, path('faces'), { frameWidth: 64, frameHeight: 64 });
  // Figuras de la portada (tools/sprites/titleheroes.mjs): una fila por protagonista.
  load.spritesheet(Tex.titleHeroes, path('titleheroes'), { frameWidth: 200, frameHeight: 220 });
  load.spritesheet(Tex.tiles, path('tiles'), { frameWidth: 32, frameHeight: 32 });
  load.spritesheet(Tex.doors, path('doors'), { frameWidth: 40, frameHeight: 32 });
  load.spritesheet(Tex.props, path('props'), { frameWidth: 40, frameHeight: 64 });
  load.spritesheet(Tex.cars, path('cars'), { frameWidth: 72, frameHeight: 64 });
  load.image(Tex.facade, path('facade'));
  load.spritesheet(Tex.bossArt, path('bossart'), {
    frameWidth: BOSS_ART_WIDTH,
    frameHeight: BOSS_ART_HEIGHT,
  });
  load.image(Tex.counter, path('counter'));
  const { width, height } = SEAMSTRESS;
  load.spritesheet(Tex.seamstress, path('seamstress'), { frameWidth: width, frameHeight: height });
  load.spritesheet(Tex.explosion, path('explosion'), { frameWidth: 64, frameHeight: 64 });
  // Balas, fogonazo e impacto en blanco: se tiñen con el color de cada arma.
  load.spritesheet(Tex.shots, path('shots'), { frameWidth: 16, frameHeight: 16 });
  load.spritesheet(Tex.decals, path('decals'), { frameWidth: 32, frameHeight: 32 });
  load.spritesheet(Tex.walls, path('walls'), { frameWidth: 32, frameHeight: 32 });
}

/** Piezas sueltas de debris.png que saltan al morir un enemigo. */
export const DEBRIS_FRAMES = [0, 1, 2, 3, 4, 5];

/** Fotogramas de cada mascota en petanim.png (una fila por mascota). */
export const PET_FRAMES = 3;
const PET_COUNT = PET_IDS.length;
/** Orden en que se reproducen: reposo, paso, reposo, paso contrario. */
const PET_CYCLE = [0, 1, 0, 2] as const;
export const petAnim = (index: number): string => `pet_${index}`;

/** Fotograma de shots.png de cada forma de bala; el orbe es el de los enemigos. */
export const SHOT_FRAME: Record<ShotShape | 'enemy', number> = {
  tracer: 0,
  pellet: 1,
  slug: 2,
  energy: 3,
  enemy: 4,
};
/** Detalles de suelo de decals.png: seis por sector, una fila por sector (la de tileRow). */
export const DECAL_FRAMES = 6;
/** walls.png: una fila por sector (la de tileRow) con techos, frentes y el neón encendido y apagado. */
export const WALL = {
  columns: 9,
  roofs: [1, 2, 3],
  fronts: [4, 5, 6],
  neonOn: 7,
  neonOff: 8,
} as const;
export const neonAnim = (row: number): string => `neon_${row}`;

/** Brillos y animaciones globales, una sola vez por partida del navegador. */
export function createTextures(scene: Phaser.Scene): void {
  if (scene.textures.exists(Tex.glow)) return;
  const g = scene.make.graphics({}, false);
  g.fillStyle(0xffffff).fillRect(0, 0, 3, 3);
  g.generateTexture(Tex.spark, 3, 3);
  g.destroy();
  scene.anims.create({
    key: Tex.explosion,
    frames: scene.anims.generateFrameNumbers(Tex.explosion, { start: 0, end: 7 }),
    frameRate: 20,
    hideOnComplete: true,
  });
  scene.anims.create({
    key: Tex.muzzle,
    frames: scene.anims.generateFrameNumbers(Tex.shots, { start: 5, end: 7 }),
    frameRate: 40,
    hideOnComplete: true,
  });
  for (let pet = 0; pet < PET_COUNT; pet++) {
    scene.anims.create({
      key: petAnim(pet),
      frames: PET_CYCLE.map((f) => ({ key: Tex.petAnim, frame: pet * PET_FRAMES + f })),
      frameRate: 7,
      repeat: -1,
    });
  }
  scene.anims.create({
    key: Tex.doorOpen,
    frames: scene.anims.generateFrameNumbers(Tex.doors, { start: 0, end: 4 }),
    frameRate: 18,
  });
  // Neón que falla de vez en cuando: encendido casi siempre, con dos caídas cortas.
  for (let row = 0; row < 3; row++) {
    const on = row * WALL.columns + WALL.neonOn;
    const off = row * WALL.columns + WALL.neonOff;
    scene.anims.create({
      key: neonAnim(row),
      frames: [
        { key: Tex.walls, frame: on, duration: 2600 + row * 700 },
        { key: Tex.walls, frame: off, duration: 70 },
        { key: Tex.walls, frame: on, duration: 90 },
        { key: Tex.walls, frame: off, duration: 140 },
      ],
      repeat: -1,
    });
  }
  scene.anims.create({
    key: Tex.impact,
    frames: scene.anims.generateFrameNumbers(Tex.shots, { start: 8, end: 11 }),
    frameRate: 30,
    hideOnComplete: true,
  });

  const size = 64;
  const canvas = scene.textures.createCanvas(Tex.glow, size, size);
  if (canvas !== null) {
    const context = canvas.getContext();
    const gradient = context.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, 32);
    gradient.addColorStop(0, 'rgba(255,255,255,0.55)');
    gradient.addColorStop(0.4, 'rgba(255,255,255,0.18)');
    gradient.addColorStop(1, 'rgba(255,255,255,0)');
    context.fillStyle = gradient;
    context.fillRect(0, 0, size, size);
    canvas.refresh();
  }
}
