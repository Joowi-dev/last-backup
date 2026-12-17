# LAST BACKUP — Documento de Diseño (GDD) v0.2

> Título provisional. Este documento describe el juego **tal como está en `main`** (alpha jugable). Cuando el código y este documento no coincidan, manda el código: se corrige el documento.
> Casi todos los números son **provisionales** y viven en `src/data/` (sobre todo `src/data/balance.ts`, donde cada valor va marcado `[GDD]` o `[PROV]`). Aquí solo se citan los que definen cómo se juega; para el resto, el archivo de datos es la referencia.

---

## 1. Resumen

| Campo | Valor |
|---|---|
| Género | Roguelite de acción, disparos con vista cenital (twin-stick) |
| Plataforma | Navegador de escritorio. Android y mando, más adelante |
| Motor | Phaser 4 + TypeScript + Vite |
| Duración de una partida | 20–30 min (tres niveles de 8 salas y jefe) |
| Estilo visual | Pixel art de baja resolución, neón sobre fondos oscuros |
| Jugadores | 1 |

**Frase de venta:** subes desde el muelle hasta la torre corporativa con un cuerpo lleno de implantes que se sobrecalienta cuanto más poder usas. Cuando mueres, te restauran desde tu último backup… y la deuda sube.

## 2. Pilares de diseño

Toda mecánica nueva se valida contra estos pilares. Si no sirve a ninguno, se descarta.

1. **Riesgo por calor.** Ser más fuerte cuesta calor. Jugar en caliente da más daño, pero puede bloquearte o matarte.
2. **Hackear es un arma.** El hackeo es una acción de combate en tiempo real, no un minijuego aparte.
3. **Cada partida es distinta.** Salas, enemigos, implantes, objetos y mascotas salen combinados al azar; sinergias y transformaciones crean builds.
4. **Decisiones rápidas.** Nada de inventarios complejos: dos armas, una habilidad por tecla y lo demás se acumula solo.

## 3. Premisa y ambientación

- **Ciudad:** Nueva Meridia, 2097. Megaciudad vertical controlada por corporaciones.
- **Objetivo:** la Torre Halcyon, sede de Halcyon Dynamics, la corporación que te «alquila» el cuerpo.
- **Protagonistas:** seis mercenarios endeudados (§6.1). Su mente vive en un servidor de backups; el cuerpo es propiedad de la corporación.
- **Bucle roguelite:** al morir, tu conciencia se restaura desde el último backup en un cuerpo nuevo y empiezas desde el muelle. Cada restauración suma deuda.
- **Meta final:** llegar al núcleo de servidores de la torre y borrar tu contrato… o tu backup.

**Regla de propiedad intelectual:** el mundo es original. No se usan nombres, términos ni elementos de franquicias existentes (*Night City*, *ripperdoc*, *netrunner*, *eddies*, *Sandevistan*, *Arasaka*…). Se usan equivalentes propios (glosario §12). Las mecánicas pueden inspirarse en el género, pero con nombre y dibujo propios.

## 4. Bucles de juego

### 4.1 Momento a momento
Moverse → apuntar → disparar → esquivar con dash → hackear → gestionar calor y RAM.

### 4.2 Partida
1. Eliges personaje (cada uno con arma de serie y pasiva propias).
2. Tres niveles seguidos: **muelle → calle → edificio** (§6.9). Cada nivel son 8 salas y un jefe.
3. Al limpiar una sala eliges entre 2–3 puertas, cada una con el icono de su recompensa.
4. Vencer a un jefe que no es el último cura 3 de integridad y da un implante a elegir.
5. Mueres o ganas → resumen → título. Al morir se empieza siempre desde el principio.

### 4.3 Meta (entre partidas)
- **Fragmentos de datos** (moneda persistente, escasa): se gastan en **Desbloqueos** (implantes y armas que entran en el pool, más tres mejoras pequeñas).
- **Misiones** por personaje y modo **Hogares** (§6.13).
- **Bestiario**: cada enemigo se desbloquea al derrotarlo.
- **Regla:** la progresión es sobre todo horizontal (más variedad), no vertical (más estadísticas).

## 5. Controles (escritorio)

| Acción | Tecla |
|---|---|
| Mover / apuntar / disparar | WASD / ratón / clic izquierdo (mantener) |
| Dash | Espacio |
| Hackear lo que hay bajo el cursor | Q |
| Habilidad de brazos / sistema nervioso / piel | Clic derecho / F / R |
| Coger, comprar, firmar | E |
| Cambiar arma | 1, 2 o rueda |
| Pausa (mejoras, controles, opciones, salir) | Esc |
| Transformaciones (desde la pausa) | V |
| Pantalla completa | P |
| Silenciar todo / la música | M / N |

Con `?debug=1`: G inmortal, K limpiar sala, I siguiente implante, O siguiente arma, Y siguiente objeto, U siguiente mascota.

`PENDIENTE`: mando y controles táctiles.

## 6. Sistemas

### 6.1 Protagonistas
Se eligen en un menú antes de la partida (historia, pasiva y retrato). Cada uno empieza con un arma de serie propia en la ranura 1, con munición infinita, que nunca sale en salas ni tiendas. Datos en `src/data/heroes.ts`. Todo provisional.

| Personaje | Arma de serie | Pasiva |
|---|---|---|
| Ronin | Pistola de duelo (lenta, fuerte, atraviesa a uno) | **Desenvaine:** cada dash acaba en un tajo de área que corta balas |
| Nómada | Recortada de chatarra (4 perdigones) | **Chatarrero:** +25 % de créditos, más munición en el suelo y precios más bajos |
| Espectro | Emisor de pulsos (rápido y flojo) | **Cables sueltos:** cada hackeo aturde y daña a los cercanos; los golpes no lo interrumpen |
| Cromo | Pistola | **Purga térmica:** sobrecalentarse no quita integridad, explota a su alrededor |
| Punk | Remachadora (rebota una vez) | **Brazo de serie:** empieza con los Puños de demolición y los brazos recargan el doble |
| Oni | Subfusil corto | **Demonio interior:** +10 % de daño por cada punto de integridad que le falta |

### 6.2 Integridad
- 6 puntos. Golpe débil 0,5, golpe fuerte 1. Invulnerabilidad de 0,8 s tras recibir daño y durante el dash.
- Los enemigos y sus peligros hacen el doble de daño que en las primeras versiones (`ENEMY_DAMAGE = 2`, provisional).

### 6.3 Calor
- Barra de 0 a 100. Lo suben el dash (+10), el hackeo (+15 a +30 según el objetivo), habilidades activas y algunas armas de calor.
- Se disipa solo (−12/s) tras 1 s sin generar calor.
- **Overclock (70–99):** +25 % de daño y cadencia.
- **Sobrecalentamiento (100):** 1,5 s sin dash ni hackeo, pierdes 1 de integridad (puede matar) y el calor baja a 40.
- **Válvula de purga** (implante de piel, R): con 40 o más de calor, lo cambia todo por una onda que daña y borra balas; más calor, onda mayor. Recarga 3 s.
- Hay armas, implantes y objetos que juegan con el calor (bonus en frío por debajo de 30, bonus en caliente, etc.).

### 6.4 Hackeo y RAM
- Q sobre un objetivo a menos de 220 px. Gasta 1 de **RAM** (3 cargas, 1 cada 6 s) y tarda 0,4 s.
- Se interrumpe al recibir daño, sin gastar RAM ni calor (decisión D4, provisional).
- Quien es hackeado queda **expuesto** 4 s: recibe un 40 % más de daño.
- **Descargador de RAM** (implante de sistema nervioso, F): gasta 1 de RAM, borra las balas cercanas y aturde; a nivel 3 también daña.

| Objetivo | Efecto |
|---|---|
| Torreta, centinela, arpón de cubierta | Pasa a tu bando 10 s |
| Drones y voladores | Se cortocircuitan y explotan (daño en área) |
| Cámara | Desactiva los refuerzos de la sala |
| Enemigo ciborg (sabueso, pesado, capataz, exosoldado…) | Aturdido 2 s |
| Puerta sellada | Abre una sala secreta |

### 6.5 Armas
- **Dos ranuras:** la 1 es el arma de serie del personaje; la 2, la encontrada que elijas, con munición limitada. No se llevan más.
- 6 armas de serie y 20 que se encuentran: subfusil, escopeta, revólver pesado, fusil de plasma, rifle de precisión, clavadora, lanzallamas, dardera, carámbano, ballesta triple, lanzabombonas, avispero, hierro largo, hoz orbital, condensador (mantén el disparo para soltar un rayo que atraviesa y solo rebota con objetos de rebote; 12 rayos de munición) y las de calor y RAM (cañón térmico, ametralladora de fusión, caldera, pistola de enlace, chupadatos).
- Los efectos especiales de un arma solo actúan mientras es la que se empuña.
- Todas las estadísticas viven en `WEAPONS` (`src/data/balance.ts`).

### 6.6 Implantes
- 47 implantes repartidos en seis partes del cuerpo: Ojos, Brazos, Piernas, Sistema nervioso, Piel y Deck (`src/data/implants.ts`).
- **Niveles 1 a 3:** volver a coger un implante lo mejora.
- Las pasivas se acumulan. Las **activas** van una por tecla (brazos: clic derecho; sistema nervioso: F; piel: R): coger otra activa de la misma parte sustituye a la anterior (`src/data/abilities.ts`).
- La purga y la descarga no son acciones de todos: hay que encontrar su implante. Los objetos que las mejoran solo salen si se lleva el implante.
- **Ofertas:** lo que ya ha salido pesa menos; cambiar de brazo es raro; toda oferta de dos o más incluye al menos uno que cambia la forma de jugar. Pesos en `src/systems/run/offers.ts`.
- **Contratos:** un implante que cambia la forma de jugar, ya a nivel 3, a cambio de integridad máxima o de deuda y fragmentos. Salen en el terminal y a veces en la clínica.

### 6.7 Objetos, mascotas, sinergias y transformaciones
- **Objetos** (108, `src/data/relics.ts`): pasivos que se acumulan sin ocupar ranura. Tras una élite o una sala con interferencia siempre sale uno; tras otras salas, a veces. El mercado vende dos.
- **Objetos de integridad** (provisionales): Placa de blindaje (+1 de integridad máxima), Corazón de repuesto (+2, pero -8 % de velocidad) y Póliza de Halcyon (+1, y cada contrato de integridad, también los ya firmados, cuesta 1 menos). Con la integridad máxima por debajo de la inicial salen el doble.
- **Recompensa al despejar una sala:** una sola elección de 2 opciones (3 con el Catálogo ampliado). En las élite, dos elecciones: implantes (2, o 3 con el Catálogo) y objetos (2). El objeto o la mascota que salgan de más ocupan una de esas plazas. Las salas de armas no mezclan: ofrecen solo armas (2, o 3 con el Catálogo), sin objeto ni mascota de más; la excepción es la sala de armas con interferencia, que mantiene su objeto seguro. La primera sala de cada nivel ofrece solo brazos.
- **Mascotas** (9, `src/data/pets.ts`): hasta seis a la vez. En la segunda sala de cada nivel se elige una; el mercado vende otra.
- **Sinergias** (30, `src/data/synergies.ts`): dos piezas concretas a la vez dan un efecto propio. La oferta avisa si completa una y esas piezas salen más.
- **Transformaciones** (7): tres objetos de la misma familia (o tres mascotas) transforman al personaje, con un accesorio visible sobre el sprite: Arsenal andante, Laboratorio ambulante, Cuerpo eléctrico, Rey de la chatarra, Carnicería, Fantasma de carretera y Jefe de la manada.

### 6.8 Enemigos
Todo ataque peligroso se **telegrafía** al menos 0,5 s antes (destello, línea de aviso o sonido). Estadísticas en `ENEMIES` (`src/data/balance.ts`); bestiario en `src/data/bestiary.ts`.

| Nivel | Enemigos | Élite |
|---|---|---|
| Muelle | Estibador, Contrabandista, Incendiaria, Arpón de cubierta, Gaviota de chatarra, Desguazador | Capataz |
| Calle | Agente de seguridad, Antidisturbios, Tirador, Granadero, Centinela, Dron antidisturbios, Repartidor | Exosoldado |
| Edificio | Guardia corporativo, Dron vigía, Torreta, Sabueso mecánico, Ejecutor, Dinamitero | Pesado |

- **Variantes:** blindado (escudo), explosivo (carga al morir) y veloz. Cada vez más frecuentes, hasta el 45 %.
- **Ecos:** si mueres con implantes u objetos, tu cuerpo vuelve como minijefe en ese nivel, con barra propia. Su build lo hace más fuerte: más vida por cada pieza que llevaba y más balas por disparo con muchas piezas u objetos de calibre (`ECHO` en `balance.ts`, provisional). Al vencerlo eliges uno de entre dos objetos de esa partida; si no queda ninguno que sirva, suelta uno de sus implantes.
- **Cobradores:** con 50.000 o más de deuda aparece uno por nivel (§6.11).

### 6.9 Niveles y jefes
Tres niveles por partida (`src/data/sectors.ts`). La vida de los enemigos sube ×1, ×1,45 y ×1,9, y las oleadas un 15 %, 50 % y 90 %.

| Nivel | Ambiente | Jefe |
|---|---|---|
| 1 · El muelle | Recién llegado a la ciudad: enemigos pobres, de cerca, fuego y arpones | **El Salitre**, pescador con un arpón por brazo: arrastra, lanza redes y barre con el ancla. A media vida llama refuerzos |
| 2 · La calle | Guardias y soldados con armas más avanzadas | **El Bastión**, guardia gigante ante la fachada de Halcyon: embiste y queda expuesto si se estampa; golpea el suelo y barre con el cañón |
| 3 · El edificio | Seguridad corporativa | **Cerbero**, mech de seguridad: barrido de ametralladora y misiles marcados; en la fase 2 invoca drones hackeables y acelera |

Cada jefe tiene una presentación animada al entrar en su sala, con ilustración propia.

### 6.10 Salas
- Salas diseñadas a mano como texto en `src/data/rooms.ts` (no en Tiled); el generador las combina con la semilla.
- Tipos: combate, élite, mercado (atiende **La Costurera**, anciana de brazos quirúrgicos), clínica (1 de 3 implantes), terminal (eventos, contratos y abono de deuda), descanso, secreta y jefe. De la sala 3 a la 8 de cada nivel hay siempre una opción fija: clínica, élite, mercado, terminal, élite, descanso.
- **Élite:** premio doble (una elección de 2 implantes y otra de 2 objetos, más un fragmento). Oleada un 20 % mayor, enemigos con un 30 % más de vida y un minijefe (el enemigo de élite del nivel) con el triple, y barra de vida propia arriba. Valores provisionales (`ELITE` en `src/data/balance.ts`).
- **Cámaras de refuerzos:** van en la pared de arriba entre las puertas o en los laterales, nunca junto a una puerta.
- **Interferencias:** una regla cambia hasta limpiar la sala (apagón, horno, cristal…) a cambio de mejor recompensa: curas, créditos y fragmentos dobles, y un objeto seguro entre las opciones. Como mucho una por paso y siempre con otra puerta (`src/data/interferences.ts`).
- **Visión:** lo que queda tras una pared respecto al personaje se oscurece.
- **Semilla:** misma semilla = misma partida (salas, oleadas y recompensas), con cualquier personaje.

### 6.11 Economía y deuda
- **Créditos:** caen de los enemigos (el 40 % de su valor) y de las salas de créditos; se gastan en el mercado; se pierden al morir.
- **Precios (provisionales):** implante 50, arma 40, reparación 18, munición 10.
- **Fragmentos:** sala 1, élite 1, jefe 2. Una partida ganada deja unos 15. Desbloqueos de 10 a 20, mejoras de 8 a 30.
- **Deuda:** cada muerte suma 12.500. Se abona en el mercado y el terminal (30 créditos saldan 12.500). Con 50.000 o más, aparecen cobradores.

### 6.12 Guardado
- `localStorage`: progreso meta (fragmentos, desbloqueos, deuda, misiones), bestiario y hogares, cada uno con su clave.
- La partida en curso no se guarda.

### 6.13 Misiones y Hogares
- **Hogares:** modo de historia sin combate en el título. Cada personaje tiene su sitio (dojo, carretera, apartamento 11-B, almacén de androides, chatarrería, morgue) con 11 a 15 objetos que se examinan y un dueño que habla (`src/data/homes.ts`).
- **Misiones:** cada hogar ofrece una cadena de tres. Solo avanza jugando con ese personaje y da fragmentos y premios exclusivos suyos (objetos y una mascota de inicio) (`src/data/quests.ts`).
- Los textos de historia son provisionales.

## 7. Estilo visual y audio

- **Pixel art de baja resolución** dibujado por código. Personajes y enemigos se mantienen pequeños y pixelados: no se sube su resolución ni se usan modelos 3D. Iconos, armas, objetos y mascotas tienen algo más de detalle.
- **Pantalla:** el lienzo ocupa toda la ventana y la escala no es entera (a 1920×1080 se ven unos 768×432 píxeles de sala). Celda de 32 px.
- Paleta: fondos azul noche y morado oscuro; acentos magenta y cian; amarillo para avisos de peligro. Cada nivel tiene su color de neón.
- Efectos: sacudida de cámara, hit-stop corto, destellos de daño y partículas. Sacudidas y destellos se pueden desactivar en Opciones.
- **Audio:** cuatro pistas CC0 (título, partida en dos capas en fase —calma y combate— y jefes). Efectos de sonido sintetizados.
- **Licencias:** todo asset externo se registra en `docs/CREDITS.md`. Sin licencia compatible, no entra.

## 8. Interfaz

- **HUD:** retrato e integridad, calor, RAM, créditos, armas y munición, mapa del nivel en curso y barra de habilidades de cinco ranuras (dash, hackeo y las tres activas, con tecla, nivel, cargas y recarga en rueda).
- **Pausa:** el cuerpo del personaje con un implante en cada parte; se describe el que se señala. Debajo, las transformaciones activas o empezadas (rombos que se llenan con cada pieza), objetos y mascotas. Con V, la lista de las siete transformaciones con lo que hacen, su progreso y las piezas que se llevan.
- **Pantallas:** Título → Personajes → Partida → Resumen. Desde el título: Desbloqueos, Bestiario y Hogares.
- Textos cortos en los menús.

## 9. Alcance

- **Hecho (alpha):** todo lo de este documento.
- **Siguiente:** ver `docs/ROADMAP.md`, que es una lista de mejoras e ideas, no de fases.
- **Fuera de alcance por ahora:** multijugador, historia ramificada, editor de niveles, clasificaciones online.

## 10. Métricas objetivo
- 60 FPS estables en un portátil de gama media con 60 entidades en pantalla.
- Carga inicial de menos de 5 s.

## 11. Decisiones abiertas

| ID | Decisión |
|---|---|
| D1 | Título definitivo |
| D3 | Valores definitivos de integridad, calor, daño y economía (todo provisional ahora) |
| D6 | Si el arte actual de personajes es el definitivo |
| D7 | Figuras de cuerpo entero en la pantalla de pausa |
| D8 | Qué hace la deuda además de traer cobradores |

Cerradas: D2 (celda de 32 px, pantalla completa sin escala entera), D4 (el hackeo se interrumpe al recibir daño, sin gastar nada), D5 (narrativa: modo Hogares y misiones).

## 12. Glosario propio

| Término | Significado |
|---|---|
| Backup | Copia de tu mente; reaparecer tras morir |
| Clínica clandestina | Sala donde se instalan implantes |
| La Costurera | Quien atiende el mercado |
| Deck | Parte del cuerpo de los implantes de hackeo |
| Fragmentos de datos | Moneda persistente |
| Créditos | Moneda de la partida |
| Deuda | Lo que debes a la corporación por cada restauración |
| Calor | Recurso de riesgo de las habilidades |
| RAM | Cargas de hackeo y descarga |
| Eco | Tu cuerpo anterior, que vuelve como enemigo |
| Interferencia | Regla especial de una sala |
| Transformación | Efecto de reunir tres piezas de una familia |
