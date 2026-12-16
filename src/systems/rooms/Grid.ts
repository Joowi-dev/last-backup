// Rejilla de colisión de una sala: movimiento, línea de visión y búsqueda de caminos. Sin Phaser.

/** Lado de una celda. Provisional: el tamaño de tile sigue pendiente (decisión D2). */
export const CELL = 32;

export interface Point {
  x: number;
  y: number;
}

const NEIGHBOURS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;

const MAX_STEP = 6;

export class Grid {
  private readonly solid: Uint8Array;
  /** Celdas que tapan la vista y las balas: las sólidas menos el agua. */
  private readonly opaque: Uint8Array;
  private flow: Int16Array;
  private flowTarget = -1;

  constructor(
    readonly cols: number,
    readonly rows: number,
    isSolid: (cx: number, cy: number) => boolean,
    isLow: (cx: number, cy: number) => boolean = () => false,
  ) {
    this.solid = new Uint8Array(cols * rows);
    this.opaque = new Uint8Array(cols * rows);
    this.flow = new Int16Array(cols * rows);
    for (let cy = 0; cy < rows; cy++) {
      for (let cx = 0; cx < cols; cx++) {
        const solid = isSolid(cx, cy);
        this.solid[cy * cols + cx] = solid ? 1 : 0;
        this.opaque[cy * cols + cx] = solid && !isLow(cx, cy) ? 1 : 0;
      }
    }
  }

  get width(): number {
    return this.cols * CELL;
  }

  get height(): number {
    return this.rows * CELL;
  }

  isSolidCell(cx: number, cy: number): boolean {
    if (cx < 0 || cy < 0 || cx >= this.cols || cy >= this.rows) return true;
    return this.solid[cy * this.cols + cx] === 1;
  }

  isSolidAt(x: number, y: number): boolean {
    return this.isSolidCell(Math.floor(x / CELL), Math.floor(y / CELL));
  }

  isOpaqueCell(cx: number, cy: number): boolean {
    if (cx < 0 || cy < 0 || cx >= this.cols || cy >= this.rows) return true;
    return this.opaque[cy * this.cols + cx] === 1;
  }

  isOpaqueAt(x: number, y: number): boolean {
    return this.isOpaqueCell(Math.floor(x / CELL), Math.floor(y / CELL));
  }

  open(x: number, y: number): void {
    this.solid[this.indexAt(x, y)] = 0;
    this.opaque[this.indexAt(x, y)] = 0;
    this.flowTarget = -1;
  }

  center(index: number): Point {
    return {
      x: ((index % this.cols) + 0.5) * CELL,
      y: (Math.floor(index / this.cols) + 0.5) * CELL,
    };
  }

  indexAt(x: number, y: number): number {
    const cx = Math.min(this.cols - 1, Math.max(0, Math.floor(x / CELL)));
    const cy = Math.min(this.rows - 1, Math.max(0, Math.floor(y / CELL)));
    return cy * this.cols + cx;
  }

  private boxHits(x: number, y: number, r: number): boolean {
    const e = 0.001;
    const right = Math.floor((x + r - e) / CELL);
    const bottom = Math.floor((y + r - e) / CELL);
    for (let cy = Math.floor((y - r) / CELL); cy <= bottom; cy++) {
      for (let cx = Math.floor((x - r) / CELL); cx <= right; cx++) {
        if (this.isSolidCell(cx, cy)) return true;
      }
    }
    return false;
  }

  /** Mueve un cuerpo deslizando por las paredes. Devuelve `true` si ha chocado. */
  move(body: Point, r: number, dx: number, dy: number): boolean {
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / MAX_STEP));
    const sx = dx / steps;
    const sy = dy / steps;
    let hit = false;
    for (let i = 0; i < steps; i++) {
      if (sx !== 0) {
        if (this.boxHits(body.x + sx, body.y, r)) {
          // Se pega a la pared en lugar de quedarse a unos píxeles.
          const edge =
            sx > 0
              ? Math.floor((body.x + sx + r) / CELL) * CELL - r
              : Math.ceil((body.x + sx - r) / CELL) * CELL + r;
          if (Math.abs(edge - body.x) <= Math.abs(sx) && !this.boxHits(edge, body.y, r)) {
            body.x = edge;
          }
          hit = true;
        } else body.x += sx;
      }
      if (sy !== 0) {
        if (this.boxHits(body.x, body.y + sy, r)) {
          const edge =
            sy > 0
              ? Math.floor((body.y + sy + r) / CELL) * CELL - r
              : Math.ceil((body.y + sy - r) / CELL) * CELL + r;
          if (Math.abs(edge - body.y) <= Math.abs(sy) && !this.boxHits(body.x, edge, r)) {
            body.y = edge;
          }
          hit = true;
        } else body.y += sy;
      }
    }
    return hit;
  }

  /** Distancia libre desde un punto en una dirección, hasta `max`. */
  raycast(x: number, y: number, angle: number, max: number): number {
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    for (let d = 0; d < max; d += 4) if (this.isOpaqueAt(x + dx * d, y + dy * d)) return d;
    return max;
  }

  hasLineOfSight(a: Point, b: Point): boolean {
    return this.isFree(a, b, (x, y) => this.isOpaqueAt(x, y));
  }

  private isFree(a: Point, b: Point, blocks: (x: number, y: number) => boolean): boolean {
    const distance = Math.hypot(b.x - a.x, b.y - a.y);
    const steps = Math.ceil(distance / 5);
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      if (blocks(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t)) return false;
    }
    return true;
  }

  /** Camino libre con el ancho de un cuerpo: sirve para decidir si puede ir recto. */
  hasClearPath(a: Point, b: Point, r: number): boolean {
    const distance = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const nx = (-(b.y - a.y) / distance) * r;
    const ny = ((b.x - a.x) / distance) * r;
    const blocks = (x: number, y: number): boolean => this.isSolidAt(x, y);
    return (
      this.isFree({ x: a.x + nx, y: a.y + ny }, { x: b.x + nx, y: b.y + ny }, blocks) &&
      this.isFree({ x: a.x - nx, y: a.y - ny }, { x: b.x - nx, y: b.y - ny }, blocks)
    );
  }

  private neighbours(index: number): number[] {
    const cx = index % this.cols;
    const cy = Math.floor(index / this.cols);
    const result: number[] = [];
    for (const [dx, dy] of NEIGHBOURS) {
      if (!this.isSolidCell(cx + dx, cy + dy)) result.push((cy + dy) * this.cols + cx + dx);
    }
    return result;
  }

  /** Distancias en celdas hasta `target`; -1 = inalcanzable. Se recalcula solo al cambiar de celda. */
  distancesTo(target: Point): Int16Array {
    const start = this.indexAt(target.x, target.y);
    if (start === this.flowTarget) return this.flow;
    this.flowTarget = start;
    const flow = new Int16Array(this.cols * this.rows).fill(-1);
    flow[start] = 0;
    const queue = [start];
    for (const index of queue) {
      for (const next of this.neighbours(index)) {
        if (flow[next] !== -1) continue;
        flow[next] = (flow[index] as number) + 1;
        queue.push(next);
      }
    }
    this.flow = flow;
    return flow;
  }

  /** Centro de la siguiente celda en el camino hacia `target`, o `null` si no hay camino. */
  nextStep(from: Point, target: Point): Point | null {
    const flow = this.distancesTo(target);
    const here = this.indexAt(from.x, from.y);
    let best = -1;
    let bestDistance = flow[here] as number;
    if (bestDistance < 0) return null;
    for (const next of this.neighbours(here)) {
      const distance = flow[next] as number;
      if (distance >= 0 && distance < bestDistance) {
        best = next;
        bestDistance = distance;
      }
    }
    return best < 0 ? null : this.center(best);
  }

  /** Camino más corto hasta la primera celda que cumpla la condición; vacío si no hay. */
  findPath(from: Point, accept: (center: Point) => boolean, maxDepth: number): Point[] {
    const start = this.indexAt(from.x, from.y);
    const parent = new Map<number, number>([[start, -1]]);
    const queue: [number, number][] = [[start, 0]];
    for (const [index, depth] of queue) {
      if (index !== start && accept(this.center(index))) {
        const path: Point[] = [];
        for (let i = index; i !== start; i = parent.get(i) as number) path.unshift(this.center(i));
        return path;
      }
      if (depth >= maxDepth) continue;
      for (const next of this.neighbours(index)) {
        if (parent.has(next)) continue;
        parent.set(next, index);
        queue.push([next, depth + 1]);
      }
    }
    return [];
  }
}
