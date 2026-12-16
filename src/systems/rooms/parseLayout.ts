import type { RoomLayout } from '../../data/rooms';
import { CELL, Grid, type Point } from './Grid';

export interface ParsedRoom {
  grid: Grid;
  player: Point;
  spawns: Point[];
  turrets: Point[];
  camera: Point | null;
  sealedDoor: Point | null;
  secret: Point | null;
  /** Paredes altas, para dibujarlas distintas de las coberturas. */
  isWall: (cx: number, cy: number) => boolean;
  isWater: (cx: number, cy: number) => boolean;
  /** Mitad de coche que ocupa la celda; `null` si no hay. */
  carHalf: (cx: number, cy: number) => 0 | 1 | null;
  /** Lleva la fachada de la torre en la parte de arriba. */
  hasFacade: boolean;
  /** Centro del mostrador de la tienda (k k), si lo hay. */
  counter: Point | null;
  isCounter: (cx: number, cy: number) => boolean;
}

const SOLID = new Set(['#', 'o', 'c', 'S', '~', 'a', 'A', 'F', 'k']);
/** Bajos: no tapan la vista ni las balas. */
const LOW = new Set(['~', 'k']);
const WALLS = new Set(['#', 'c', 'F']);

export function parseLayout(layout: RoomLayout): ParsedRoom {
  const rows = layout.map.length;
  const cols = layout.map[0]?.length ?? 0;
  const at = (cx: number, cy: number): string => layout.map[cy]?.[cx] ?? '#';
  const find = (mark: string): Point[] => {
    const found: Point[] = [];
    for (let cy = 0; cy < rows; cy++) {
      for (let cx = 0; cx < cols; cx++) {
        if (at(cx, cy) === mark) found.push({ x: (cx + 0.5) * CELL, y: (cy + 0.5) * CELL });
      }
    }
    return found;
  };
  const player = find('P')[0];
  if (player === undefined) throw new Error(`La sala ${layout.id} no tiene entrada (P)`);
  return {
    grid: new Grid(
      cols,
      rows,
      (cx, cy) => SOLID.has(at(cx, cy)),
      (cx, cy) => LOW.has(at(cx, cy)),
    ),
    player,
    spawns: find('e'),
    turrets: find('t'),
    camera: find('c')[0] ?? null,
    sealedDoor: find('S')[0] ?? null,
    secret: find('r')[0] ?? null,
    isWall: (cx, cy) => WALLS.has(at(cx, cy)),
    isWater: (cx, cy) => at(cx, cy) === '~',
    carHalf: (cx, cy) => (at(cx, cy) === 'a' ? 0 : at(cx, cy) === 'A' ? 1 : null),
    hasFacade: layout.map.some((line) => line.includes('F')),
    counter: counterOf(find('k')),
    isCounter: (cx, cy) => at(cx, cy) === 'k',
  };
}

function counterOf(cells: readonly Point[]): Point | null {
  const [first] = cells;
  if (first === undefined) return null;
  const x = cells.reduce((sum, cell) => sum + cell.x, 0) / cells.length;
  return { x, y: first.y };
}
