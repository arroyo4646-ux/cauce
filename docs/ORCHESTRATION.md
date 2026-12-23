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

<!-- RESULTS -->

## Decisiones del hub

- **Nombre y mundo:** *Cauce* y *Observatorio de marea*. Se descartaron explícitamente el dashboard oscuro con tarjetas KPI repetidas, los degradados morados y el glassmorphism decorativo sin función. El vidrio aparece donde hay instrumentos flotando sobre el agua; los datos dentro de un panel usan tinta y hairlines.
- **Colores de datos:** caché = verde profundo, entrada = aqua, salida = coral, razonamiento = ámbar. Los deltas usan el mismo vocabulario semántico (subir coste o latencia es coral; bajar es aqua).
- **Escala del demo:** el objetivo mensual por defecto es 600 M tokens para que la *Marea del mes* tenga una historia realista (≈ 80 % del mes y una proyección ligeramente por encima del ritmo) con los totales demo de 30 días.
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
