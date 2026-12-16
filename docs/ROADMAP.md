# ROADMAP

El juego ya es jugable de principio a fin (ver `docs/GDD.md`). Este archivo ya no ordena fases: es la lista de **mejoras, arreglos e ideas pendientes**. Se añaden, se quitan o se reordenan según se vayan pidiendo.

## Cómo se trabaja

- Cada petición (o grupo de arreglos relacionados) se hace aparte y termina en un commit con Conventional Commits.
- Antes de dar algo por terminado: `npm run check` y los tests en verde.
- Si una mecánica nueva cambia el diseño, se actualiza `docs/GDD.md` en el mismo commit. Los valores nuevos se marcan `[PROV]` en `src/data/balance.ts`.
- Todo asset externo se registra en `docs/CREDITS.md` antes de entrar.
- Para probar: `npm run dev` y los parámetros `?seed=<texto>` (partida reproducible), `?room=<sala>` (p. ej. `dock`, `street_boss`, `boss`, `combat_01`) y `?debug=1` (teclas de prueba).

Estados: **Idea** (sin decidir), **Decidido** (se hará), **En curso**, **Hecho** (se quita de la lista en la siguiente limpieza).

## Pendiente

### Jugabilidad y equilibrio

| Estado | Mejora | Notas |
|---|---|---|
| Idea | Medir el equilibrio tras doblar el daño enemigo y reiniciar desde el muelle al morir | El jugador automático (`BALANCE=1`) detecta extremos, no la dificultad real; no mide a Cromo |
| Idea | Que la deuda haga algo más que traer cobradores | Decisión D8 del GDD |
| Idea | Revisar el peso de objetos y armas con 108 objetos y 26 armas en el pool | Que no se diluyan las sinergias |
| Idea | Más interferencias y variantes de enemigos | Datos en `interferences.ts` y `variants.ts` |

### Arte e interfaz

| Estado | Mejora | Notas |
|---|---|---|
| Decidido | Figura de cuerpo entero de cada personaje en la pantalla de pausa | Imágenes en pixel art aportadas por el autor; falta decidir si las transformaciones se dibujan encima (D7) |
| Idea | Abrir la pausa también con Tab | |
| Idea | Decidir si el arte actual de personajes es el definitivo | D6 |

### Contenido

| Estado | Mejora | Notas |
|---|---|---|
| Idea | Más jefes o una segunda fase para El Salitre y El Bastión | |
| Idea | Enemigos que te hackean (subir calor o bloquear el dash) | Estaban pensados en el GDD original y no se han hecho |
| Idea | Final de la historia en el núcleo de la torre | Ahora la partida acaba al vencer a Cerbero |

### Técnico y publicación

| Estado | Mejora | Notas |
|---|---|---|
| Idea | Volver a subir tests, ESLint, Prettier y CI a `main` | En `main` solo están `src/`, `public/` y la configuración mínima (scripts `dev`, `build`, `preview`); `npm run check` y los tests solo existen en la copia local de trabajo |
| Idea | Despliegue automático en GitHub Pages | Rama `feat/T0.3-deploy-pages`, sin fusionar; necesita rutas de assets relativas a la base |
| Idea | Música en un formato que lean los Safari antiguos | Dos pistas son OGG |
| Idea | `strictTypeChecked` en ESLint | |
| Idea | Mando, controles táctiles y Android | Envolviendo el build web |
| Idea | Título definitivo | D1 |
