# Orquestación hub-and-spoke

Cauce se construyó en una sesión desatendida usando una topología **hub-and-spoke** con agentes **DeepSeek V4.1 Flash** (`opencode-go/deepseek-v4.1-flash`, el modelo "DeepSeek V4.1 Flash 1214" de la petición). El hub no delegó "la app" como un bloque opaco: fijó primero los contratos compartidos, después repartió áreas de archivo disjuntas entre spokes y reservó para sí la integración, la verificación y la publicación.

## Principio de coordinación

1. **Contrato antes que código.** El hub escribió `PRODUCT.md`, `DESIGN.md` y `docs/API.md` (esquema JSON campo a campo, definiciones de métricas, datos demo, requisitos del bridge). Todos los spokes leen esos archivos; ningún spoke negocia su propia versión del contrato.
2. **Propiedad de archivos disjunta.** Cada spoke puede escribir solo en su carpeta. El hub es el único que toca archivos compartidos (`README.md`, `docs/` fuera de `docs/screenshots` y `docs/reviews`, configuración raíz, git).
3. **Interfaz explícita.** El spoke de fundamentos iOS define las APIs públicas (`Models`, `CauceStore`, `CauceAPI`, `CauceFormat`, tema, componentes de cristal) y deja stubs mínimos de las tres pantallas que otros spokes reemplazan. El grupo sincronizado del proyecto Xcode (`PBXFileSystemSynchronizedRootGroup`) hace que los archivos nuevos entren sin editar el `.pbxproj`.
4. **Evidencia por spoke.** Cada spoke termina con pruebas o comprobaciones ejecutadas, no con afirmaciones. El hub vuelve a ejecutar las pruebas clave y revisa el resultado visual.
5. **Revisión separada.** La revisión de diseño y la revisión de compilación iOS las hacen spokes frescos que no escribieron el código revisado.

## Grafo de spokes

| Spoke | Responsabilidad | Propiedad de archivos | Entregable |
|---|---|---|---|
| **Hub** (sesión principal) | Producto, contrato, dirección visual, marca, integración, QA, publicación | `PRODUCT.md`, `DESIGN.md`, `docs/API.md`, `assets/`, `README.md`, `tools/`, git | Repo GitHub, icono, OG, validador de fixtures, revisión final |
| **S1 · Bridge y datos** | Servidor Node sin dependencias, agregación de métricas, generador demo determinista, pruebas | `bridge/`, `fixtures/`, `web/data/`, `ios/Cauce/Resources/Demo/` | API v1, 4 snapshots demo, detalles de sesión, tests |
| **S2 · Fundamentos iOS** | Proyecto Xcode 26, modelos, API, store, tema, `OceanBackdrop`, `FlowRibbon`, componentes de cristal, onboarding, ajustes | `ios/Cauce.xcodeproj/`, `ios/Config/`, `ios/Cauce/App/`, `Core/`, `DesignSystem/`, `Features/Onboarding/`, `Features/Settings/`, stubs de pantallas | App shell navegable, Liquid Glass base, datos demo y en vivo |
| **S3 · Vista previa web** | Escenario de exhibición, réplica interactiva de las seis superficies, gráficos Canvas, accesibilidad, capturas | `web/` (excepto datos y fuentes), `docs/screenshots/` | `index.html`, estilos, gráficos y app JS, capturas |
| **S4 · Pantalla Ahora** | El Cauce, signos vitales, sesión en curso, corrientes y últimas sesiones | `ios/Cauce/Features/Home/` | `HomeView` y subvistas |
| **S5 · Sesiones** | Lista agrupada, búsqueda, filtros, detalle con pulso por paso, herramientas y cronología | `ios/Cauce/Features/Sessions/` | `SessionsView`, `SessionDetailView` y subvistas |
| **S6 · Análisis** | Reloj de marea, lecturas, mapa de calor, ledger de eficiencia y actividad, marea del mes, carteras | `ios/Cauce/Features/Insights/` | `InsightsView` y subvistas |
| **S7 · Revisión de diseño** | Crítica con rúbrica Impeccable sobre capturas y detector; prioridades P0–P3 | `docs/reviews/` | Informe de crítica y correcciones aplicadas |
| **S8 · Revisión iOS** | Revisión estática de Swift: sintaxis, APIs iOS 26, concurrencia, estados, accesibilidad | `docs/reviews/` | Informe de riesgos de compilación y correcciones |

## Resultados por spoke

| Spoke | Resultado | Evidencia principal |
|---|---|---|
| **S1 · Bridge y datos** | API v1 completa, 4 snapshots demo y 76 detalles de sesión; generación determinista (dos ejecuciones con hashes idénticos). | `cd bridge && npm test`: **24/24** (10 unitarias, 8 de servidor, 6 de demo/fixtures). `node tools/validate-fixtures.mjs fixtures`: válido. Verificado contra la BD real V2.6.4: `/api/health` 2–23 ms, snapshots 0,13–0,40 s, detalle 0,14 s. El hub corrigió `estimatedCacheSavings` para que solo se calcule con la tabla de precios sintética del modo demo y sea `null` en datos reales. |
| **S2 · Fundamentos iOS** | Proyecto Xcode 26 con grupo sincronizado, 23 archivos Swift base, `CauceStore` con polling/caché/Keychain, sistema de diseño Liquid Glass, onboarding, ajustes y stubs. | `node /tmp/opencode/check-swift.mjs ios/Cauce`: 0 errores de sintaxis; `python3 tools/validate-pbxproj.py`: OK; verificación campo a campo de 4 snapshots + 76 detalles contra `Models.swift`: 0 discrepancias. Sin Xcode: no se ejecutó `xcodebuild`. |
| **S3 · Vista previa web** | Escenario de exhibición y réplica interactiva completa (Inicio, Ahora, Sesiones, Sesión, Análisis, Ajustes), con datos demo y detección de bridge local; 10 capturas finales. | QA independiente del hub con Playwright: **33/33** comprobaciones (escenario 1440×1000 sin scroll, móvil 390×844 sin overflow, todas las pantallas, scrub de El Cauce, búsqueda/filtros/estado vacío, detalle y vuelta, rangos, stepper de objetivo, tema claro, movimiento, hoja de conexión con error inline/Escape/demo, reduced motion). Detector Impeccable: **0 hallazgos** en 1440×1000, **0** en 390×844 y **0** en código fuente. |
| **S4 · Pantalla Ahora** | `HomeView` + 8 archivos privados: El Cauce (Canvas con reveal, undulación, cuenta de cristal, scrub, háptica y accesibilidad), signos vitales, Ahora mismo, Corrientes, Últimas sesiones, esqueleto y estados. | `node /tmp/opencode/check-swift.mjs ios/Cauce/Features/Home`: 0 errores (9 archivos). Revisión estática independiente: sin P0. |
| **S5 · Sesiones** | `SessionsView` + `SessionDetailView` + 7 archivos privados: búsqueda plegada a acentos, filtros por alcance y modelo, grupos por día, transición zoom, composición, pulso por paso, herramientas y cronología completa. | `node /tmp/opencode/check-swift.mjs ios/Cauce/Features/Sessions`: 0 errores (9 archivos). Datos demo simulados en Python para grupos, filtros y geometría de 1–200 pasos. |
| **S6 · Análisis** | `InsightsView` + 7 archivos privados: reloj de marea interactivo, lecturas, mapa de calor 7×24, ledgers de eficiencia y actividad, Marea del mes (412,0 M de 600 M, 69 %, proyección 555,3 M, −7,5 % de ritmo), cartera de modelos, herramientas y proyectos. | `node /tmp/opencode/check-swift.mjs ios/Cauce/Features/Insights`: 0 errores (8 archivos). Cálculo del presupuesto verificado contra `demo-all.json` en `Europe/Madrid`. |
| **S7 · Revisión de diseño** | Crítica independiente con rúbrica Impeccable: **33/40**, mundo propio 9/10, El Cauce 9/10, 0 P0, 1 P1 y 5 P2; veredicto inicial `fix`. El Spoke 3 aplicó P1-1 (marca «Datos de ejemplo» en el primer viewport y «En curso · ejemplo»), P2-1 (leyenda de 5 capas), P2-2 (errores en español y subtítulo «sin datos»), P2-3 (precedencia única de Reduce Motion), P2-4 (Inicio accesible sin reset en móvil + DESIGN.md actualizado), P2-5 (validación de URL) y 6 P3; capturas recapturadas. Addendum del revisor: P1/P2 cerrados con evidencia, veredicto **`ship`**; quedan P3 opcionales. | `docs/reviews/design-critique.md` (informe + addendum), capturas finales en `docs/screenshots/` |
| **S8 · Revisión iOS** | Revisión estática de 45 archivos: 0 P0, 2 P1, 12 P2 y 11 P3. El hub corrigió ambos P1, 3 P2 completos, 4 P2 parciales, 2 P3 completos y 1 P3 parcial; el addendum verifica la corrección y deja el veredicto en **`publicable con reservas`** (sin Xcode: no se afirma compilación). | `docs/reviews/ios-review.md` (informe + addendum) |

### Correcciones aplicadas por el hub tras la revisión iOS

- **P1-1 resuelto:** `connectionGeneration` en `CauceStore` invalida respuestas en vuelo al cambiar de fuente; `load`, `refreshAll` y `pollOnce` comprueban generación, fase y modo antes de escribir snapshots, caché o estado de conexión.
- **P1-2 resuelto:** `connect` valida, persiste y retorna de inmediato; las cargas secundarias y la confirmación de salud siguen en `Task` de fondo bajo la generación actual.
- **P2 corregidos:** contraste AA de la paleta clara *Amanecer* (tokens más profundos, documentados en `DESIGN.md`), zoom y transición de fuente condicionados a Reduce Motion en Sesiones, fila «Tokens desde caché» cuando no hay ahorro estimado, cronología completa con `LazyVStack` (sin corte en 48 pasos), `GlassEffectContainer` en los chips de rango y chips no seleccionados interactivos, estado «Última sesión conocida / Sin conexión» en Ahora cuando se muestra caché offline y etiqueta «Datos de ejemplo» en modo demo, `OceanBackdrop` raíz solo en onboarding, segmento de caché escrita en Corrientes y precarga del token guardado en la hoja de conexión.
- **Pendientes asumidos (P2/P3, no bloqueantes):** resto de transiciones numéricas con Reduce Motion, fallback de presupuesto a 30 días, chips de filtro sticky, `List` nativo en Ajustes (se mantiene el grupo inset con controles nativos sobre cristal), Dynamic Type en etiquetas de Canvas, aviso de error cuando ya hay snapshot, varias mallas de fondo por pestaña ya visitada y algunos detalles P3. Están enumerados en el addendum de `docs/reviews/ios-review.md`.

## Decisiones del hub

- **Nombre y mundo:** *Cauce* y *Observatorio de marea*. Se descartaron explícitamente el dashboard oscuro con tarjetas KPI repetidas, los degradados morados y el glassmorphism decorativo sin función. El vidrio aparece donde hay instrumentos flotando sobre el agua; los datos dentro de un panel usan tinta y hairlines.
- **Colores de datos:** caché = verde profundo, entrada = aqua, salida = coral, razonamiento = ámbar. Los deltas usan el mismo vocabulario semántico (subir coste o latencia es coral; bajar es aqua).
- **Escala del demo:** el objetivo mensual por defecto es 600 M tokens. Con los datos demo de diciembre (412,0 M, 68,7 % del mes), la *Marea del mes* proyecta 555,3 M, un 7,5 % por debajo del ritmo; una historia realista y legible.
- **Privacidad por diseño:** el contrato prohíbe devolver prompts, texto, razonamiento o credenciales; el generador demo es sintético y el validador `tools/validate-fixtures.mjs` comprueba que no aparezcan claves prohibidas.
- **Sin dependencias:** bridge con `node:sqlite` y `node:http`; web con HTML/CSS/ES modules; iOS solo SwiftUI/Foundation/Security. Esto reduce la superficie de fallo y hace el repo reproducible.

## Impeccable

- `.opencode/skills/impeccable` se instaló con `npx impeccable install --providers=opencode --scope=project --no-hooks`.
- `PRODUCT.md` y `DESIGN.md` siguen el flujo *init* + *new-work*: verdad de producto, contrato de dirección, tokens, gramática de movimiento y planos por pantalla. Al ser una ejecución desatendida, el hub asumió la dirección visual en lugar de abrir una página de decisión.
- `web/` se construyó con las reglas de `craft-floor.md`, `operate.md` e `ios.md`; el detector se ejecutó sobre la página renderizada en 1440×1000 y 390×844 y sobre el código fuente. Los hallazgos y su resolución están en `docs/reviews/`.
- La app iOS sigue `reference/ios.md`: navegación nativa, safe areas, Dynamic Type, SF Symbols, Reduce Motion, materiales del sistema (Liquid Glass) en lugar de vidrio dibujado a mano.

## Límites de la ejecución

- El entorno de construcción es Linux sin Xcode ni Simulador. La app iOS se validó con análisis sintáctico (tree-sitter-swift), validación del `.pbxproj` y revisión estática, no con una compilación real. Las capturas de `docs/screenshots/` son de la réplica web, no del Simulador.
- El bridge se probó contra la base de datos real de OpenCode V2.6.4 presente en la máquina y contra una base sintética en tests.
- Los datos demo son sintéticos; cualquier parecido con el consumo real del usuario es solo de escala.
