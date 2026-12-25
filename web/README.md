# Cauce — vista previa web (design proof)

Réplica interactiva de la app iOS 26 en HTML, CSS y ES modules, sin build ni dependencias externas. Todos los datos salen de `web/data/*.json` (sintéticos) o de un bridge local de Cauce. La app tiene **5 pestañas** (Ahora, Sesiones, Análisis, Sistema y Ajustes); el dock del escenario añade **Inicio** para volver a la portada.

## Cómo abrirla

```sh
python3 -m http.server 8765 --directory web
# http://127.0.0.1:8765/
```

La vista de escritorio (≥981 px) muestra el escenario con el manifiesto a la izquierda y un iPhone 402 × 874 (pantalla 390 × 844) a la derecha. En ≤980 px pasa a una columna; en ≤520 px la app ocupa toda la ventana.

## Datos y modo en vivo

- **Demo (por defecto):** `data/demo-today.json`, `demo-all.json`, `demo-{7d,30d}.json`, `demo-session-details.json` y `data/demo-system.json` (VM de ejemplo con uptime, CPU, memoria, discos, red, servicios, procesos y bridge). Las fechas y la hora (22:40) salen de `generatedAt`; los datos no se modifican. La condición de ejemplo se marca en el primer viewport con una cápsula «Datos de ejemplo» en Ahora, Sesiones, Análisis, Sistema y el detalle, y con «En curso · ejemplo» en el panel Ahora mismo. Si falla la carga, los errores se muestran en español con opción de reintentar.
- **Bridge local:** si se sirve desde el bridge en el puerto 8787 (o con `?bridge=auto`), la vista sondea `/api/health` en el mismo origen y pasa a modo en vivo con `/api/snapshot?range=…&tz=Europe/Madrid`, `/api/sessions/:id` y `/api/system` (con `Authorization: Bearer` si hay token; timeout de 6 s y validación de forma en Sistema).
- **Conexión manual:** «Conectar mi OpenCode» o Ajustes → «Editar conexión» piden la URL del bridge (y token opcional). Las direcciones vacías, con espacios, `%`, etiquetas vacías o hosts inválidos se rechazan en cliente con el foco de vuelta en el campo; las URLs válidas se prueban antes de entrar. Si el bridge no responde, se muestra el error en línea y se puede seguir con datos de ejemplo.
- **Sistema en vivo:** al entrar en la pestaña Sistema se carga `/api/system`; el botón de refrescar lo recarga y, en vivo, se actualiza con la cadencia configurada en Ajustes. Si falla una actualización con datos ya visibles, se conservan los últimos datos y aparece la franja «No se pudo actualizar · …» con «Reintentar»; sin datos previos se muestra el panel de error con reintento. Los estados de carga usan skeletons y la respuesta se valida con `isSystemPayload` (`schemaVersion === 1`).
- Ajustes guarda tema, objetivo mensual, frecuencia de actualización, háptica y preferencia de movimiento en `localStorage`. «Ver la introducción» (en Acerca de) vuelve a Inicio sin borrar datos ni ajustes; «Volver a la introducción» mantiene el diálogo de confirmación.

## Interacción

- Barra de pestañas y dock: la app tiene 5 pestañas (Ahora, Sesiones, Análisis, Sistema y Ajustes) y el dock del escenario añade Inicio. Sesiones → detalle con volver y foco/scroll restaurados. En Sesiones, búsqueda y chips quedan fijos bajo la cabecera al desplazar la lista.
- El Cauce: arrastra o toca para leer una hora; flechas ←/→ y Escape con el gráfico enfocado. Leyenda de cinco capas en el orden del apilado (Caché, Caché esc., Entrada, Razonamiento, Salida) y referencias Y (máx., mitad, 0). El Cauce, el pulso, el reloj de marea y el mapa de calor anuncian la selección en regiones vivas.
- Reloj de marea y pulso de sesión: puntero, clic o flechas; el mapa de calor admite puntero y flechas. Los radiogroups (rangos de Análisis, tema y frecuencia) se manejan con flechas, Inicio y Fin con tabindex errante.
- Análisis: rangos Hoy / 7 días / 30 días / Todo (morfan el reloj de marea y conservan scroll y foco). La Marea del mes suma el mes natural desde el snapshot `all`, llena la tubería con `transform: scaleX` y se ajusta con el objetivo de Ajustes. Proyectos muestra el porcentaje de participación.
- Sistema: hero con uptime en días, fecha de arranque y aviso de reinicio pendiente; Host, CPU y carga (uso medio, por núcleo y carga 1/5/15 min), Memoria/Swap, Almacenamiento, Red y puertos a la escucha, Servicios systemd, Procesos (top por RSS) y estado del Bridge. Refresco con el botón de la cabecera, estados de carga/error con reintento, etiqueta «Datos de ejemplo» en demo y respeto a Reduce Motion (sin animaciones de entrada) en tema Marea/Amanecer.
- Tema Marea / Amanecer sincronizado entre escenario y app. Movimiento respeta `prefers-reduced-motion`: si el sistema pide reducir, el movimiento queda siempre apagado (aunque hubiera una preferencia guardada), el interruptor del escenario y el switch de Ajustes aparecen deshabilitados con la nota «Reduce Motion está activo en el sistema», y no se persiste «on» por encima del sistema.

## Parámetros de URL útiles

`?screen=inicio|ahora|sesiones|analisis|sistema|ajustes|sesion`, `&session=<id>`, `&theme=light|dark`, `&motion=off|on`, `&range=today|7d|30d|all`, `&demo=1` (omite el sondeo del bridge), `&bridge=auto` (fuerza el sondeo en el mismo origen).

## Estructura

- `index.html` — escenario, marco del iPhone, marcado base (incluida la pestaña y pantalla `data-screen="sistema"`), dock y hojas/diálogo.
- `styles/tokens.css` — tema Marea/Amanecer, tipografía Figtree y materiales.
- `styles/stage.css` — escenario, agua de fondo, marco del dispositivo y responsive.
- `styles/device.css` — pantallas de la app, vidrio, gráficos, tablas, estados y estilos `.system-*`.
- `js/format.js`, `js/data.js`, `js/system.js`, `js/icons.js`, `js/charts.js`, `js/app.js` — formato es-ES, datos demo/en vivo (`loadSystem` incluido), helpers puros y validación de Sistema, iconos y orbes, gráficos Canvas y aplicación (render/refresco/reintento de Sistema).
- `data/demo-system.json` — payload demo de `GET /api/system` (schemaVersion 1) para el modo sin bridge.
- `tests/system.test.js` — pruebas con `node --test` de los helpers de Sistema, el payload demo y el formato de fecha; `package.json` define `npm test`.

## Pruebas y verificación

- `cd web && npm test` (`node --test tests/*.test.js`): **12/12** en verde; `node --check` OK sobre los módulos JS.
- QA Playwright del spoke web sobre la ronda Sistema: **41/41** en demo y **11/11** en casos límite; sin overflow horizontal a 320/360/390 px; live simulado con bearer; errores/retry; Reduce Motion respetado. Captura de referencia: [docs/screenshots/system/web-sistema-demo.png](../docs/screenshots/system/web-sistema-demo.png).
- La QA del hub sobre el build web de Expo (no esta vista previa) está documentada en el README raíz y en [docs/ORCHESTRATION.md](../docs/ORCHESTRATION.md).

Las capturas de `docs/screenshots/` son de esta réplica web o de Expo renderizado con React Native Web (no del Simulador de iOS). La app nativa SwiftUI + Liquid Glass vive en `ios/`.
