// Campo de visión del jugador: un rayo a cada esquina de pared y unos cuantos más entre ellas.
import { CELL, type Grid, type Point } from './Grid';

const EVEN_RAYS = 90;
const CORNER_GAP = 0.0001;

export interface Ray {
  angle: number;
  distance: number;
  /** Celda contra la que choca. */
  cx: number;
  cy: number;
}

/** Choque con la primera celda sólida, saltando de línea en línea de la rejilla. */
export function castRay(grid: Grid, from: Point, angle: number): Ray {
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  let cx = Math.floor(from.x / CELL);
  let cy = Math.floor(from.y / CELL);
  const stepX = dx < 0 ? -1 : 1;
  const stepY = dy < 0 ? -1 : 1;
  const deltaX = dx === 0 ? Infinity : Math.abs(CELL / dx);
  const deltaY = dy === 0 ? Infinity : Math.abs(CELL / dy);
  let nextX = dx === 0 ? Infinity : ((cx + (dx > 0 ? 1 : 0)) * CELL - from.x) / dx;
  let nextY = dy === 0 ? Infinity : ((cy + (dy > 0 ? 1 : 0)) * CELL - from.y) / dy;
  for (;;) {
    let distance: number;
    if (nextX < nextY) {
      distance = nextX;
      nextX += deltaX;
      cx += stepX;
    } else {
      distance = nextY;
      nextY += deltaY;
      cy += stepY;
    }
    if (grid.isOpaqueCell(cx, cy)) return { angle, distance, cx, cy };
  }
}

/** Rayos ordenados por ángulo: el contorno de lo que se ve desde un punto. */
export function visibleRays(grid: Grid, from: Point): Ray[] {
  const angles: number[] = [];
  for (let i = 0; i < EVEN_RAYS; i++) angles.push((i / EVEN_RAYS) * Math.PI * 2 - Math.PI);
  // Solo importan las esquinas donde la pared cambia: una o tres celdas sólidas alrededor, o diagonal.
  for (let cy = 0; cy <= grid.rows; cy++) {
    for (let cx = 0; cx <= grid.cols; cx++) {
      const a = grid.isOpaqueCell(cx - 1, cy - 1);
      const b = grid.isOpaqueCell(cx, cy - 1);
      const c = grid.isOpaqueCell(cx - 1, cy);
      const d = grid.isOpaqueCell(cx, cy);
      const count = Number(a) + Number(b) + Number(c) + Number(d);
      if (count === 0 || count === 4) continue;
      if (count === 2 && !(a && d) && !(b && c)) continue;
      const angle = Math.atan2(cy * CELL - from.y, cx * CELL - from.x);
      angles.push(angle - CORNER_GAP, angle + CORNER_GAP);
    }
  }
  return angles
    .map((angle) => Math.atan2(Math.sin(angle), Math.cos(angle)))
    .sort((a, b) => a - b)
    .map((angle) => castRay(grid, from, angle));
}

/** Celdas de pared que se ven, incluidas las que quedan entre dos rayos que dan en el mismo muro. */
export function litCells(grid: Grid, rays: readonly Ray[]): Set<number> {
  const lit = new Set<number>();
  rays.forEach((a, i) => {
    const b = rays[(i + 1) % rays.length] ?? a;
    const sameWall = a.cx === b.cx || a.cy === b.cy;
    const toX = sameWall ? b.cx : a.cx;
    const toY = sameWall ? b.cy : a.cy;
    for (let cy = Math.min(a.cy, toY); cy <= Math.max(a.cy, toY); cy++) {
      for (let cx = Math.min(a.cx, toX); cx <= Math.max(a.cx, toX); cx++) {
        if (grid.isOpaqueCell(cx, cy)) lit.add(cy * grid.cols + cx);
      }
    }
  });
  return lit;
}
