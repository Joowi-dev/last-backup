# LAST BACKUP — Documento de Diseño (GDD) v0.1

> Título provisional. Estado: **borrador para validar**. Las decisiones marcadas como `PENDIENTE` no se implementan hasta cerrarlas.
> Este documento es la fuente de verdad del diseño. Si el código contradice al GDD, gana el GDD (o se actualiza el GDD en el mismo PR, justificándolo).

---

## 1. Resumen

| Campo | Valor |
|---|---|
| Género | Roguelite de acción, disparos con vista cenital (twin-stick) |
| Plataforma | Navegador (escritorio). Android en el futuro (fuera de alcance de v1) |
| Motor | Phaser 4 + TypeScript + Vite |
| Duración de una partida | 20–30 min la partida completa · ~8 min el MVP (1 sector) |
| Estilo visual | Pixel art cenital, neón sobre fondos oscuros |
| Jugadores | 1 |

**Frase de venta:** asaltas una torre corporativa piso a piso con un cuerpo lleno de implantes que se sobrecalienta cuanto más poder usas. Cuando mueres, te restauran desde tu último backup… y la deuda sube.

## 2. Pilares de diseño

Toda decisión se valida contra estos pilares. Si una función no sirve a ninguno, se descarta.

1. **Riesgo por calor.** Ser más fuerte siempre cuesta calor. Jugar "en caliente" da más daño, pero puede bloquearte.
2. **Hackear es un arma.** El hackeo es una acción de combate en tiempo real, no un minijuego aparte.
3. **Cada partida es distinta.** Salas, enemigos e implantes salen combinados al azar; las sinergias entre implantes crean builds.
4. **Partidas cortas, decisiones rápidas.** Nada de inventarios complejos ni menús largos dentro de la partida.

## 3. Premisa y ambientación

- **Ciudad:** Nueva Meridia, 2097. Megaciudad vertical controlada por corporaciones.
- **Objetivo:** la Torre Halcyon, sede de Halcyon Dynamics, la corporación que te "alquila" el cuerpo.
- **Protagonista:** mercenaria/o endeudada/o. Su mente vive en un servidor de backups; el cuerpo es propiedad de la corporación.
- **Justificación del bucle roguelite:** al morir, tu conciencia se restaura desde el último backup en un cuerpo nuevo. Cada restauración aumenta tu deuda.
- **Meta final:** llegar al núcleo de servidores de la torre y borrar tu contrato… o tu backup.

**Regla de propiedad intelectual:** el mundo es original. No se usan nombres, términos ni elementos de franquicias existentes (p. ej. *Night City*, *ripperdoc*, *netrunner*, *eddies*, *Sandevistan*, *Arasaka*). Se usan equivalentes propios (ver glosario §12).

## 4. Bucles de juego

### 4.1 Momento a momento (segundos)
Moverse → apuntar → disparar → esquivar con dash → hackear un objetivo → gestionar el calor.

### 4.2 Partida (minutos)
1. Empiezas en el **Sector 1** con el arma base y 0 implantes.
2. Al limpiar cada sala, eliges una salida entre 2–3. Cada salida muestra el icono de su recompensa.
3. Tras 6–8 salas, jefe del sector → siguiente sector.
4. Mueres o ganas → vuelves al **Hub**.

### 4.3 Meta (entre partidas)
- Ganas **Fragmentos de datos** (moneda persistente) durante la partida.
- En el Hub los gastas en **desbloqueos** (nuevos implantes y armas que pasan a aparecer en el pool) y en algunas mejoras pequeñas.
- **Regla:** la progresión es sobre todo *horizontal* (más variedad), no *vertical* (más estadísticas). Evita que el juego sea solo "repetir hasta tener stats".

## 5. Controles (escritorio)

| Acción | Tecla |
|---|---|
| Mover | WASD |
| Apuntar | Ratón |
| Disparar | Clic izquierdo (mantener) |
| Dash | Espacio |
| Hackear objetivo bajo el cursor | Q |
| Interactuar | E |
| Cambiar arma | Rueda / 1–2 |
| Pausa | Esc |

`PENDIENTE` (post-v1): mando y controles táctiles (dos joysticks virtuales) para Android.

## 6. Sistemas

### 6.1 Integridad (vida)
- Integridad base: 6 puntos (medio punto = 1 golpe débil). `PENDIENTE` ajustar tras el prototipo.
- Invulnerabilidad breve tras recibir daño (~0,8 s) y durante el dash.

### 6.2 Calor (mecánica distintiva)
- Barra de 0 a 100.
- **Suben calor:** dash (+10), hackeo (+15 a +30 según el objetivo), implantes activos (+X cada uno).
- **Baja calor:** se disipa solo (−12/s) si no generas calor durante 1 s.
- **Zona de overclock (70–99):** +25 % de daño y cadencia. Efecto visual de glitch suave.
- **Sobrecalentamiento (100):** 1,5 s sin poder hacer dash ni hackear, pierdes 1 de integridad y el calor baja a 40.
- Las armas **no** generan calor en v1 (lo generan las habilidades). Hay implantes que cambian estas reglas.

### 6.3 Hackeo
- Q sobre un objetivo hackeable a menos de 220 px. Requiere **RAM**: 3 cargas, se recarga 1 cada 6 s.
- El hackeo tarda 0,4 s (interrumpible si recibes daño). `PENDIENTE` decidir si se interrumpe.

| Objetivo | Efecto |
|---|---|
| Torreta | Pasa a tu bando durante 10 s |
| Dron | Se cortocircuita y explota (daño en área) |
| Cámara | Desactiva los refuerzos de la sala |
| Enemigo ciborg | Aturdido 2 s |
| Puerta sellada | Abre una sala secreta con recompensa |

### 6.4 Armas (MVP: 3)

| Arma | Daño | Cadencia | Notas |
|---|---|---|---|
| Pistola (base) | 2 | media | precisa, munición infinita |
| Subfusil | 1 | alta | dispersión alta |
| Escopeta | 1 × 6 perdigones | baja | empuja a los enemigos |

Post-MVP: rifle de raíl (atraviesa), hoja monofilamento (cuerpo a cuerpo), lanzador EMP.
**Todas las estadísticas viven en `src/data/weapons.ts`**, nunca escritas a mano en entidades.

### 6.5 Implantes (MVP: ~10)
Cada implante ocupa una **ranura**: Ojos, Brazos, Piernas, Sistema nervioso, Piel, Deck. Una ranura = un implante; si coges otro para la misma ranura, sustituyes el anterior (decisión rápida, pilar 4).

| Implante | Ranura | Efecto |
|---|---|---|
| Óptica de puntería | Ojos | +15 % de probabilidad de crítico |
| Escáner térmico | Ojos | Ves a los enemigos a través de las paredes |
| Estabilizador | Brazos | −40 % de dispersión |
| Brazo hidráulico | Brazos | El dash empuja y daña a los enemigos |
| Muelles reforzados | Piernas | 2 cargas de dash |
| Pistones EMP | Piernas | El dash deja una estela que aturde drones |
| Acelerador sináptico | Sistema nervioso | Activo: cámara lenta 2 s (+35 calor) |
| Dermis balística | Piel | El primer golpe de cada sala no hace daño |
| Disipador | Piel | El calor baja un 50 % más rápido |
| Gusano | Deck | El hackeo salta a 1 objetivo cercano |
| Deck de contrabando | Deck | +1 carga de RAM |

**Sinergias buscadas (ejemplos):** Gusano + torretas = cadena de torretas aliadas; Disipador + Acelerador = cámara lenta frecuente; Brazo hidráulico + Muelles = build de embestida.

### 6.6 Enemigos (MVP: Sector 1)

| Enemigo | Comportamiento | Hackeable |
|---|---|---|
| Guardia corporativo | Dispara ráfagas cortas, busca cobertura | No |
| Dron vigía | Vuela en círculos, dispara, ignora obstáculos | Sí → explota |
| Torreta | Fija, gira y dispara en línea | Sí → aliada |
| Sabueso mecánico | Cuerpo a cuerpo rápido, embiste en línea recta (telegrafiado) | Sí → aturdido |
| Pesado (élite) | Lento, escopeta, mucha vida | Sí → aturdido |

**Sector 2 (post-MVP):** Hacker enemigo (te hackea: +calor o te bloquea el dash), Asesino óptico (camuflaje, visible al acercarte).

**Regla de diseño:** todo ataque peligroso se **telegrafía** (destello, línea de aviso o sonido ≥ 0,5 s antes).

### 6.7 Jefe del Sector 1 — Mech de seguridad "Cerbero"
- **Fase 1 (100–50 %):** barrido de ametralladora en arco; misiles con marca previa en el suelo.
- **Fase 2 (< 50 %):** invoca 2 drones (hackeables: hacerlos explotar junto al jefe es la estrategia buscada) y acelera los patrones.

### 6.8 Salas y generación
- Las **salas se diseñan a mano** en Tiled (formato `.tmj`) y el generador las **combina** al azar. No hay generación procedural de geometría (demasiado coste para la v1).
- Tipos de sala: Combate, Élite, Mercado negro (tienda), Clínica clandestina (elige 1 de 3 implantes), Terminal (evento/sala secreta), Descanso (recupera integridad), Jefe.
- Pool del MVP: 10–12 salas de combate + 1 de cada especial + jefe.
- **Semilla:** toda partida tiene una semilla. Misma semilla = misma partida (salas, oleadas y recompensas). Imprescindible para depurar y para tests.

### 6.9 Economía en partida
- **Créditos:** caen de los enemigos; se gastan en el Mercado negro; se pierden al morir.
- **Fragmentos de datos:** escasos; persisten entre partidas.

### 6.10 Guardado
- `localStorage`: progreso meta (fragmentos, desbloqueos, estadísticas) y opciones. Con versión de esquema y migración.
- La partida en curso **no** se guarda en v1.

## 7. Estilo visual y audio

- Pixel art cenital. Resolución base **640×360**, escalada solo en múltiplos enteros (×2 = 1280×720, ×3 = 1920×1080); si la ventana no llega a un múltiplo, se rellena con bandas. **Tamaño de tile `PENDIENTE` hasta elegir los assets** (16 o 32 px).
- Paleta: fondos azul noche / morado oscuro; acentos magenta y cian; amarillo para avisos de peligro.
- Efectos: brillo neón con los filtros de Phaser 4, sacudida de cámara, hit-stop corto (2–3 frames), destellos al recibir daño, partículas de chispas. Todo el "juice" es desactivable en Opciones (accesibilidad).
- Audio: synthwave / darksynth. Efectos de sonido para disparo, impacto, dash, hackeo y aviso de calor alto.
- **Licencias:** todo asset externo se registra en `docs/CREDITS.md` (autor, fuente, licencia). Sin licencia compatible = no entra.

## 8. HUD e interfaz

- HUD: integridad (arriba izquierda), barra de calor (destacada), cargas de RAM, créditos, arma actual, minimapa de salas visitadas.
- Pantallas: Título → Hub → Partida → Muerte/Victoria (resumen de la partida) → Hub.
- Opciones: volumen, desactivar sacudida/glitch, mostrar FPS.

## 9. Alcance

### 9.1 MVP (vertical slice) — "¿es divertido?"
- 1 sector completo (8 salas + jefe), 3 armas, 5 enemigos, ~10 implantes.
- Calor, hackeo, dash, muerte y reinicio, semilla.
- Placeholders aceptables (rectángulos de colores) hasta integrar los assets.

### 9.2 v1.0 — publicable
- 3 sectores + 3 jefes, Hub con desbloqueos, audio, menús, guardado, pulido.
- Deploy en itch.io o GitHub Pages.

### 9.3 Fuera de alcance de v1
Multijugador, historia ramificada, editor de niveles, controles táctiles, Android, tablas de clasificación online.

## 10. Métricas objetivo
- 60 FPS estables en un portátil de gama media con 60 entidades en pantalla.
- Carga inicial < 5 s con conexión normal.
- Una partida al MVP en menos de 10 minutos.

## 11. Decisiones pendientes
| ID | Decisión | Se decide en |
|---|---|---|
| D1 | Título definitivo | Antes de la v1 |
| D2 | Tamaño de tile (resolución base cerrada: 640×360) | Al elegir los assets |
| D3 | Valores de integridad, calor y daño | Tras jugar el prototipo |
| D4 | ¿Se interrumpe el hackeo al recibir daño? | Prototipo |
| D5 | Narrativa del Hub (personajes, diálogos) | Post-MVP |

## 12. Glosario propio
| Término del juego | Significado |
|---|---|
| Backup | Copia de tu mente; reaparecer tras morir |
| Clínica clandestina | Sala donde se instalan implantes |
| Deck | Ranura de implante de hackeo |
| Fragmentos de datos | Moneda persistente |
| Créditos | Moneda de la partida |
| Calor | Recurso de riesgo de las habilidades |
| RAM | Cargas de hackeo |
