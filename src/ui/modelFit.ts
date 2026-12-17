// Encaje de un modelo en una caja: busca la parte visible de sus fotogramas y la centra.
// Lógica pura: la escena le pasa los píxeles y pinta el resultado.

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Rectángulo de los píxeles con algo de opacidad dentro de `area`, relativo a su esquina.
 * `rgba` es la imagen entera (4 bytes por píxel) de `stride` píxeles de ancho.
 */
export function alphaBounds(
  rgba: ArrayLike<number>,
  stride: number,
  area: Rect,
  threshold = 16,
): Rect | null {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (let y = 0; y < area.height; y++) {
    for (let x = 0; x < area.width; x++) {
      const alpha = rgba[((area.y + y) * stride + area.x + x) * 4 + 3] ?? 0;
      if (alpha < threshold) continue;
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x);
      maxY = Math.max(maxY, y);
    }
  }
  if (minX === Infinity) return null;
  return { x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1 };
}

/** El rectángulo más pequeño que contiene a todos. */
export function unionBounds(rects: readonly (Rect | null)[]): Rect | null {
  const list = rects.filter((r): r is Rect => r !== null);
  if (list.length === 0) return null;
  const x = Math.min(...list.map((r) => r.x));
  const y = Math.min(...list.map((r) => r.y));
  const right = Math.max(...list.map((r) => r.x + r.width));
  const bottom = Math.max(...list.map((r) => r.y + r.height));
  return { x, y, width: right - x, height: bottom - y };
}

export interface ModelPlacement {
  /** Escala entera, para que los píxeles no se deformen. */
  scale: number;
  /** Esquina superior izquierda del fotograma, con origen (0, 0). */
  x: number;
  y: number;
  /** Altura de los pies: donde va la sombra del suelo. */
  floorY: number;
  /** Ancho de la parte visible ya escalada. */
  width: number;
}

/**
 * Centra la parte visible (`visible`, relativa al fotograma) en `box`, dejando `floor` píxeles
 * bajo los pies para la sombra y `margin` alrededor.
 */
export function fitModel(visible: Rect, box: Rect, floor = 8, margin = 8): ModelPlacement {
  const room = { width: box.width - margin * 2, height: box.height - margin * 2 - floor };
  const fit = Math.min(room.width / visible.width, room.height / visible.height);
  const scale = Math.max(1, Math.floor(fit));
  const width = visible.width * scale;
  const height = visible.height * scale;
  const left = Math.round(box.x + (box.width - width) / 2);
  const top = Math.round(box.y + (box.height - height - floor) / 2);
  return {
    scale,
    x: left - visible.x * scale,
    y: top - visible.y * scale,
    floorY: top + height,
    width,
  };
}
