// Constantes globales del juego. Sin dependencias de Phaser para poder usarlas desde la lógica pura.

// Tamaño de diseño de los menús y del HUD. El lienzo ocupa toda la ventana: ver core/viewport.ts.
export const GAME_WIDTH = 640;
export const GAME_HEIGHT = 360;

export const SceneKey = {
  Boot: 'Boot',
  Preload: 'Preload',
  Title: 'Title',
  Hub: 'Hub',
  Bestiary: 'Bestiary',
  Homes: 'Homes',
  Home: 'Home',
  Select: 'Select',
  Run: 'Run',
  Hud: 'Hud',
  GameOver: 'GameOver',
} as const;

export type SceneKey = (typeof SceneKey)[keyof typeof SceneKey];

// Claves del registry global de Phaser.
export const RegistryKey = {
  DebugParams: 'debugParams',
} as const;

// Paleta provisional (placeholders hasta la fase de arte).
export const Palette = {
  background: 0x07061a,
  cyan: 0x00e5ff,
  magenta: 0xff2bd6,
  cyanCss: '#00e5ff',
  magentaCss: '#ff2bd6',
  dimCss: '#5a5f8a',
} as const;
