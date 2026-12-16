// Opciones del jugador, guardadas en el navegador. No dependen de la partida.
const KEY = 'last-backup-alpha-options';
const VERSION = 1;

export interface Options {
  /** Volúmenes de 0 a 10. */
  sound: number;
  music: number;
  /** Sacudidas, congelaciones e interferencias de pantalla. */
  effects: boolean;
}

export const MAX_VOLUME = 10;
const DEFAULTS: Readonly<Options> = { sound: MAX_VOLUME, music: MAX_VOLUME, effects: true };

const volume = (value: unknown): number =>
  typeof value === 'number' && Number.isFinite(value)
    ? Math.min(MAX_VOLUME, Math.max(0, Math.round(value)))
    : MAX_VOLUME;

export function parseOptions(raw: string | null): Options {
  if (raw === null) return { ...DEFAULTS };
  try {
    const data = JSON.parse(raw) as (Partial<Options> & { version?: number }) | null;
    if (data === null || data.version !== VERSION) return { ...DEFAULTS };
    return {
      sound: volume(data.sound),
      music: volume(data.music),
      effects: data.effects !== false,
    };
  } catch {
    return { ...DEFAULTS };
  }
}

function read(): Options {
  try {
    return parseOptions(window.localStorage.getItem(KEY));
  } catch {
    return { ...DEFAULTS };
  }
}

/** Opciones en uso: se leen al arrancar y se guardan en cada cambio. */
export const options: Options = read();

export function setOption<K extends keyof Options>(key: K, value: Options[K]): void {
  options[key] = value;
  try {
    window.localStorage.setItem(KEY, JSON.stringify({ version: VERSION, ...options }));
  } catch {
    // Sin almacenamiento disponible: duran lo que dure la pestaña.
  }
}
