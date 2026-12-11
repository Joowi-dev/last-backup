# LAST BACKUP

Roguelite de disparos con vista cenital y ambientación cyberpunk, para navegador.

> En desarrollo. Título provisional.

## Ejecutar en local
```bash
npm install
npm run dev
```

## Scripts
| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo |
| `npm run typecheck` | Comprobación de tipos (`tsc --noEmit`) |
| `npm run lint` | ESLint |
| `npm run format` | Formatea el código con Prettier |
| `npm run format:check` | Comprueba el formato sin modificar archivos |
| `npm run test` | Tests unitarios (Vitest) |
| `npm run test:e2e` | Tests end-to-end de humo (Playwright) |
| `npm run build` | Build de producción en `dist/` |
| `npm run check` | typecheck + lint + format:check + test + build |

## Parámetros de depuración
| Parámetro | Efecto |
|---|---|
| `?debug=1` | Hitboxes, FPS, semilla actual, calor y RAM |
| `?seed=12345` | Partida reproducible |
| `?room=<id>` | Carga directamente una sala |

## Documentación
- [Diseño del juego](docs/GDD.md)
- [Hoja de ruta](docs/ROADMAP.md)
- [Créditos y licencias](docs/CREDITS.md)

## Stack
Phaser 4 · TypeScript · Vite · Vitest · Playwright

## Autor
Joel Mendoza Acosta

## Licencia
El código se publica bajo licencia [MIT](LICENSE). Los assets de terceros tienen sus propias licencias, listadas en [CREDITS.md](docs/CREDITS.md).
