# ROADMAP

Reglas:
- **1 tarea = 1 rama = 1 PR.** Rama `feat/<ID>-<descripcion-corta>` (p. ej. `feat/T1.2-armas`). El título del PR empieza por el ID: `[T1.2] Sistema de armas`.
- Una tarea solo empieza cuando sus dependencias están **mergeadas** en `main`.
- La columna **Archivos** indica la zona que toca cada tarea. Dos tareas que tocan la misma zona **no** se desarrollan en paralelo.
- Al terminar una tarea se marca su casilla `[x]` en este archivo, en el mismo PR.
- Los hitos 🎮 se validan jugando, no con tests.

---

## Fase 0 — Base del proyecto (secuencial)

| ✓ | ID | Tarea | Depende de | Archivos |
|---|---|---|---|---|
| [x] | T0.1 | Scaffold Vite + TypeScript estricto + Phaser 4. ESLint, Prettier, Vitest, Playwright. Los scripts de `package.json` del README. `"author": "Joel Mendoza Acosta"` en `package.json`. Workflow de GitHub Actions que ejecute `npm run check` y `npm run test:e2e` en cada PR | — | raíz, `.github/` |
| [ ] | T0.2 | RNG con semilla (`src/core/rng.ts`) + parámetros de depuración `?debug=1`, `?seed=`, `?room=` + escenas vacías: Boot, Preload, Title, Run, Hud | T0.1 | `src/core/`, `src/scenes/` |
| [ ] | T0.3 | Deploy automático de `main` a GitHub Pages con `actions/deploy-pages` (sin rama `gh-pages` ni commits automáticos) | T0.1 | `.github/`, `vite.config.ts` |

## Fase 1 — Prototipo: ¿se siente bien moverse y disparar?

Arte: placeholders (rectángulos y círculos de colores). Nada de assets todavía.

| ✓ | ID | Tarea | Depende de | Archivos |
|---|---|---|---|---|
| [ ] | T1.1 | Jugador: movimiento en 8 direcciones con aceleración/fricción, apuntado con ratón, dash con invulnerabilidad | T0.2 | `src/entities/player/` |
| [ ] | T1.2 | Sistema de armas basado en datos + pool de proyectiles + pistola | T1.1 | `src/systems/weapons/`, `src/data/weapons.ts` |
| [ ] | T1.3 | Enemigo base (vida, daño, muerte) + comportamiento del Guardia con máquina de estados | T0.2 | `src/entities/enemies/`, `src/behaviors/` |
| [ ] | T1.4 | Sala de prueba en Tiled (`.tmj`) con colisiones y puntos de aparición, y su cargador | T0.2 | `public/assets/rooms/`, `src/systems/rooms/` |
| [ ] | T1.5 | Cámara: seguimiento suave, sacudida y hit-stop configurables | T1.1 | `src/systems/camera/` |
| | 🎮 H1 | **Hito:** jugar 15 min. Cerrar las decisiones D3 y D4 del GDD | T1.1–T1.5 | — |

Paralelo posible: T1.1 ∥ T1.3 ∥ T1.4.

## Fase 2 — MVP (1 sector completo)

| ✓ | ID | Tarea | Depende de | Archivos |
|---|---|---|---|---|
| [ ] | T2.1 | `HeatSystem` como lógica pura con tests + barra de calor en el HUD + efectos de overclock y sobrecalentamiento | H1 | `src/systems/heat/`, `src/scenes/Hud*` |
| [ ] | T2.2 | `HackSystem`: cargas de RAM, selección del objetivo bajo el cursor, efectos por tipo de objetivo | T2.1 | `src/systems/hack/` |
| [ ] | T2.3 | Sistema de implantes: ranuras y modificadores (sin `if` por implante en las entidades) + los ~10 implantes del GDD en datos | T2.1, T2.2 | `src/systems/implants/`, `src/data/implants.ts` |
| [ ] | T2.4 | Enemigos: Dron, Torreta, Sabueso, Pesado | H1 | `src/entities/enemies/`, `src/behaviors/`, `src/data/enemies.ts` |
| [ ] | T2.5 | Generador de partida: grafo de salas con semilla, salidas con vista previa de recompensa, carga de salas del pool | T1.4 | `src/systems/rooms/` |
| [ ] | T2.6 | 10–12 salas de combate + salas especiales (Mercado negro, Clínica, Descanso) | T2.5 | `public/assets/rooms/`, `src/data/rooms.ts` |
| [ ] | T2.7 | Jefe "Cerbero" con 2 fases | T2.4 | `src/entities/bosses/` |
| [ ] | T2.8 | Estado de partida, pantalla de muerte/victoria con resumen, reinicio | T2.5 | `src/systems/run/`, `src/scenes/` |
| [ ] | T2.9 | Subfusil y escopeta (solo datos + lo mínimo de código) | T1.2 | `src/data/weapons.ts` |
| [ ] | T2.10 | Test e2e de humo: carga, partida con semilla fija, movimiento, 0 errores en consola | T2.8 | `tests/e2e/` |
| | 🎮 H2 | **Hito:** una partida MVP completa de principio a fin. ¿Es divertido? Lista de cambios | toda la F2 | — |

Paralelo posible: T2.1 ∥ T2.4 ∥ T2.5 ∥ T2.9.

## Fase 3 — Arte (después de elegir los assets)

| ✓ | ID | Tarea | Depende de | Archivos |
|---|---|---|---|---|
| [ ] | T3.1 | Cerrar D2 (tile y resolución). Rellenar `docs/CREDITS.md` con las licencias de los packs elegidos | Elegir assets | `docs/` |
| [ ] | T3.2 | Integrar spritesheets y animaciones del jugador y los enemigos | T3.1 | `public/assets/`, `src/entities/` |
| [ ] | T3.3 | Rehacer las salas con los tilesets reales | T3.1 | `public/assets/rooms/` |
| [ ] | T3.4 | Efectos: partículas, brillo neón con filtros, destellos de daño, opción para desactivarlos | T3.2 | `src/systems/fx/` |

## Fase 4 — v1.0

- Hub con desbloqueos y guardado en `localStorage` con versión de esquema.
- Sectores 2 y 3 con sus enemigos y jefes.
- Audio y opciones.
- Publicación en itch.io.

## Fase 5 — Futuro

- Controles táctiles y mando.
- Empaquetado Android (envolver el build web; se decide cuando la v1 web esté terminada).
