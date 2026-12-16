// Geometría del modo «Hogares»: dónde se puede andar y qué se puede examinar. Sin Phaser.
import {
  HOME_COLS,
  HOME_ROWS,
  HOME_TILE,
  HOME_WALL_ROWS,
  type Home,
  type HomeProp,
} from '../../data/homes';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Point {
  x: number;
  y: number;
}

/** Radio de los pies de quien anda y del personaje que vive allí. */
export const FOOT_RADIUS = 6;
export const NPC_RADIUS = 8;
/** A qué distancia, como mucho, se puede examinar algo con el teclado. */
export const REACH = 22;
/** A qué distancia se puede hablar con el personaje. */
export const TALK_REACH = 34;

export const ROOM_WIDTH = HOME_COLS * HOME_TILE;
export const ROOM_HEIGHT = HOME_ROWS * HOME_TILE;
export const WALL_HEIGHT = HOME_WALL_ROWS * HOME_TILE;

export const propRect = (p: HomeProp): Rect => ({
  x: p.x * HOME_TILE,
  y: p.y * HOME_TILE,
  w: p.w * HOME_TILE,
  h: p.h * HOME_TILE,
});

/** Si estorba al andar. Lo plano (carteles, cosas pintadas en el suelo) no. */
export const isSolid = (p: HomeProp): boolean => p.flat !== true;

/** Rectángulos por los que no se puede pasar: los objetos sólidos. */
export const colliders = (home: Home): Rect[] => home.props.filter(isSolid).map(propRect);

/** Distancia de un punto al borde de un rectángulo (0 si está dentro). */
export function distanceToRect({ x, y }: Point, rect: Rect): number {
  const dx = Math.max(rect.x - x, 0, x - (rect.x + rect.w));
  const dy = Math.max(rect.y - y, 0, y - (rect.y + rect.h));
  return Math.hypot(dx, dy);
}

export const circleHitsRect = (at: Point, radius: number, rect: Rect): boolean =>
  distanceToRect(at, rect) < radius;

/** Si el círculo cabe en la habitación, sin pisar la pared de arriba ni salirse. */
export const insideRoom = ({ x, y }: Point, radius: number): boolean =>
  x - radius >= 0 &&
  x + radius <= ROOM_WIDTH &&
  y - radius >= WALL_HEIGHT &&
  y + radius <= ROOM_HEIGHT;

export const blocked = (at: Point, radius: number, rects: readonly Rect[]): boolean =>
  !insideRoom(at, radius) || rects.some((rect) => circleHitsRect(at, radius, rect));

/** Mueve un círculo, ejes por separado para que se deslice por las paredes y los muebles. */
export function moveCircle(
  from: Point,
  dx: number,
  dy: number,
  radius: number,
  rects: readonly Rect[],
): Point {
  let { x, y } = from;
  if (!blocked({ x: x + dx, y }, radius, rects)) x += dx;
  if (!blocked({ x, y: y + dy }, radius, rects)) y += dy;
  return { x, y };
}

export interface Reachable {
  id: string;
  distance: number;
}

/** El objeto con historia más cercano al alcance, si lo hay. */
export function nearestProp(
  at: Point,
  props: readonly HomeProp[],
  reach = REACH,
): Reachable | null {
  let best: Reachable | null = null;
  for (const p of props) {
    if (p.text === undefined) continue;
    const distance = distanceToRect(at, propRect(p));
    if (distance <= reach && (best === null || distance < best.distance)) {
      best = { id: p.id, distance };
    }
  }
  return best;
}

/**
 * El objeto con historia bajo un punto (un clic), si lo hay. Gana el más pequeño. `heights` es el alto
 * dibujado de cada uno, que suele sobresalir por encima de su huella.
 */
export function propAt(
  point: Point,
  props: readonly HomeProp[],
  heights: Readonly<Record<string, number>> = {},
  slack = 2,
): HomeProp | null {
  let best: HomeProp | null = null;
  let bestArea = Infinity;
  for (const p of props) {
    if (p.text === undefined) continue;
    const { x, y, w, h } = propRect(p);
    const top = Math.min(y, y + h - (heights[p.id] ?? h));
    if (point.x < x - slack || point.x > x + w + slack) continue;
    if (point.y < top - slack || point.y > y + h + slack) continue;
    const area = w * (y + h - top);
    if (area < bestArea) {
      best = p;
      bestArea = area;
    }
  }
  return best;
}

/** Siguiente frase del personaje, dando la vuelta al final. */
export const nextLine = (count: number, said: number): number => (count <= 0 ? 0 : said % count);
