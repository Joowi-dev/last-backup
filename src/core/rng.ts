// Generador de números aleatorios con semilla (GDD §6.8: misma semilla = misma partida).
// Toda la aleatoriedad de la jugabilidad pasa por aquí; Math.random() está prohibido por lint.
//
// Algoritmo: sfc32 (32 bits, periodo ~2^128), sembrado con el hash cyrb128 de la semilla en texto.
// Es rápido, tiene buena calidad estadística y da la misma secuencia en cualquier navegador.

/** Caracteres de las semillas generadas: base32 de Crockford (sin I, L, O ni U para evitar confusiones). */
const SEED_ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const GENERATED_SEED_LENGTH = 8;

/** Etiquetas de los flujos derivados con stream(). */
const STREAM_LABEL_PATTERN = /^[a-z0-9_]{1,32}$/;

/** Formato válido de una semilla ya normalizada. */
export const SEED_PATTERN = /^[A-Z0-9_-]{1,32}$/;

/**
 * Normaliza una semilla escrita por el usuario (recorta espacios y pasa a mayúsculas)
 * y devuelve `null` si no cumple el formato.
 * No traduce O→0 ni I/L→1: cualquier texto válido es una semilla distinta (p. ej. 'LASTBACKUP').
 * Las generadas no contienen esas letras, así que no hay ambigüedad al copiarlas.
 */
export function normalizeSeed(raw: string): string | null {
  const seed = raw.trim().toUpperCase();
  return SEED_PATTERN.test(seed) ? seed : null;
}

/**
 * Crea una semilla nueva de 8 caracteres. Usa la entropía del sistema (no la de la partida),
 * porque solo se llama cuando el jugador no ha fijado una semilla.
 */
export function generateSeed(
  fillRandom: (bytes: Uint8Array<ArrayBuffer>) => void = (bytes) => crypto.getRandomValues(bytes),
): string {
  const bytes = new Uint8Array(GENERATED_SEED_LENGTH);
  fillRandom(bytes);
  let seed = '';
  for (const byte of bytes) seed += SEED_ALPHABET[byte % SEED_ALPHABET.length];
  return seed;
}

/** Hash cyrb128: convierte un texto en cuatro enteros de 32 bits para sembrar sfc32. */
function cyrb128(text: string): [number, number, number, number] {
  let h1 = 1779033703;
  let h2 = 3144134277;
  let h3 = 1013904242;
  let h4 = 2773480762;
  for (let i = 0; i < text.length; i++) {
    const k = text.charCodeAt(i);
    h1 = h2 ^ Math.imul(h1 ^ k, 597399067);
    h2 = h3 ^ Math.imul(h2 ^ k, 2869860233);
    h3 = h4 ^ Math.imul(h3 ^ k, 951274213);
    h4 = h1 ^ Math.imul(h4 ^ k, 2716044179);
  }
  h1 = Math.imul(h3 ^ (h1 >>> 18), 597399067);
  h2 = Math.imul(h4 ^ (h2 >>> 22), 2869860233);
  h3 = Math.imul(h1 ^ (h3 >>> 17), 951274213);
  h4 = Math.imul(h2 ^ (h4 >>> 19), 2716044179);
  h1 ^= h2 ^ h3 ^ h4;
  h2 ^= h1;
  h3 ^= h1;
  h4 ^= h1;
  return [h1 >>> 0, h2 >>> 0, h3 >>> 0, h4 >>> 0];
}

export class Rng {
  readonly seed: string;
  private a: number;
  private b: number;
  private c: number;
  private d: number;

  constructor(seed: string) {
    this.seed = seed;
    [this.a, this.b, this.c, this.d] = cyrb128(seed);
    // Descarta los primeros valores para alejar el estado de la semilla inicial.
    for (let i = 0; i < 15; i++) this.nextUint32();
  }

  /** Entero sin signo de 32 bits (paso de sfc32). */
  nextUint32(): number {
    const t = (((this.a + this.b) | 0) + this.d) | 0;
    this.d = (this.d + 1) | 0;
    this.a = this.b ^ (this.b >>> 9);
    this.b = (this.c + (this.c << 3)) | 0;
    this.c = (this.c << 21) | (this.c >>> 11);
    this.c = (this.c + t) | 0;
    return t >>> 0;
  }

  /** Decimal en [0, 1). */
  next(): number {
    return this.nextUint32() / 4294967296;
  }

  /** Decimal en [min, max). */
  float(min: number, max: number): number {
    if (!Number.isFinite(min) || !Number.isFinite(max) || max < min) {
      throw new RangeError(`Rango decimal no válido: [${min}, ${max})`);
    }
    return min + this.next() * (max - min);
  }

  /** Entero en [min, max], ambos incluidos. */
  int(min: number, max: number): number {
    // Más de 2^32 valores no se pueden cubrir con 32 bits de aleatoriedad.
    if (
      !Number.isSafeInteger(min) ||
      !Number.isSafeInteger(max) ||
      max < min ||
      max - min >= 2 ** 32
    ) {
      throw new RangeError(`Rango de enteros no válido: [${min}, ${max}]`);
    }
    return min + Math.floor(this.next() * (max - min + 1));
  }

  /** `true` con probabilidad `p` (0 = nunca, 1 = siempre). */
  chance(p: number): boolean {
    if (Number.isNaN(p)) throw new RangeError('La probabilidad no puede ser NaN');
    return this.next() < p;
  }

  /** Elemento al azar de una lista no vacía. */
  pick<T>(items: readonly T[]): T {
    if (items.length === 0) throw new RangeError('No se puede elegir de una lista vacía');
    return items[this.int(0, items.length - 1)] as T;
  }

  /** Copia barajada de la lista (Fisher-Yates); no modifica la original. */
  shuffle<T>(items: readonly T[]): T[] {
    const result = [...items];
    for (let i = result.length - 1; i > 0; i--) {
      const j = this.int(0, i);
      [result[i], result[j]] = [result[j] as T, result[i] as T];
    }
    return result;
  }

  /**
   * Flujo independiente derivado de la semilla y una etiqueta (p. ej. 'rooms', 'loot').
   * No depende de cuántos números se hayan sacado de este generador, así que añadir
   * una tirada en un sistema no cambia los resultados de los demás.
   */
  stream(label: string): Rng {
    // Sin '/' en la etiqueta: si no, stream('a/b') y stream('a').stream('b') coincidirían.
    if (!STREAM_LABEL_PATTERN.test(label)) {
      throw new RangeError(`Etiqueta de flujo no válida: "${label}" (a-z, 0-9 o _)`);
    }
    return new Rng(`${this.seed}/${label}`);
  }
}
