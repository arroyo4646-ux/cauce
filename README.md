<div align="center">
  <img src="assets/icon.svg" width="112" height="112" alt="Icono de Cauce">
  <h1>Cauce</h1>
  <p><strong>Mira correr tu OpenCode.</strong><br>
  Un observatorio de marea para tu consumo de OpenCode y el estado de tu VM: app nativa para iOS 26 con Liquid Glass de verdad, versión agnóstica para <strong>Expo Go</strong> (iOS + Android) y vista previa web.</p>
  <p>
    <a href="https://arroyo4646-ux.github.io/cauce/"><strong>Abrir la vista previa interactiva ↗</strong></a>
    &nbsp;·&nbsp; <a href="expo/PUBLISHED.md">Expo Go</a>
    &nbsp;·&nbsp; <a href="docs/API.md">API</a>
    &nbsp;·&nbsp; <a href="DESIGN.md">Diseño</a>
    &nbsp;·&nbsp; <a href="docs/ORCHESTRATION.md">Cómo se construyó</a>
  </p>
</div>

![Cauce: vista previa de diseño en escritorio](docs/screenshots/stage-desktop.png)

> **Qué es este repositorio.** Una app nativa **SwiftUI + Liquid Glass para iOS 26** (`ios/`), una versión **agnóstica para Expo Go (iOS + Android)** (`expo/`), un **bridge local sin dependencias** que lee la base de datos de OpenCode V2 en modo solo lectura (`bridge/`) y expone también la observabilidad de la VM (`GET /api/system`), y una **vista previa web interactiva** (`web/`) que replica el diseño pantalla por pantalla. Las capturas de `docs/screenshots/` son de la réplica web y de la versión Expo en React Native Web; la app nativa necesita Xcode para compilarse y la de Expo Go se abre escaneando un QR que apunta a su actualización permanente de EAS Update (ver [Verificación](#verificación)).

## Por qué Cauce

OpenCode ya guarda todo lo que hace falta para entender tu consumo, pero no te lo enseña como un instrumento. Cauce lo convierte en una corriente que puedes leer de un vistazo:

- **El Cauce**: tu día entero como un gráfico de corriente con capas (caché, entrada, razonamiento, salida), total en vivo, variación contra ayer y una cuenta de cristal que responde al arrastre.
- **Reloj de marea**: tu ritmo en 24 horas. Una hora pico, un día pico y una franja activa que salen de tus datos, no de una plantilla.
- **Hasta el último paso**: de la sesión al mensaje. Cada paso de OpenCode con sus tokens, TTFT, velocidad, motivo de fin y herramientas.
- **Mareas del mes**: un objetivo mensual de tokens que se llena como una tubería de agua, con proyección de ritmo.
- **Sistema / VM**: quinta pestaña **Sistema** en iOS, Expo Go y vista previa web con el estado de la máquina donde corre el bridge: uptime en días y fecha de arranque, aviso de reinicio pendiente, host/distro/kernel/hardware, CPU y carga, memoria/swap, discos reales, red y puertos a la escucha, servicios systemd, top de procesos y estado del bridge (`GET /api/system`, contrato en [docs/API.md](docs/API.md)).
- **Diseño nativo**: Liquid Glass real (`.glassEffect`, `GlassEffectContainer`, botones y barra de pestañas de cristal), transición zoom de sesión, tipografía del sistema con Dynamic Type, modo claro *Amanecer* y oscuro *Marea*, y respeto por Reduce Motion.

## Capturas

Capturas de la réplica web de diseño (390 × 844 pt lógicos, renderizada a 3×). No son capturas del Simulador de iOS.

| Ahora · Marea | Análisis · Marea | Sesión | Inicio |
|---|---|---|---|
| ![Ahora](docs/screenshots/01-ahora.png) | ![Análisis](docs/screenshots/04-analisis.png) | ![Sesión](docs/screenshots/03-sesion.png) | ![Inicio](docs/screenshots/06-onboarding.png) |

| Sesiones | Ajustes | Ahora · Amanecer | Análisis · Amanecer |
|---|---|---|---|
| ![Sesiones](docs/screenshots/02-sesiones.png) | ![Ajustes](docs/screenshots/05-ajustes.png) | ![Ahora en modo claro](docs/screenshots/07-ahora-amanecer.png) | ![Análisis en modo claro](docs/screenshots/08-analisis-amanecer.png) |

### Versión Expo Go (React Native Web)

Capturas de la app Expo (`expo/`, SDK 58) renderizada con React Native Web a 390 × 844. En iOS 26+ usa Liquid Glass nativo (`expo-glass-effect`), en iOS anterior blur nativo y en Android relleno translúcido + brillo especular; misma paleta, tipografía Figtree, gráficos SVG y animaciones Reanimated.

| Inicio | Ahora | Sesiones | Sesión |
|---|---|---|---|
| ![Inicio Expo](docs/screenshots/expo-01-onboarding.png) | ![Ahora Expo](docs/screenshots/expo-02-ahora.png) | ![Sesiones Expo](docs/screenshots/expo-03-sesiones.png) | ![Sesión Expo](docs/screenshots/expo-04-sesion.png) |

| Análisis | Ajustes | Ahora · Amanecer |
|---|---|---|
| ![Análisis Expo](docs/screenshots/expo-05-analisis.png) | ![Ajustes Expo](docs/screenshots/expo-06-ajustes.png) | ![Ahora Amanecer Expo](docs/screenshots/expo-07-ahora-amanecer.png) |

Capturas de la ronda de **Sistema / VM** en [docs/screenshots/system/](docs/screenshots/system/): [`expo-sistema-demo.png`](docs/screenshots/system/expo-sistema-demo.png), [`expo-sistema-vivo.png`](docs/screenshots/system/expo-sistema-vivo.png), [`expo-sistema-cpu.png`](docs/screenshots/system/expo-sistema-cpu.png), [`expo-sistema-servicios.png`](docs/screenshots/system/expo-sistema-servicios.png) (Expo en React Native Web) y [`web-sistema-demo.png`](docs/screenshots/system/web-sistema-demo.png) (réplica web).

## Lo que mide

Todo se calcula en el bridge a partir de la base de datos de OpenCode V2 (`session_v2`, `session_message`, `session_part`) y se entrega ya agregado a la app, sin prompts ni contenido de mensajes.

| Familia | Métricas |
|---|---|
| Flujo | tokens totales, facturables, de entrada, salida, razonamiento, caché leída y caché escrita |
| Caché | tasa de acierto, apalancamiento (tokens de caché por cada token nuevo), ahorro estimado |
| Velocidad | TTFT mediano (primer token), duración mediana por paso, velocidad mediana de salida (tok/s) |
| Trabajo | sesiones, subagentes, prompts, pasos, llamadas a herramientas, éxito y duración media por herramienta |
| Ritmo | serie horaria o diaria, distribución por hora, día de la semana, mapa de calor 7 × 24, hora y día pico, días activos, racha |
| Modelos y proyectos | reparto de tokens, pasos, caché, razonamiento, coste y éxito por modelo; sesiones, tokens y última actividad por proyecto |
| Contexto | deltas contra el periodo anterior equivalente, tiempo ocupado, tokens por minuto ocupado, tokens por prompt y por paso, sesión media y máxima |
| Lecturas | 3–5 observaciones en español generadas a partir de los datos (caché, concentración de modelos, coste, herramientas, ritmo) |

La definición exacta de cada métrica está en [docs/API.md](docs/API.md).

## Sistema / VM

El bridge expone `GET /api/system` (mismo bearer que el resto de `/api/*`, solo `GET`/`HEAD`; contrato completo en [docs/API.md](docs/API.md)) y las tres superficies de Cauce (iOS SwiftUI, Expo Go y vista previa web) suman la pestaña **Sistema**:

- **Uptime y host**: tiempo encendida en días, fecha de arranque, aviso de reinicio pendiente, hostname, distro, kernel, arquitectura, hardware, zona horaria, CPU y carga media (uso muestreado ~200 ms, por núcleo y temperatura si hay sensor).
- **Recursos y servicios**: memoria/swap, discos reales sin repetir dispositivo (`/` primero, hasta 6), interfaces de red reales sin loopback/link-local/virtuales, puertos TCP en escucha, servicios systemd (fallidos primero y servicios clave como `cauce-bridge`, `tailscaled`, ssh, `systemd-journald`, docker, containerd, fail2ban y postgresql), top 5 de procesos por RSS (solo nombre/PID) y estado del bridge (PID, versión, Node, uptime, RSS y si exige token).
- **Degradación y privacidad**: si una fuente no se puede leer, esa sección devuelve `available: false` con valores neutros sin romper la respuesta. `/api/system` nunca devuelve variables de entorno, líneas de comandos, argumentos, contenido de archivos, rutas de usuario ni credenciales.
- **Demo y vivo**: en Expo la VM de ejemplo es `t3-vm-demo` (13 días 7 h 42 min, 4 núcleos, 16 GB) y la vista previa web usa `web/data/demo-system.json`; ambas van marcadas como «Datos de ejemplo». En vivo se consulta el bridge con bearer y, si falla una actualización, la UI conserva los últimos datos con aviso y reintento. Pull-to-refresh en la app y respeto a Reduce Motion.

## Diseño

El sistema completo vive en [DESIGN.md](DESIGN.md) y en [PRODUCT.md](PRODUCT.md). En resumen:

- **Mundo visual**: *Observatorio de marea*. Fondo de agua nocturna con malla animada y curvas batimétricas; paneles de vidrio que son instrumentos, no decoración. Coral `#FF6B47` es la señal viva (salida, acción, "ahora"); aqua `#63E6D4` la entrada; verde profundo `#1E8C86` la caché; ámbar `#F6C56A` el razonamiento.
- **Modo claro Amanecer**: niebla marina y coral de amanecer, no una inversión automática del oscuro.
- **Movimiento**: un solo momento autoral por superficie. El Cauce se revela con un spring y su cuenta de luz llega a "ahora"; el Reloj de marea barre al cambiar de rango; la sesión se abre con transición zoom; la marea del mes ondula. Todo se detiene con Reduce Motion.
- **Impeccable**: el repositorio incluye la skill instalada en `.opencode/skills/impeccable`, el sistema documentado y el detector ejecutado sobre la vista previa. Ver [docs/reviews](docs/reviews).

## Arquitectura

```text
┌──────────────────────────────┐        HTTP JSON (LAN)        ┌─────────────────────────────┐
│  iPhone · iOS 26             │  GET /api/snapshot?range=…    │  bridge/ · Node ≥ 22.5      │
│  SwiftUI + Liquid Glass      │  GET /api/system              │  sin dependencias           │
│  Cauce.app                   │  GET /api/sessions/:id        │  solo lectura (node:sqlite) │
│                              │ ◀──────────────────────────── │  puerto 8787                │
└──────────────────────────────┘                               └──────────────┬──────────────┘
                                                                               │
                                                                  ~/.local/share/opencode/
                                                                  opencode.db (WAL, read-only)

┌──────────────────────────────┐
│  web/ · vista previa         │  Datos demo incluidos; si la sirve el bridge, detecta /api/health
│  HTML + CSS + Canvas + JS    │  y consume snapshots y /api/system en vivo.
└──────────────────────────────┘
```

- **`bridge/`**: servidor HTTP ESM sin dependencias. Expone `/api/health`, `/api/snapshot`, `/api/sessions/:id` y `/api/system`, sirve `web/` en `/` y admite `CAUCE_TOKEN` como bearer opcional. Calcula las métricas con zonas horarias IANA (`Intl`), incluidas fronteras de día con DST; `src/system.js` lee solo metadatos del host/VM con parsers puros y degradación segura.
- **`ios/`**: proyecto Xcode 26 (`ios/Cauce.xcodeproj`) con grupo sincronizado; el código Swift se organiza en `App`, `Core` (modelos, API, store, demo, formato), `DesignSystem` (tema dinámico, `OceanBackdrop`, `FlowRibbon`, componentes de cristal) y `Features` (Onboarding, Ahora, Sesiones, Análisis, Sistema y Ajustes).
- **`web/`**: escenario de diseño y réplica interactiva de la app con 5 pestañas (incluida **Sistema** y su modo demo/live con `/api/system`). Sin build ni dependencias en tiempo de ejecución; Figtree autoalojada (OFL); tests propios con `node --test`.
- **`expo/`**: versión agnóstica para **Expo Go** (Expo SDK 58, React Native 0.88, Expo Router, TypeScript). Misma API del bridge, mismos fixtures demo, pestaña **Sistema** (`SystemScreen`/`SystemSupport`) y vidrio adaptado (Liquid Glass nativo con `expo-glass-effect` en iOS 26+; blur nativo en iOS anterior; relleno translúcido + brillo especular en Android), gráficos SVG y Reanimated. Se publica **solo con EAS Update en la rama/canal `expo-go`** bajo `@arroyo46s-team/cauce`. Ver [expo/README.md](expo/README.md) y [expo/PUBLISHED.md](expo/PUBLISHED.md).
- **`fixtures/`**: cuatro snapshots demo (hoy, 7 días, 30 días, todo) y el detalle de cada sesión, generados de forma determinista y sincronizados a `web/data/`, `ios/Cauce/Resources/Demo/` y `expo/assets/demo/`; el payload demo de Sistema (`web/data/demo-system.json` y `getDemoSystemInfo()`) es sintético y vive con cada cliente.

## Inicio rápido

Requisitos: **Node.js ≥ 22.5** (por `node:sqlite`) y OpenCode V2 con su base de datos habitual. Para la app nativa, **Xcode 26** con SDK de iOS 26.

```bash
# 1. Arranca el bridge (sirve la API y la vista previa web)
cd bridge
npm start
# → Cauce bridge · http://localhost:8787
# Abre http://localhost:8787 para ver la vista previa con detección de bridge local
```

Variables útiles:

```bash
CAUCE_PORT=8787          # puerto (por defecto 8787)
CAUCE_HOST=0.0.0.0       # interfaz (0.0.0.0 para que llegue el iPhone)
CAUCE_DB=~/.local/share/opencode/opencode.db
CAUCE_TOKEN=mi-secreto   # opcional: exige Authorization: Bearer en /api/*
CAUCE_TZ=Europe/Madrid   # zona por defecto si el cliente no envía tz
```

Prueba la API:

```bash
curl http://localhost:8787/api/health
curl 'http://localhost:8787/api/snapshot?range=today&tz=Europe/Madrid' | head -c 600
curl 'http://localhost:8787/api/sessions/<session-id>' | head -c 600
curl -H "Authorization: Bearer $CAUCE_TOKEN" http://localhost:8787/api/system | head -c 600
```

Regenerar los datos demo y ejecutar las pruebas:

```bash
cd bridge
npm run demo     # regenera fixtures/ y las copias de web/data y ios/Cauce/Resources/Demo
npm test         # 58/58 (incluye 24 de sistema y 10 de servidor-sistema)
```

La vista previa web tiene sus propias pruebas: `cd web && npm test` (12/12, `node --test`).

### App iOS

1. Abre `ios/Cauce.xcodeproj` en Xcode 26.
2. Selecciona el esquema **Cauce** y un simulador o iPhone con iOS 26.
3. Ejecuta. En la bienvenida elige **Explorar con datos de ejemplo** o **Conectar mi OpenCode**.
4. Para conectar en vivo, introduce `http://<ip-de-tu-equipo>:8787` (misma red Wi-Fi) y el token si definiste `CAUCE_TOKEN`. El primer uso pedirá permiso de red local.

La app incluye modo claro/oscuro/sistema, refresco cada 5/15/30 s o manual, caché local del último snapshot para lecturas sin conexión, búsqueda y filtros de sesiones, objetivo mensual y prueba de conexión.

### Vista previa web

```bash
# sin bridge: datos demo
python3 -m http.server 8787 --directory web
# o simplemente: cd bridge && npm start  (la sirve en http://localhost:8787)
```

En GitHub Pages: <https://arroyo4646-ux.github.io/cauce/>.

### App Expo Go (iOS + Android, sin Mac)

La carpeta [`expo/`](expo/README.md) contiene la versión agnóstica para **Expo Go** (SDK 58): no requiere Mac ni Xcode, solo el móvil con Expo Go instalado desde App Store o Google Play. Siguiendo la norma de los otros repos Expo de la cuenta (`moodfood`, `appukis`), **la app se publica solo con EAS Update en la rama/canal `expo-go`**, no en GitHub Pages (Pages es únicamente la prueba de diseño `web/`).

- **Enlace permanente para Expo Go:** `exp://u.expo.dev/faa91577-9e94-4635-a62d-fafd197875e4?runtime-version=exposdk%3A58.0.0&channel-name=expo-go` (sin cambios)
- **QR:** [docs/expo-go-qr.png](docs/expo-go-qr.png) · **Dashboard:** <https://expo.dev/accounts/arroyo46s-team/projects/cauce>
- **Última publicación (25 dic 2026, 17:11:36 UTC):** grupo `7c58cd21-98c4-4ea6-ae54-68be6ef7d2c6` · iOS `01a2ae2f-c65e-7ec2-9a22-d6d31c2fab1f` · Android `01a2ae2f-c65e-7866-a416-36e0b739578e` · desde el commit limpio `52c09ca0a303a6b580a488ce75c6d3c675b1b39b` · mensaje «Cauce: observabilidad de tu VM — uptime, CPU, memoria, discos, red, servicios» · rama/canal `expo-go` **Active** · runtime `exposdk:58.0.0` · 49/52 assets · manifests HTTPS **HTTP 200** `multipart/mixed` · bundles 4,3 MB.
- **Detalles y evidencia:** [expo/PUBLISHED.md](expo/PUBLISHED.md).

Para desarrollar en local:

```bash
cd expo
npm install
npm run start          # LAN; o npm run tunnel (túnel temporal solo para desarrollo)
npm test               # Jest (7 suites, 120 tests)
npm run lint           # expo lint
npm run typecheck      # tsc --noEmit
npx expo-doctor        # 20/20
```

- **Datos reales:** arranca el bridge (`cd bridge && npm start`) y en la app pulsa **Conectar mi OpenCode** con `http://<IP-LAN>:8787` y el token si usas `CAUCE_TOKEN`. Sigue la norma de la cuenta: nada de puertos públicos; para acceso remoto, tailnet (`stack`) o LAN.
- **Vidrio:** en iOS 26+ usa Liquid Glass nativo con `expo-glass-effect`; en iOS anterior, blur nativo; en Android, relleno translúcido + brillo especular (sin blur nativo). Los gráficos son SVG + Reanimated 4, y Reduce Motion del sistema los deja estáticos.
- **Reproducir la publicación:** `eas update --branch expo-go --environment production --platform all --message "…"` (requiere sesión de Expo con acceso al team `arroyo46s-team`; nunca se guardan tokens en el repo).

## Privacidad

- El bridge abre `opencode.db` en modo **solo lectura** y nunca escribe en ella.
- Las respuestas no incluyen prompts, texto de mensajes, razonamiento, contenido de archivos ni credenciales. Solo metadatos agregados y títulos de sesión.
- `GET /api/system` devuelve únicamente metadatos del host/VM: host, CPU, memoria, discos, interfaces de red reales (sin loopback/link-local/virtuales), puertos en escucha, servicios systemd, nombre/PID/RSS de los procesos y estado del bridge; nunca variables de entorno, líneas de comandos, argumentos, contenido de archivos, rutas de usuario ni credenciales.
- Los datos viajan por tu red local. Si expones el bridge fuera de tu red, activa `CAUCE_TOKEN` y ponlo detrás de algo como Tailscale o un proxy con TLS.
- Los datos demo son sintéticos y están marcados como *Datos de ejemplo*.

## Verificación

| Qué | Cómo se comprobó | Resultado |
|---|---|---|
| Bridge | `cd bridge && npm test` (10 unitarias, 8 de servidor, 6 de demo/fixtures, 24 de sistema, 10 de servidor-sistema) | **58/58** en verde (34 nuevos de la ronda Sistema; integración con `sampleMs: 20`) |
| Contrato de datos | `node tools/validate-fixtures.mjs fixtures` | 4 snapshots y 76 detalles válidos; sin claves de texto/prompt |
| Bridge en vivo | Servidor contra la BD real de OpenCode V2.6.4 (`/api/health`, `/api/snapshot`, `/api/sessions/:id`) | 200 en 0,002–0,40 s; sumas de pasos = total de sesión |
| Sistema / VM (observabilidad) | `GET /api/system` en la VM real `100.103.195.33:8788` con bearer; QA del spoke web con Playwright y `node --check`; `expo export --platform web` + QA del hub a 390×844; estático iOS (tree-sitter + `validate-pbxproj`) | **API real:** 200 en ~0,35 s con bearer y **401 sin token**; `t3-vm` Ubuntu 24.04.5 LTS, kernel 6.8.0-155-generic, x64, uptime ~6,16 días, `rebootRequired: true`, 8 núcleos AMD EPYC-Rome, memoria ~16,37 GB (~27,7 % usada, swap 0), `/` ext4 160,9 GB al 20 % + `/boot/efi`, `eth0` + `tailscale0` (`100.103.195.33`) up, puertos 22/443/8787/8788 entre otros, 27 servicios running y 1 failed (`cloud-init-hotplugd.service`, con `cauce-bridge` y `tailscaled`), 335 procesos, bridge Node v22.24.0 `tokenProtected: true` (servicio systemd `cauce-bridge.service` reiniciado con el código nuevo). **Web:** `npm test` **12/12**, QA **41/41** demo + **11/11** casos límite (320/360/390 sin overflow, live simulado con bearer, errores/retry, Reduce Motion). **Expo (build web):** QA del hub **9/9** (demo Sistema 13 días + 5 pestañas; live real por Tailscale con `t3-vm`, Ubuntu 24.04.5, 6 días, `tailscale0`, `cauce-bridge`, aviso «Reinicio pendiente»; refresco; 0 overflow/errores de consola). **iOS estático:** `node /tmp/opencode/check-swift.mjs ios/Cauce` → **49 archivos, 0 errores de sintaxis**; `python3 tools/validate-pbxproj.py` → **OK**; sin Xcode no se compila. Capturas en [docs/screenshots/system/](docs/screenshots/system/) |
| Vista previa web | QA propio con Playwright en 1440×1000, 390×844 y reduced motion; suites del Spoke 3 tras la ronda de diseño | **33/33** interacciones en la QA del hub (y 0 fallos en las suites del Spoke 3); sin overflow horizontal; sin errores de consola salvo el provocado a propósito al probar una URL inválida |
| Impeccable | `CI=1 npx impeccable detect` sobre la URL en 1440×1000 y 390×844, y sobre el código de `web/` | **0 hallazgos** en las tres pasadas (verificado tras la ronda de correcciones) |
| iOS estático | tree-sitter-swift sobre 49 archivos; `python3 tools/validate-pbxproj.py`; revisión independiente (Spoke 8) + addendum ronda Sistema | 0 errores de sintaxis; pbxproj, esquema e Info.plist consistentes; 0 bloqueantes P0; P1 de lógica corregidos y verificados en el addendum de [docs/reviews/ios-review.md](docs/reviews/ios-review.md) → `publicable con reservas` (histórico; sin Xcode no se afirma compilación) |
| Revisión de diseño | Crítica independiente con rúbrica Impeccable (Spoke 7): 33/40; `fix` inicial → correcciones → `ship` | [docs/reviews/design-critique.md](docs/reviews/design-critique.md) (informe + addendum) |
| Build iOS | `xcodebuild` / Simulador / dispositivo | **No ejecutado**: el entorno de construcción es Linux sin Xcode. No se afirma que la app compile; requiere abrirla en Xcode 26 |
| Expo Go · TypeScript, tests, lint y dependencias | `cd expo && npm run typecheck`, `npm test -- --runInBand`, `npm run lint`, `npx expo-doctor` y `expo export --platform web` | **0 errores** de TypeScript; **7 suites / 120 tests** en verde (SystemSupport 27 + data 23 + Sessions 24 + Home 14 + Insights 12 + format 20); **0 errores y 0 avisos** de lint; **20/20** comprobaciones de Expo Doctor (SDK 58); export web OK |
| Expo Go · QA funcional (React Native Web) | Playwright a 390×844 sobre `expo export --platform web`: QA previa (demo, conexión, búsqueda/filtros, detalle/pulso, cronología, reloj de marea, mapa de calor, rangos, objetivo, tema claro, intro y reduced motion; live contra el bridge real) y QA de la ronda Sistema (demo y live real por Tailscale, refresco) | **25/25** demo + **9/9** live de la ronda previa; ronda Sistema **9/9** (Sistema demo 13 días + 5 pestañas caben; live real `t3-vm`, Ubuntu 24.04.5, 6 días, `tailscale0`, `cauce-bridge`, aviso «Reinicio pendiente»; refresco); sin errores de consola ni overflow horizontal |
| Expo Go · revisión EAS independiente | Auditoría de `expo/` frente a la norma de los repos Expo de la cuenta (`moodfood`, `appukis`): runtime, canal, publicación, blur Android, back handler y documentación; addendum de re-comprobación | [docs/reviews/expo-eas-review.md](docs/reviews/expo-eas-review.md) (informe + addendum): P0/P1 resueltos; veredicto **lista para EAS Update / publicar**; quedan advisories P2/P3 para futuros builds y la prueba en dispositivo físico |
| Expo Go · publicación con EAS Update | `CI=1 eas update --branch expo-go --environment production --platform all` desde el árbol limpio del commit `52c09ca0a303a6b580a488ce75c6d3c675b1b39b`; manifests HTTPS en `u.expo.dev` con cabeceras Expo; `eas update:list` y `eas channel:list` | Publicada el **25 dic 2026, 17:11:36 UTC**: grupo `7c58cd21-98c4-4ea6-ae54-68be6ef7d2c6`, iOS `01a2ae2f-c65e-7ec2-9a22-d6d31c2fab1f`, Android `01a2ae2f-c65e-7866-a416-36e0b739578e`, mensaje «Cauce: observabilidad de tu VM — uptime, CPU, memoria, discos, red, servicios», runtime `exposdk:58.0.0`, canal `expo-go` **Active**; **HTTP 200 `multipart/mixed`** en ambos manifests, 49/52 assets, bundles 4,3 MB; enlace permanente sin cambios y evidencia en [expo/PUBLISHED.md](expo/PUBLISHED.md). **No se probó en un iPhone/Android físico** desde este entorno |

Notas de honestidad:

- Las capturas `docs/screenshots/expo-*.png` y `docs/screenshots/system/expo-*.png` son de la app Expo renderizada con **React Native Web**, no de un dispositivo físico; las `01–08`, `stage-*` y `docs/screenshots/system/web-sistema-demo.png` son de la réplica web `web/`. Ninguna es del Simulador de iOS.
- La versión Expo Go se validó con TypeScript, Jest (**7 suites / 120 tests**), ESLint, Expo Doctor, export web, QA Playwright y publicación **EAS Update** con manifests `multipart/mixed` iOS/Android; la ruta nativa Liquid Glass (`expo-glass-effect`), el vidrio de Android, la háptica y los gestos solo pueden confirmarse abriéndola en Expo Go en un dispositivo físico.
- La app iOS nativa no se ha compilado: sin Xcode en este entorno solo hay validación estática (49 archivos Swift, 0 errores de sintaxis; pbxproj OK) y revisión de tipos/firmas; la ronda Sistema añadió `Features/System` y su addendum en [docs/reviews/ios-review.md](docs/reviews/ios-review.md). No se afirma que compile ni que se haya probado en dispositivo.
- Los bundles de EAS Update en `assets.eascdn.net` exigen autorización de cliente Expo: `curl` devuelve `403 Unauthorized asset request`, así que la comprobación propia llega al manifest (IDs, runtime, assets y URL del bundle). EAS confirmó la subida de los dos bundles de app y el manifiesto enlaza el bundle de cada plataforma.
- El informe `ios-review.md` conserva el veredicto inicial (`bloqueado` por 2 P1) y termina con un addendum del hub que verifica su corrección y una nota de la ronda Sistema; el informe `expo-eas-review.md` conserva la auditoría inicial (`requiere correcciones`) y su addendum con los P0/P1 resueltos. Los P2/P3 restantes están listados allí y en [docs/ORCHESTRATION.md](docs/ORCHESTRATION.md).
- El primer `xcodebuild` en Xcode 26 puede requerir ajustes menores de API de iOS 26 (Liquid Glass, `@Observable`) que no se pueden detectar sin el SDK de Apple.

## Estructura del repositorio

```text
.
├── assets/                  icono, OG y marca
├── bridge/                  servidor Node sin dependencias, agregación y generador demo
│   ├── src/                 server, lectura OpenCode, métricas, formato, tiempo y sistema (system.js)
│   ├── scripts/             build-demo.mjs
│   └── test/                pruebas con node:test (incluye system y server-system)
├── docs/                    API, orquestación, revisiones y capturas (screenshots/system/)
├── expo/                    app agnóstica para Expo Go (SDK 58, iOS + Android)
│   ├── app/                 Expo Router: _layout, index, session/[id]
│   ├── src/                 store, datos, tema, componentes y features (incluye system/)
│   ├── assets/              icono, fuentes Figtree y fixtures demo
│   └── README.md            abrir, publicar y conectar el bridge
├── fixtures/                snapshots demo y detalles de sesión
├── ios/                     app SwiftUI iOS 26 (Xcode 26)
│   ├── Cauce.xcodeproj/
│   ├── Config/Info.plist
│   └── Cauce/               App, Core, DesignSystem, Features (incluye System), Resources
├── tools/                   validadores de contrato y del proyecto Xcode
├── web/                     vista previa de diseño interactiva (Sistema en js/system.js; tests con node --test)
├── DESIGN.md · PRODUCT.md   sistema de diseño y verdad de producto
└── .opencode/               skill de Impeccable instalada en el proyecto
```

## Cómo se construyó

El proyecto se construyó de forma completamente desatendida con una arquitectura **hub-and-spoke**: una sesión central (hub) definió el contrato de datos, el mundo visual y la propiedad de archivos; varios agentes especializados (spokes) ejecutaron en paralelo con **DeepSeek V4.1 Flash** (`opencode-go/deepseek-v4.1-flash`): bridge y datos demo, fundamentos iOS, pantallas iOS (Ahora, Sesiones, Análisis), vista previa web, revisión de diseño y revisión estática iOS. Después, el hub añadió una segunda ronda de spokes para la app **Expo Go agnóstica**: fundamentos y onboarding/Ajustes en el hub, pantallas Ahora, Sesiones+detalle y Análisis en tres spokes paralelos, QA con Playwright y primera publicación por túnel temporal. La siguiente ronda estudió los repos Expo de la cuenta (`moodfood`, `appukis`, `stack`) para adoptar su norma de trabajo y despliegue, y lanzó en paralelo QA (Jest, lint, correcciones), documentación y auditoría EAS independiente; el hub aplicó las correcciones de código y configuración (runtime `exposdk:58.0.0`, canal `expo-go`, vidrio Android, back handler, iconos/`infoPlist`), publicó con **EAS Update** en la rama/canal `expo-go` y retiró el túnel temporal. La última ronda añadió la **observabilidad de la VM** (`GET /api/system` y pestaña Sistema en iOS, Expo Go y web) con spokes de bridge, web, iOS y UI Expo sobre archivos disjuntos, más un spoke de documentación; el hub integró, ejecutó QA (incluido el bridge real de la VM por Tailscale), publicó la nueva EAS Update desde el commit limpio `52c09ca` y actualizó el contrato. El detalle, las reglas de coordinación y las herramientas de Impeccable usadas están en [docs/ORCHESTRATION.md](docs/ORCHESTRATION.md).

## Créditos y licencia

- Código MIT (ver [LICENSE](LICENSE)).
- Tipografía Figtree bajo SIL Open Font License 1.1 (`web/fonts/OFL-Figtree.txt`).
- Skill [Impeccable](https://github.com/pbakaus/impeccable) de Paul Bakaus, Apache 2.0, instalada en `.opencode/` y usada como guía de diseño, detector y rúbrica de revisión.
- Hecho para [OpenCode](https://opencode.ai) V2.
