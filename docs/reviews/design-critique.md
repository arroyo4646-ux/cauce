# Crítica de diseño independiente — Cauce (Spoke 7)

- **Fecha:** 2026-12-23
- **Alcance:** vista previa web `web/` (escenario de escritorio y réplica de la app: Inicio, Ahora, Sesiones, Sesión, Análisis, Ajustes, hoja de conexión y diálogo), más contraste con `README.md`, `PRODUCT.md`, `DESIGN.md`, `docs/API.md` y `docs/screenshots/`. Revisión de solo lectura: esta revisión únicamente escribe `docs/reviews/design-critique.md`.
- **Estado revisado:** HEAD `593846f` (árbol de trabajo limpio al cierre). El `README.md` cambió durante la sesión (se rellenó la tabla de Verificación); este informe evalúa la versión presente al cierre.
- **Referencias Impeccable leídas:** `critique-rubric.md`, `critique.md`, `craft-floor.md`, `operate.md`, `ios.md`, `animate.md`, `craft-floor.md` y `degraded/finish-reviewer.md`.
- **Método:** revisión de diseño (Assessment A) y evidencia mecánica/de navegador (Assessment B) ejecutadas por el mismo revisor en contexto único, con Playwright (`/tmp/opencode/pw/node_modules/playwright/index.mjs`, Chromium) y el detector Impeccable.

## Resumen ejecutivo

**Veredicto: `fix`**

La dirección *Observatorio de marea* está construida de verdad y la vista previa es de calidad de exhibición: El Cauce, el reloj de marea, el mapa de calor, la tubería de la Marea del mes y la paleta semántica coral/aqua/teal/ámbar forman un mundo propio, no un dashboard genérico. La interacción es amplia y funciona: todas las pantallas, rangos, scrubbing, búsqueda, filtros, estado vacío, hoja de conexión, diálogo, tema y movimiento responden; los objetivos táctiles miden ≥44 px en todas las pantallas; el foco es visible; Esc cierra y devuelve el foco; y no hay desbordamiento horizontal a 390×844.

No obstante, quedan asuntos materiales antes de declararlo listo: **P1** la etiqueta de «datos de ejemplo» no es visible en el primer viewport móvil mientras se muestra una sesión «En curso» y «hace 2 min»; además hay varios **P2** de honestidad/estado (leyenda de El Cauce sin la quinta capa, errores con texto crudo en inglés y subtítulo atascado en «cargando…», validación de URL inválida, incoherencia entre Reduce Motion del sistema y el interruptor de movimiento, y ausencia del encabezado compacto de escenario que pide `DESIGN.md` en móvil). Son correcciones pequeñas y localizadas; la base es sólida.

## Puntuaciones (1–10)

| Dimensión | Nota | Justificación en una línea |
|---|---:|---|
| Primera impresión | 9 | El escenario 1440×1000 se lee en dos segundos como producto real; Ahora muestra tesis, cifra, delta, leyenda y corriente viva sin plantilla de métricas. |
| Originalidad / mundo propio | 9 | *Observatorio de marea* es específico y coherente: batimetría, vidrio instrumental, reloj de marea y río de capas; no es glassmorphism decorativo ni dashboard oscuro reciclado. |
| Tipografía | 8,5 | Figtree autoalojada con jerarquía clara (título 34, héroe 48, paneles 17, caption 12) y cifras tabulares; sin tamaños <11 px en CSS. |
| Color y contraste | 8,5 | Paleta semántica consistente y Amanecer es un tema propio; contraste medido ≥5,57:1 en claro y ≥8,72:1 en oscuro en textos de muestra; algunos semánticos dependen de tono y no de etiqueta. |
| Maquetación y ritmo | 8,5 | Densidad bien administrada, paneles de 28 px con módulos de relleno local, espaciado regular y sin overflow a 390×844; falta encabezado compacto en móvil y los filtros de Sesiones no son sticky. |
| Gráficos y oficio de datos | 8 | Capas proporcionales, callouts con desglose, mapa 7×24 y tubería honesta (412 M de 600 M, 68,7 %); leyenda de El Cauce omite «Caché esc.», ejes Y sin referencia y hay share de Proyectos sin porcentaje. |
| Movimiento | 8 | Un momento autoral por superficie (revelado de El Cauce, cinta de inicio, barrido de marea/mapa), rAF compartido y bien acotado; inconsistentia del interruptor bajo Reduce Motion del sistema. |
| Interacción y estados | 8 | Todo control probado funciona (dock, tabs, rangos, scrub, búsqueda, filtros, vacío, stepper, sheet, diálogo); fallan mensajes de error y la señalización demo en el primer viewport móvil. |
| Accesibilidad | 8,5 | 0 objetivos <44 px, foco visible 2 px, trampa de foco y Esc correctos, scrubbing por teclado en canvas/mapa; faltan flechas en radiogroups y semántica más ajustada para canvas interactivos. |
| Fidelidad iOS / Liquid Glass | 8,5 | Títulos grandes, barra de pestañas flotante de vidrio, sheet, switches y segmentados se leen como app iOS 26, no como web en marco; sin simulador no se puede validar el render nativo. |
| Copy | 8,5 | Español es-ES calmado, sin exclamaciones, cifras con coma decimal y USD coherentes; algunos préstamos técnicos y abreviaturas («cacheRead», «tok», «Razón.») y redundancias menores. |
| Pulido técnico | 8 | Detector 0/0/0, sin errores de consola en flujos normales, sin overflow, rAF pausado con pestaña oculta; validación de URL laxa, «Failed to fetch» sin traducir y `width` animado en la tubería. |

## Rúbrica Impeccable (síntesis)

**Carga cognitiva:** baja (0–1 ítems fallidos). Foco único por pantalla, agrupación clara por paneles, ≤4 opciones por decisión (rangos, filtros de tipo, stepper, frecuencia de refresco), sin necesidad de recordar información entre pantallas. El único punto discutible es la densidad de Análisis, pero está resuelta en una sola columna con títulos de panel.

**Heurísticas de Nielsen (0–4):**

| # | Heurística | Nota | Punto que falta para subir |
|---|---|---:|---|
| 1 | Visibilidad del estado | 3 | Subtítulo «cargando…» persiste en el panel de error (P2-2); etiqueta demo no visible en primer viewport móvil (P1-1). |
| 2 | Sistema y mundo real | 4 | Léxico y formato es-ES consistentes. |
| 3 | Control y libertad | 4 | Esc, Cancelar/Volver, atrás y restauración de foco funcionan. |
| 4 | Consistencia y estándares | 3 | Leyenda de El Cauce no coincide con las capas del gráfico (P2-1); radiogroups sin flechas (P3-2). |
| 5 | Prevención de errores | 3 | URL malformada «not a url» no se rechaza en cliente (P2-5). |
| 6 | Reconocer > recordar | 4 | Etiquetas, leyendas y estados visibles; filtros y rangos con `aria-pressed`/`aria-checked`. |
| 7 | Flexibilidad y eficiencia | 3 | Teclado en canvas y mapa de calor; faltan flechas en chips de rango/tema (P3-2). |
| 8 | Diseño estético y minimalista | 4 | Cada panel tiene función; el escenario no compite con el dispositivo. |
| 9 | Reconocer y recuperarse de errores | 2 | «Failed to fetch» sin traducir y subtítulo atascado (P2-2); error genérico para URL inválida (P2-5). |
| 10 | Ayuda y documentación | 3 | Microcopy contextual fuerte; README honesto y con Verificación completa; falta ayuda in situ en el campo de URL y en el estado error. |

**Total: 33/40 (Good, 82,5 %).**

**Señales por persona:**

- **Alex (power user):** valora tabs, rangos y scrub con teclado; choca con chips de rango sin flechas y con la obligación de pasar por Ajustes para volver a Inicio en móvil.
- **Sam (accesibilidad):** objetivos táctiles, foco, contraste y nombres accesibles cumplen; Reduce Motion del sistema funciona de entrada, pero el interruptor de movimiento puede contradecir el estado real (P2-3); los canvas usan `role="img"` para controles interactivos.
- **Casey (móvil, una mano):** el formato móvil convence y no hay overflow; el primer viewport no le dice que los datos son de ejemplo (P1-1) y las acciones principales están bien ubicadas en la zona del pulgar.
- **Riley (casos límite):** búsqueda vacía, filtros combinados, hoja con URL inválida, errores de carga, diálogo de reseteo y Escape durante la conexión se comportan de forma predecible; los errores de red de demo muestran inglés crudo.

## Fortalezas

1. **El mundo visual existe y se sostiene.** La malla batimétrica del escenario, las curvas de nivel, los glows de estuario y el vidrio de los paneles construyen un *observatorio de marea* reconocible; los cuatro colores de datos (caché teal, entrada aqua, salida coral, razonamiento ámbar) se usan igual en leyenda, streamgraph, pulso, cartera, mapa de calor y deltas. No hay degradados de texto, eyebrows, rejillas de tarjetas KPI ni morados de plantilla.
2. **El primer viewport cumple la tesis.** En Ahora, El Cauce ocupa el primer plano con 22,0 M tokens, delta +56,3 %, hora pico y bead coral; el scrub actualiza un callout de vidrio con desglose por capa y el gráfico es legible con movimiento desactivado. El total, las sumas por hora y el presupuesto mensual (412 M / 600 M, 68,7 %, proyección 555 M) coinciden con los fixtures.
3. **Interacción y accesibilidad de base muy trabajadas.** Se verificaron 0 objetivos táctiles <44 px en escenario y en todas las pantallas; foco visible; trampa de foco y Esc en hoja y diálogo con retorno de foco; teclado en El Cauce, reloj de marea, pulso y mapa de calor; búsqueda, filtros, estado vacío, stepper y errores simulados; sin overflow horizontal a 390×844; el rAF compartido solo corre con un gráfico activo y la pestaña visible. El detector Impeccable da 0 hallazgos en los tres pases y el README etiqueta honestamente sus capturas como réplica web, no como Simulador.

## Hallazgos

### P0 — Bloqueantes

Ninguno.

### P1 — Materiales

#### P1-1. La condición de datos de ejemplo no se ve en el primer viewport móvil y la sesión sintética parece en directo

- **Dónde:** `web/styles/stage.css:889-910` (`.manifest`, `.stage-bg`, etc. con `display:none` a ≤520 px); `web/js/app.js:799-846` (`renderAhora`: panel «Ahora mismo» con `En curso`, `pulse-dot` y `fmtRelative(active.updatedAt, ref)`), `web/js/app.js:950` (`data-foot` con la nota demo).
- **Qué:** En 390×844 el escenario desaparece por completo (no hay cabecera ni nota «datos de ejemplo»), el primer viewport muestra «En curso» con punto pulsante y «hace 2 min», y la única etiqueta de demo (`Actualizado hace 2 min · datos de ejemplo`) está en y≈1422, fuera de pantalla; el `data-foot` de Análisis está en y≈1838. Un visitante móvil que abre la vista previa ve datos sintéticos presentados como actividad viva sin ninguna marca visible. En escritorio sí existe la nota del manifiesto («datos de ejemplo sintéticos»), pero el dispositivo por sí solo tampoco la muestra en pantalla.
- **Por qué importa:** `PRODUCT.md` promete «Demo data is synthetic and clearly labelled as example data» y la revisión de acabado exige datos de demostración etiquetados. En móvil se rompe esa promesa en la pantalla de mayor confianza (el primer viewport).
- **Fix exacto:** En `renderAhora`, `renderSesiones` y `renderAnalisis`, cuando `state.mode === 'demo'`, añadir una cápsula `Datos de ejemplo` (no interactiva o que abra Ajustes → Conexión) dentro de `.large-header` junto al título, visible sin scroll; en `renderAhora` cambiar el rótulo `En curso` por `En curso · ejemplo` (o quitar el `pulse-dot` y usar estado estático) y evitar `Actualizado ahora` sin el sufijo demo. Verificar que la cápsula quede en el primer viewport a 390×844 y 1440×1000.

### P2 — Pulido material

#### P2-1. La leyenda de El Cauce no incluye la quinta capa que sí dibuja el gráfico

- **Dónde:** `web/js/app.js:801-806` (array `legend` con 4 elementos) frente a `web/js/charts.js:406-414` (`CAUCE_LAYERS` con 5 capas, incluida `cacheWriteTokens`, «Caché esc.», color `--sky`). El callout de `web/js/charts.js:681-702` sí muestra las 5.
- **Qué:** El gráfico apila Caché, Caché esc., Entrada, Razonamiento y Salida, pero la leyenda solo declara Caché, Entrada, Salida y Razonamiento, y además en orden distinto al apilado. En los datos de hoy `cacheWriteTokens` = 233.431 (≈1 % del total), por lo que la capa sky existe y aparece en el callout y en la composición de sesión, pero no se explica en Ahora.
- **Por qué importa:** Honestidad de gráfico: una capa visible sin clave de leyenda obliga a adivinar; y el orden de la leyenda no coincide con el orden de apilado.
- **Fix exacto:** Añadir `['Caché esc.', 'var(--sky)']` a `legend` en el mismo orden que `CAUCE_LAYERS` (Caché, Caché esc., Entrada, Razonamiento, Salida) y permitir el salto de línea a 390 px (el contenedor ya usa `flex-wrap`); o, si se prefiere mantener 4 claves, plegar `cacheWriteTokens` dentro de «Caché» también en `CAUCE_LAYERS` y en el callout. Comprobar que la leyenda actualizada sigue cabiendo sin empujar el canvas.

#### P2-2. Estados de error: texto crudo en inglés y subtítulo atascado en «cargando…»

- **Dónde:** `web/js/app.js:1567-1569` (`rangeSubtitle`: `if (!ds.snapshot) return \`${label} · cargando…\`;` sin comprobar `ds.error`); `web/js/data.js:150-151` (`fetch(file)` de demo sin envolver el error); `web/js/app.js:673-680`, `1066-1073`, `2428-2441` (pasan `err.message` tal cual a la UI).
- **Qué:** Con la petición de `demo-7d.json` abortada, Análisis muestra el panel «No se pudo cargar el análisis» con el texto literal `Failed to fetch`, mientras el subtítulo de cabecera sigue diciendo `7 días · cargando…`. Lo mismo ocurre en el detalle de sesión al fallar `demo-session-details.json` (`No se pudo cargar la sesión` + `Failed to fetch`).
- **Por qué importa:** Un error que muestra un mensaje nativo en inglés no cumple la voz calmada en es-ES ni la recuperación de errores; y «cargando…» junto a un error contradice el estado y sugiere que algo sigue en curso.
- **Fix exacto:** En `rangeSubtitle`, devolver `${label} · sin datos` cuando `ds.error` y no `ds.snapshot` (o `${label} · error`). En `loadSnapshot` (rama demo) y `loadSessionDetail` (rama demo), envolver `fetch`/parseo en try/catch y lanzar `new Error('No se pudieron cargar los datos de ejemplo. Comprueba tu conexión y vuelve a intentarlo.')`; en los `catch` de Ahora/Sesiones/Análisis/Detalle, mapear errores desconocidos a un texto es-ES de respaldo antes de mostrarlos.

#### P2-3. Reduce Motion del sistema e interruptor de movimiento en página se contradicen

- **Dónde:** `web/js/app.js:311-315` (`effectiveMotion()` devuelve `true` si `state.motionPref === 'on'`, ignorando `motionQuery.matches`), `web/js/app.js:317-342` (`applyMotionUI`/`toggleMotion`), `web/styles/device.css:3935-3972` y `web/styles/stage.css:971-985` (`@media (prefers-reduced-motion: reduce)` con `animation: none !important`).
- **Qué:** Con `prefers-reduced-motion: reduce` activo, el estado inicial es correcto (`data-motion="off"`, toggle «No», todo congelado). Pero al pulsar el interruptor, la UI pasa a «Movimiento Sí», `aria-pressed="true"` y `data-motion="on"`, se persiste `cauce.motion=on`, el motor JS activa las animaciones de canvas (revelado/undulación) y, sin embargo, el CSS sigue desactivando el oleaje, el aura y las animaciones ambientales por el `@media`. Además, una preferencia `on` guardada previamente hace que `effectiveMotion()` ignore Reduce Motion del sistema al recargar (el canvas vuelve a animarse).
- **Por qué importa:** Es un fallo de accesibilidad y de confianza: el control dice «Sí» mientras parte del movimiento sigue apagado o, en el caso de preferencia persistida, el sistema pide reducir movimiento y el canvas no lo respeta.
- **Fix exacto:** Definir una sola precedencia. Recomendado: en `effectiveMotion()`, si `motionQuery.matches` es true devolver `false` siempre; en `applyMotionUI`, deshabilitar el botón `#motionToggle` y el switch `#ajustesContent [data-action="toggle-motion"]` con `aria-describedby` hacia una nota «Reduce Motion está activo en el sistema», y no persistir `on` por encima del sistema. Si se quiere permitir sobrescribirlo explícitamente, entonces el override debe ganar también en CSS (`html[data-motion="on"]` después del `@media` o reglas equivalentes) y ambos entornos deben coincidir. Añadir prueba automatizada de ambos casos.

#### P2-4. Falta el encabezado compacto del escenario en móvil que exige `DESIGN.md`

- **Dónde:** `web/styles/stage.css:807-835` y `889-910`: a ≤520 px se oculta `.manifest` completo (marca, titular, proof points, dock y toggles de tema/movimiento); la única navegación queda en la barra de pestañas de la app y la única forma de ver Inicio es Ajustes → «Volver a la introducción» (con confirmación).
- **Qué:** `DESIGN.md:113` especifica: «On narrow viewports the device becomes the page and the stage collapses to a compact header». No hay ninguna cabecera compacta: desaparecen wordmark, acceso directo a Inicio y controles de tema/movimiento del escenario.
- **Por qué importa:** Es contenido requerido del blueprint ausente en el breakpoint principal de teléfono; además, un visitante móvil no puede volver a ver la superficie de persuasión (Onboarding) sin pasar por un flujo destructivo en Ajustes.
- **Fix exacto:** Añadir en `@media (max-width: 520px)` una cabecera compacta sobre el dispositivo (p. ej. 48 px: icono + «Cauce», botón «Inicio» y un botón de tema compacto; el movimiento ya vive en Ajustes) o un chip flotante discreto de inicio; si se decide que en móvil la app es la página entera, actualizar `DESIGN.md` para eliminar la promesa de «compact header» y justificar el acceso a Inicio.

#### P2-5. Validación de URL en la hoja de conexión acepta entradas malformadas y muestra un error genérico

- **Dónde:** `web/js/data.js:21-39` (`normalizeBaseUrl`; `new URL('http://not a url')` se acepta en Chromium como `http://not%20a%20url`), `web/js/app.js:2942-2947` y `2978-2985` (catch genérico).
- **Qué:** Al enviar `not a url` en «Dirección del bridge», no aparece el error de formato previsto (`La dirección no es válida. Usa el formato http://192.168.1.42:8787.`); en su lugar se dispara una petición inválida, el foco se va al bloque de error y se muestra el mensaje genérico «No se pudo conectar con el bridge…», además de un error de consola `net::ERR_INVALID_URL`. El campo vacío sí muestra el mensaje específico y devuelve el foco correctamente.
- **Por qué importa:** El usuario no distingue un error de sintaxis de un servidor caído y el foco no vuelve al campo a corregir.
- **Fix exacto:** En `normalizeBaseUrl`, rechazar espacios o caracteres no válidos en host (`if (/\s/.test(value)) return { error: 'La dirección no es válida…' }`), validar `url.hostname` con etiquetas DNS/IP razonables (sin `%` ni espacios) y, si `new URL` lanza o hay espacio, devolver el error de formato con `{ focusField: true }`. Mantener el mensaje genérico solo para fallos reales de red tras una URL válida.

### P3 — Notas y mejoras baratas

#### P3-1. Los filtros de Sesiones no son sticky

- **Dónde:** `web/styles/device.css:1902` (`.chip-row`), `web/js/app.js:1196-1225` (cabecera, búsqueda y chips dentro del scroll); el único `position: sticky` del archivo es `.detail-header` (`device.css:2006-2007`).
- **Qué:** Al desplazar la lista, búsqueda y chips salen de la pantalla; `DESIGN.md:84` pide «Sticky range/filter chips».
- **Fix:** Envolver búsqueda + filas de chips en un bloque con `position: sticky; top: 54px; z-index: 20` y fondo `var(--status-fade)` + `backdrop-filter`, con margen negativo/positivo para cubrir el ancho del contenido.

#### P3-2. Semántica de teclado y lector de pantalla en radiogroups y canvas interactivos

- **Dónde:** `web/js/app.js:1576-1581` (`role="radio"` en chips de rango), `web/js/app.js:2586-2591` y segmentado de tema; `web/js/app.js:2142` (`tideCanvas`), `web/js/charts.js:1120-1138`; `tide-center` con `aria-live="off"` (`web/js/app.js:2143`).
- **Qué:** Con el foco en «7 días», `ArrowRight` no cambia el rango (comprobado: sigue `7d:true`), y todos los radios son paradas de tabulación; el patrón ARIA de `radiogroup` espera flechas y roving `tabindex`. Los canvas interactivos usan `role="img"` con manejo de flechas; el cambio de hora del reloj de marea no se anuncia en una región viva.
- **Fix:** Implementar `ArrowLeft/Right/Home/End` y `tabindex` móvil en los radiogroups (o usar `aria-pressed` en botones normales si se prefiere). Para los canvas, añadir un `aria-live="polite"` en el callout/centro del reloj al cambiar por teclado y considerar `role="slider"`/`aria-valuetext` o un control alternativo (stepper «hora anterior/siguiente»); anunciar también el número de resultados al buscar/filtrar en Sesiones.

#### P3-3. Microcopy y formato

- **Dónde:** `web/js/app.js:1901-1903` («cacheRead / entrada efectiva»), `web/js/app.js:1095`/`charts.js` (lectura «0 % · 0 tok»), `web/js/app.js:1964-1980` («Días activos: 7 días · racha actual de 7 días»), `web/js/app.js:889-890` (fecha repetida «Hoy · miércoles, 23 dic» bajo el subtítulo «miércoles, 23 dic»), `web/js/app.js:745-760` y `charts.js:406-414` («Caché esc.», «Razón.»).
- **Fix:** «caché leída / entrada efectiva», «0 tokens» en el reloj, «7 días de racha» como caption distinto del valor, eliminar la fecha duplicada del caption de El Cauce y unificar «Caché escritura»/«Razonamiento» con abreviaturas solo cuando el ancho las exija.

#### P3-4. La tercera tarjeta de Signos vitales se corta sin señal de desplazamiento

- **Dónde:** `web/styles/device.css:1291-1300` (`.vitals-scroll` con `overflow-x: auto`, sin máscara ni degradado); render en `web/js/app.js:934-957`.
- **Qué:** A 390 px, «49,5 tok…» y «velocidad me…» quedan cortados a hueso en el borde derecho de la pantalla; funcionalmente es un carrusel, pero visualmente puede leerse como un fallo de recorte.
- **Fix:** Añadir `mask-image: linear-gradient(90deg, #000 calc(100% - 28px), transparent)` (o un pseudo-elemento degradado) al contenedor desplazable, o reducir el ancho de tarjeta para que la tercera asome parcialmente con su borde visible.

#### P3-5. Referencias de magnitud en gráficos y share de Proyectos

- **Dónde:** `web/js/charts.js:510-527` (El Cauce: solo etiquetas X y rejilla sin valores Y), `web/js/app.js:2069-2099` (Proyectos: barra `pr.share` sin porcentaje textual).
- **Fix:** Añadir una etiqueta tenue de máximo en la parte superior de la rejilla de El Cauce (`fmtTokens(data.maxTotal)`) o anotar el pico; mostrar `fmtPct(pr.share)` a la derecha de cada proyecto como ya hacen cartera y herramientas.

#### P3-6. Coste de render: `width` animado con `will-change` permanente y filtros SVG grandes

- **Dónde:** `web/styles/device.css:3050-3061` (`.tide-water` anima `width` y declara `will-change: width`), `web/index.html:21-26` (`feGaussianBlur stdDeviation 118/78` sobre grupos que derivan), `web/styles/stage.css:38-46,119` (`waterDrift`/`contourDrift`).
- **Qué:** El rAF de canvas está bien acotado (solo gráfico activo, pausa con `document.hidden`, pulso/marea terminan su animación), pero la tubería del presupuesto transiciona una propiedad de layout y los desenfoques SVG a pantalla completa pueden costar GPU en móviles modestos.
- **Fix:** Sustituir el llenado de `.tide-water` por `transform: scaleX()` con `transform-origin: left` (o `clip-path`), quitar `will-change: width`, y considerar reducir el radio de blur o usar gradientes CSS para el fondo del escenario. Medir en dispositivo real antes de optimizar más.

#### P3-7. Nota mínima de documentación

- **Dónde:** `README.md:29-30` («390 × 844 pt lógicos, renderizada a 3×») frente a los PNG reales de `docs/screenshots/` (1173×2532, es decir 391×844 a 3×).
- **Fix:** Ajustar el texto a «≈390×844» o recortar 3 px de ancho en la captura del dispositivo. El resto de afirmaciones del README (capturas de la réplica web, no Simulador; verificación estática sin Xcode) es honesto y está respaldado por `docs/reviews/ios-review.md` y la tabla de Verificación.

## Resultados del detector Impeccable

Ejecutado con `CI=1` sobre el servidor local `python3 -m http.server 8765 --directory web` (detenido al terminar):

| Comando | Resultado |
|---|---|
| `CI=1 npx --yes impeccable detect http://127.0.0.1:8765 --viewport 1440x1000 --json` | exit 0 · `[]` · **0 hallazgos** |
| `CI=1 npx --yes impeccable detect http://127.0.0.1:8765 --viewport 390x844 --json` | exit 0 · `[]` · **0 hallazgos** |
| `npx --yes impeccable detect web/index.html web/styles web/js` | exit 0 · **0 hallazgos** |

**Salvedad honesta sobre el pase de código fuente:** el propio detector avisa: «8 files scanned with regex matching only (.css, .js). Rules that need a parsed page (tiny-text, low-contrast and other element rules) did not run on them; findings are an undercount, not a clean bill of health.» Por tanto, el 0 de fuente demuestra ausencia de patrones regex prohibidos, no una auditoría DOM de todos los estados; los pases de navegador cubren la pantalla inicial Ahora en oscuro a ambos viewports, y el resto de pantallas se revisó manualmente con Playwright.

**Evidencia adicional verificada:**

- Contraste de texto muestreado con estilos computados sobre fondo compuesto estimado: mínimo **5,57:1** en tema claro (`.delta-pill`, `.pulse-label`) y **8,72:1** en oscuro (`.cauce-label`, `.vital-cap`, `.data-foot`); ningún texto DOM por debajo de 4,5:1 en la muestra. El texto dibujado en canvas (ejes, etiquetas cardinales) no se midió automáticamente.
- Sin overflow horizontal (`scrollWidth === clientWidth === 390`) en Ahora, Sesiones, Análisis y Ajustes a 390×844.
- Objetivos `<44×44` px: 0 en escenario, Inicio, Ahora, Sesiones, Sesión, Análisis y Ajustes.
- Botones sin nombre accesible: 0; imágenes sin `alt`: 0; inputs sin etiqueta: 0.
- Consola: sin errores en flujos normales; solo errores de red provocados por las pruebas de fallo (`net::ERR_INVALID_URL` con «not a url» — hallazgo P2-5 — y el 503 simulado).

## Limitaciones de la evidencia

- **Solo prueba web; no hay Simulador nativo.** Este entorno es Linux sin Xcode/SDK de iOS. La fidelidad iOS 26 / Liquid Glass se evalúa sobre la réplica web y sobre `docs/reviews/ios-review.md` y el código Swift leído por referencia; no se ha compilado ni ejecutado la app nativa, por lo que no se afirma nada sobre su render real, Dynamic Type ni haptics de dispositivo.
- **Navegador único.** Todas las capturas y mediciones son Chromium headless (Playwright) en 1440×1000 y 390×844; no se probó Safari/WebKit, Firefox ni un iPhone real, ni zoom de navegador al 200 %.
- **Estados en vivo/offline no ejercitados de extremo a extremo.** No se arrancó el bridge Node para probar el modo live, la franja offline con caché ni el auto-refresco de 5/15/30 s; se revisó su lógica en `web/js/app.js` y `web/js/data.js`, y se probaron estados de error/skeleton/estado vacío mediante rutas interceptadas en Playwright y el estado demo con los fixtures. El README/bridge afirman tener pruebas propias para el bridge.
- **Detector en navegador solo sobre el estado inicial** de la URL con `headless` (Ahora, tema oscuro); el resto de superficies y temas se evaluó con capturas propias guardadas en `/tmp/opencode/review-design/` (no en el repositorio, para no sobrescribir `docs/screenshots/`).
- **Capturas comprometidas inspeccionadas:** se abrieron las 10 imágenes de `docs/screenshots/` (01–08, stage-desktop, stage-mobile); las conclusiones se basan principalmente en las capturas propias en vivo.
- **Enlace externo no verificable:** la URL de GitHub Pages del README y el repositorio de GitHub no se visitaron desde este entorno sin red externa garantizada.
- **Cambio concurrente:** el `README.md` se actualizó durante la revisión; la evaluación de documentación corresponde al contenido presente en el HEAD `593846f` revisado.

## Qué dejar intacto

No diluir el streamgraph como primer plano, la paleta semántica coral/aqua/teal/ámbar, el vidrio instrumental sobre la marea (sin convertirlo en tarjetas planas), la voz es-ES calmada, el sistema de iconos SVG propio ni el rigor del rastreador de foco/teclado. Los P2/P3 son ajustes quirúrgicos sobre una base que ya se siente como producto.

---

## Addendum — verificación de correcciones (hub + Spoke 3)

- **Fecha:** 2026-12-24
- **Tipo:** reverificación dirigida (≈6 min), no repetición de la auditoría completa. Solo se añade esta sección; no se editó código ni secciones anteriores del informe.
- **Alcance:** cambios declarados por el hub y el Spoke 3 en `web/`, `docs/screenshots/` y `DESIGN.md`.

### Resultado

**Veredicto actualizado: `ship`** (en el alcance revisado: vista previa web de diseño y documentación; la app iOS sigue sin compilarse ni ejecutarse en este entorno Linux).

Todos los hallazgos **P1** y **P2 materiales** quedan resueltos y verificados en vivo con Playwright a 390×844 y 1440×1000. Los P3 restantes son cosméticos o no bloqueantes (varios declarados aplicados por Spoke 3 y no reverificados en esta pasada dirigida).

### Qué quedó resuelto (con evidencia)

| Hallazgo | Estado | Evidencia dirigida |
|---|---|---|
| **P1-1** Demo etiquetada en primer viewport móvil | **Resuelto** | A 390×844 la cápsula `.demo-pill` «Datos de ejemplo» aparece en `.large-header` de Ahora, Sesiones y Análisis en y=67–91 (visible sin scroll). Cabeceras medidas: «Ahora \| Datos de ejemplo \| miércoles, 23 dic», «Sesiones \| Datos de ejemplo \| 76 sesiones · 90 días», «Análisis \| Datos de ejemplo \| 7 días \| 17–23 dic». En Ahora se lee «En curso · ejemplo · hace 2 min» y el metadato de la sesión ya no repite «en curso» ni «hace 2 min». Capturas nuevas `docs/screenshots/01-ahora.png`, `02-sesiones.png`, `04-analisis.png`, `stage-mobile.png`. `DESIGN.md:113` actualizado para documentar el formato móvil (la app es la página en ≤520 px, sin cabecera de escenario). |
| **P2-1** Leyenda de 5 capas y canvas en primer viewport | **Resuelto** | Leyenda medida: `["Caché","Caché esc.","Entrada","Razonamiento","Salida"]`, en el orden de apilado. El canvas mide 160 px de alto y queda entre y=267 y y=427 a 390×844 (primer viewport). Captura nueva `01-ahora.png` muestra además las referencias Y 4,7 M / 2,4 M / 0. |
| **P2-2** Errores en es-ES y subtítulo correcto | **Resuelto** | Abortando `**/data/demo-7d.json`: subtítulo `7 días · sin datos` (sin «cargando…»), panel «No se pudo cargar el análisis \| No se pudieron cargar los datos de ejemplo. Comprueba tu conexión y vuelve a intentarlo. \| Reintentar». Sin errores de página (`pageerror` = 0). |
| **P2-3** Reduce Motion vs interruptor | **Resuelto** | Con `reducedMotion: 'reduce'` y `localStorage['cauce.motion']='on'` precargado: `data-motion="off"`, `cauce.motion` pasa a `null`, toggle del escenario `aria-pressed="false"` y `disabled=true`, estado «No», switch de Ajustes `aria-checked="false"` y `disabled=true`, nota «Reduce Motion está activo en el sistema» visible en ambos, `ocean-drift` con `animation-name: none`. Un clic forzado sobre el switch no cambia el estado ni persiste `on`. |
| **P2-4** Cabecera compacta móvil / acceso a Inicio | **Resuelto** (por decisión de diseño documentada) | `DESIGN.md:113` ahora especifica que en ≤520 px la app es la página y el manifiesto se oculta para proteger el primer viewport. «Ver la introducción» en Ajustes (primer botón no destructivo del bloque Acerca de) lleva a `inicio` con `dialogLayer.hidden === true` y foco en `connectBtn`; el antiguo «Volver a la introducción» con diálogo sigue existiendo como segunda opción. Captura propia `add-04-mobile-inicio.png`. |
| **P2-5** Validación de URL | **Resuelto** | En la hoja, «not a url» muestra «La dirección no es válida. Usa el formato http://192.168.1.42:8787.», el foco está en `#connUrl` y no se emite ninguna petición a `/api/*` (lista de requests vacía); sin error de consola `ERR_INVALID_URL`. Captura propia `add-06-invalid-url.png`. |
| **P3-1** Filtros sticky en Sesiones | **Verificado** | Con la lista desplazada 500 px, búsqueda y chips permanecen en la parte superior (search top ≈60, chips ≈120) bajo banda de fondo. Captura nueva `02-sesiones.png`. |
| **P3-7** Dimensiones de capturas | **Resuelto** | `docs/screenshots/*.png` son ahora 1170×2532 (390×844 exactos a 3×) y `stage-desktop.png` 2880×2000; el README («390 × 844 pt lógicos, renderizada a 3×») queda exacto. |

### Detector (reverificación rápida)

Ejecutado de nuevo con `CI=1` sobre `http://127.0.0.1:8766` (servidor detenido al terminar):

- 1440×1000: exit 0 · `[]` · **0 hallazgos**
- 390×844: exit 0 · `[]` · **0 hallazgos**

El pase de fuente no se repitió en esta pasada dirigida; se mantiene el resultado anterior (0 hallazgos, solo regex en CSS/JS) y la evidencia declarada por el hub/Spoke 3. La captura de las 10 imágenes nuevas se inspeccionó visualmente (01, 02, 04, 05 y `stage-mobile` abiertas; dimensiones del resto comprobadas).

### Qué queda abierto (P3, no bloqueante)

- **P3-2** (radiogroups con flechas/Home/End, regiones vivas y `aria-roledescription` en canvas): **declarado aplicado por Spoke 3, no reverificado** en esta pasada dirigida.
- **P3-3** (microcopy: «caché leída», «0 tokens», racha, abreviatura «Razón.»): **declarado aplicado, no reverificado**; sin impacto funcional.
- **P3-4** (máscara de scroll en Signos vitales): **declarada aplicada**; en la captura nueva la tercera tarjeta sigue asomando cortada, aunque el degradado no se aprecia con claridad a simple vista. Cosmético.
- **P3-5** (referencias Y en El Cauce y % en Proyectos): referencias Y **verificadas** en `01-ahora.png` (4,7 M / 2,4 M / 0); porcentaje de Proyectos **declarado, no reverificado**.
- **P3-6** (tubería con `transform: scaleX` y sin `will-change` permanente): **declarado aplicado, no reverificado**; sin medición de rendimiento en dispositivo real.
- Se mantienen las limitaciones de la revisión original: solo prueba web en Chromium headless; la app iOS no se ha compilado ni ejecutado en Xcode/Simulador, y los estados live/offline del bridge no se ejercitaron de extremo a extremo.

**Conclusión:** los P1/P2 materiales que motivaron `fix` están cerrados con evidencia; el veredicto pasa a **`ship`** en el alcance revisado (prueba de diseño web + documentación honesta). Los P3 abiertos son opcionales y pueden abordarse en un pulido posterior.
