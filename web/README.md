# Cauce — vista previa web (design proof)

Réplica interactiva de la app iOS 26 en HTML, CSS y ES modules, sin build ni dependencias externas. Todos los datos salen de `web/data/*.json` (sintéticos) o de un bridge local de Cauce.

## Cómo abrirla

```sh
python3 -m http.server 8765 --directory web
# http://127.0.0.1:8765/
```

La vista de escritorio (≥981 px) muestra el escenario con el manifiesto a la izquierda y un iPhone 402 × 874 (pantalla 390 × 844) a la derecha. En ≤980 px pasa a una columna; en ≤520 px la app ocupa toda la ventana.

## Datos y modo en vivo

- **Demo (por defecto):** `data/demo-today.json`, `demo-all.json`, `demo-{7d,30d}.json` y `demo-session-details.json`. Las fechas y la hora (22:40) salen de `generatedAt`; los datos no se modifican. La condición de ejemplo se marca en el primer viewport con una cápsula «Datos de ejemplo» en Ahora, Sesiones, Análisis y el detalle, y con «En curso · ejemplo» en el panel Ahora mismo. Si falla la carga, los errores se muestran en español con opción de reintentar.
- **Bridge local:** si se sirve desde el bridge en el puerto 8787 (o con `?bridge=auto`), la vista sondea `/api/health` en el mismo origen y pasa a modo en vivo con `/api/snapshot?range=…&tz=Europe/Madrid` y `/api/sessions/:id`.
- **Conexión manual:** «Conectar mi OpenCode» o Ajustes → «Editar conexión» piden la URL del bridge (y token opcional). Las direcciones vacías, con espacios, `%`, etiquetas vacías o hosts inválidos se rechazan en cliente con el foco de vuelta en el campo; las URLs válidas se prueban antes de entrar. Si el bridge no responde, se muestra el error en línea y se puede seguir con datos de ejemplo.
- Ajustes guarda tema, objetivo mensual, frecuencia de actualización, háptica y preferencia de movimiento en `localStorage`. «Ver la introducción» (en Acerca de) vuelve a Inicio sin borrar datos ni ajustes; «Volver a la introducción» mantiene el diálogo de confirmación.

## Interacción

- Barra de pestañas y dock: Inicio, Ahora, Sesiones, Análisis y Ajustes. Sesiones → detalle con volver y foco/scroll restaurados. En Sesiones, búsqueda y chips quedan fijos bajo la cabecera al desplazar la lista.
- El Cauce: arrastra o toca para leer una hora; flechas ←/→ y Escape con el gráfico enfocado. Leyenda de cinco capas en el orden del apilado (Caché, Caché esc., Entrada, Razonamiento, Salida) y referencias Y (máx., mitad, 0). El Cauce, el pulso, el reloj de marea y el mapa de calor anuncian la selección en regiones vivas.
- Reloj de marea y pulso de sesión: puntero, clic o flechas; el mapa de calor admite puntero y flechas. Los radiogroups (rangos de Análisis, tema y frecuencia) se manejan con flechas, Inicio y Fin con tabindex errante.
- Análisis: rangos Hoy / 7 días / 30 días / Todo (morfan el reloj de marea y conservan scroll y foco). La Marea del mes suma el mes natural desde el snapshot `all`, llena la tubería con `transform: scaleX` y se ajusta con el objetivo de Ajustes. Proyectos muestra el porcentaje de participación.
- Tema Marea / Amanecer sincronizado entre escenario y app. Movimiento respeta `prefers-reduced-motion`: si el sistema pide reducir, el movimiento queda siempre apagado (aunque hubiera una preferencia guardada), el interruptor del escenario y el switch de Ajustes aparecen deshabilitados con la nota «Reduce Motion está activo en el sistema», y no se persiste «on» por encima del sistema.

## Parámetros de URL útiles

`?screen=inicio|ahora|sesiones|analisis|ajustes|sesion`, `&session=<id>`, `&theme=light|dark`, `&motion=off|on`, `&range=today|7d|30d|all`, `&demo=1` (omite el sondeo del bridge), `&bridge=auto` (fuerza el sondeo en el mismo origen).

## Estructura

- `index.html` — escenario, marco del iPhone, marcado base y hojas/diálogo.
- `styles/tokens.css` — tema Marea/Amanecer, tipografía Figtree y materiales.
- `styles/stage.css` — escenario, agua de fondo, marco del dispositivo y responsive.
- `styles/device.css` — pantallas de la app, vidrio, gráficos, tablas y estados.
- `js/format.js`, `js/data.js`, `js/icons.js`, `js/charts.js`, `js/app.js` — formato es-ES, datos demo/en vivo, iconos y orbes, gráficos Canvas y aplicación.

Las capturas de `docs/screenshots/` son de esta réplica web (no del Simulador de iOS). La app nativa SwiftUI + Liquid Glass vive en `ios/`.
