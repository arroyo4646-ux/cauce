<div align="center">
  <img src="assets/icon.svg" width="112" height="112" alt="Icono de Cauce">
  <h1>Cauce</h1>
  <p><strong>Mira correr tu OpenCode.</strong><br>
  Un observatorio de marea para tu consumo de OpenCode: app nativa para iOS 26 con Liquid Glass de verdad y versión agnóstica para <strong>Expo Go</strong> (iOS + Android).</p>
  <p>
    <a href="https://arroyo4646-ux.github.io/cauce/"><strong>Abrir la vista previa interactiva ↗</strong></a>
    &nbsp;·&nbsp; <a href="expo/PUBLISHED.md">Expo Go</a>
    &nbsp;·&nbsp; <a href="docs/API.md">API</a>
    &nbsp;·&nbsp; <a href="DESIGN.md">Diseño</a>
    &nbsp;·&nbsp; <a href="docs/ORCHESTRATION.md">Cómo se construyó</a>
  </p>
</div>

![Cauce: vista previa de diseño en escritorio](docs/screenshots/stage-desktop.png)

> **Qué es este repositorio.** Una app nativa **SwiftUI + Liquid Glass para iOS 26** (`ios/`), una versión **agnóstica para Expo Go (iOS + Android)** (`expo/`), un **bridge local sin dependencias** que lee la base de datos de OpenCode V2 en modo solo lectura (`bridge/`), y una **vista previa web interactiva** (`web/`) que replica el diseño pantalla por pantalla. Las capturas de `docs/screenshots/` son de la réplica web y de la versión Expo en React Native Web; la app nativa necesita Xcode para compilarse y la de Expo Go se abre escaneando un QR que apunta a su actualización permanente de EAS Update (ver [Verificación](#verificación)).

## Por qué Cauce

OpenCode ya guarda todo lo que hace falta para entender tu consumo, pero no te lo enseña como un instrumento. Cauce lo convierte en una corriente que puedes leer de un vistazo:

- **El Cauce**: tu día entero como un gráfico de corriente con capas (caché, entrada, razonamiento, salida), total en vivo, variación contra ayer y una cuenta de cristal que responde al arrastre.
- **Reloj de marea**: tu ritmo en 24 horas. Una hora pico, un día pico y una franja activa que salen de tus datos, no de una plantilla.
- **Hasta el último paso**: de la sesión al mensaje. Cada paso de OpenCode con sus tokens, TTFT, velocidad, motivo de fin y herramientas.
- **Mareas del mes**: un objetivo mensual de tokens que se llena como una tubería de agua, con proyección de ritmo.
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
│  SwiftUI + Liquid Glass      │ ────────────────────────────▶ │  sin dependencias           │
│  Cauce.app                   │  GET /api/sessions/:id        │  solo lectura (node:sqlite) │
│                              │ ◀──────────────────────────── │  puerto 8787                │
└──────────────────────────────┘                               └──────────────┬──────────────┘
                                                                               │
                                                                  ~/.local/share/opencode/
                                                                  opencode.db (WAL, read-only)

┌──────────────────────────────┐
│  web/ · vista previa         │  Datos demo incluidos; si la sirve el bridge, detecta /api/health
│  HTML + CSS + Canvas + JS    │  y consume sus snapshots en vivo.
└──────────────────────────────┘
```

- **`bridge/`**: servidor HTTP ESM sin dependencias. Expone `/api/health`, `/api/snapshot`, `/api/sessions/:id`, sirve `web/` en `/` y admite `CAUCE_TOKEN` como bearer opcional. Calcula las métricas con zonas horarias IANA (`Intl`), incluidas fronteras de día con DST.
- **`ios/`**: proyecto Xcode 26 (`ios/Cauce.xcodeproj`) con grupo sincronizado; el código Swift se organiza en `App`, `Core` (modelos, API, store, demo, formato), `DesignSystem` (tema dinámico, `OceanBackdrop`, `FlowRibbon`, componentes de cristal) y `Features` (Onboarding, Ahora, Sesiones, Análisis, Ajustes).
- **`web/`**: escenario de diseño y réplica interactiva de la app. Sin build ni dependencias en tiempo de ejecución; Figtree autoalojada (OFL).
- **`expo/`**: versión agnóstica para **Expo Go** (Expo SDK 58, React Native 0.88, Expo Router, TypeScript). Misma API del bridge, mismos fixtures demo, vidrio adaptado (Liquid Glass nativo con `expo-glass-effect` en iOS 26+; blur nativo en iOS anterior; relleno translúcido + brillo especular en Android), gráficos SVG y Reanimated. Se publica **solo con EAS Update en la rama/canal `expo-go`** bajo `@arroyo46s-team/cauce`. Ver [expo/README.md](expo/README.md) y [expo/PUBLISHED.md](expo/PUBLISHED.md).
- **`fixtures/`**: cuatro snapshots demo (hoy, 7 días, 30 días, todo) y el detalle de cada sesión, generados de forma determinista y sincronizados a `web/data/`, `ios/Cauce/Resources/Demo/` y `expo/assets/demo/`.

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
```

Regenerar los datos demo y ejecutar las pruebas:

```bash
cd bridge
npm run demo     # regenera fixtures/ y las copias de web/data y ios/Cauce/Resources/Demo
npm test
```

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

- **Enlace permanente para Expo Go:** `exp://u.expo.dev/faa91577-9e94-4635-a62d-fafd197875e4?runtime-version=exposdk%3A58.0.0&channel-name=expo-go`
- **QR:** [docs/expo-go-qr.png](docs/expo-go-qr.png) · **Dashboard:** <https://expo.dev/accounts/arroyo46s-team/projects/cauce>
- **Detalles y evidencia:** [expo/PUBLISHED.md](expo/PUBLISHED.md).

Para desarrollar en local:

```bash
cd expo
npm install
npm run start          # LAN; o npm run tunnel (túnel temporal solo para desarrollo)
npm test               # Jest (6 suites, 91 tests)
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
- Los datos viajan por tu red local. Si expones el bridge fuera de tu red, activa `CAUCE_TOKEN` y ponlo detrás de algo como Tailscale o un proxy con TLS.
- Los datos demo son sintéticos y están marcados como *Datos de ejemplo*.

## Verificación

| Qué | Cómo se comprobó | Resultado |
|---|---|---|
| Bridge | `cd bridge && npm test` (10 unitarias, 8 de servidor, 6 de demo/fixtures) | **24/24** en verde |
| Contrato de datos | `node tools/validate-fixtures.mjs fixtures` | 4 snapshots y 76 detalles válidos; sin claves de texto/prompt |
| Bridge en vivo | Servidor contra la BD real de OpenCode V2.6.4 (`/api/health`, `/api/snapshot`, `/api/sessions/:id`) | 200 en 0,002–0,40 s; sumas de pasos = total de sesión |
| Vista previa web | QA propio con Playwright en 1440×1000, 390×844 y reduced motion; suites del Spoke 3 tras la ronda de diseño | **33/33** interacciones en la QA del hub (y 0 fallos en las suites del Spoke 3); sin overflow horizontal; sin errores de consola salvo el provocado a propósito al probar una URL inválida |
| Impeccable | `CI=1 npx impeccable detect` sobre la URL en 1440×1000 y 390×844, y sobre el código de `web/` | **0 hallazgos** en las tres pasadas (verificado tras la ronda de correcciones) |
| iOS estático | tree-sitter-swift sobre 45 archivos; `python3 tools/validate-pbxproj.py`; revisión independiente (Spoke 8) | 0 errores de sintaxis; pbxproj, esquema e Info.plist consistentes; 0 bloqueantes P0; P1 de lógica corregidos y verificados en el addendum de [docs/reviews/ios-review.md](docs/reviews/ios-review.md) → `publicable con reservas` |
| Revisión de diseño | Crítica independiente con rúbrica Impeccable (Spoke 7): 33/40; `fix` inicial → correcciones → `ship` | [docs/reviews/design-critique.md](docs/reviews/design-critique.md) (informe + addendum) |
| Build iOS | `xcodebuild` / Simulador / dispositivo | **No ejecutado**: el entorno de construcción es Linux sin Xcode. No se afirma que la app compile; requiere abrirla en Xcode 26 |
| Expo Go · TypeScript, tests, lint y dependencias | `cd expo && npm run typecheck`, `npm test -- --runInBand`, `npm run lint` y `npx expo-doctor` | **0 errores** de TypeScript; **6 suites / 91 tests** en verde; **0 errores y 0 avisos** de lint; **20/20** comprobaciones de Expo Doctor (SDK 58) |
| Expo Go · QA funcional (React Native Web) | Playwright a 390×844 sobre `expo export --platform web`: demo, conexión, búsqueda/filtros, detalle/pulso, cronología, reloj de marea, mapa de calor, rangos, objetivo, tema claro, intro y reduced motion; y modo live contra el bridge real | **25/25** en demo + **9/9** en vivo; sin errores de consola ni overflow horizontal |
| Expo Go · revisión EAS independiente | Auditoría de `expo/` frente a la norma de los repos Expo de la cuenta (`moodfood`, `appukis`): runtime, canal, publicación, blur Android, back handler y documentación; addendum de re-comprobación | [docs/reviews/expo-eas-review.md](docs/reviews/expo-eas-review.md) (informe + addendum): P0/P1 resueltos; veredicto **lista para EAS Update / publicar**; quedan advisories P2/P3 para futuros builds y la prueba en dispositivo físico |
| Expo Go · publicación con EAS Update | `CI=1 eas update --branch expo-go --environment production --platform all` desde el commit limpio `94f7e51`; manifests HTTPS en `u.expo.dev` con cabeceras Expo; `eas update:list` y `eas channel:list`; túnel antiguo | **HTTP 200 `multipart/mixed`** en iOS y Android (`exposdk:58.0.0`, 49/52 assets, IDs del grupo `f34d8688-883c-4c10-9d6e-d4ef7c29f5c0`); canal `expo-go` **Active** → rama `expo-go`; enlace permanente y [QR](docs/expo-go-qr.png) en [expo/PUBLISHED.md](expo/PUBLISHED.md); túnel ngrok retirado (**404**). **No se probó en un iPhone/Android físico** desde este entorno |

Notas de honestidad:

- Las capturas `docs/screenshots/expo-*.png` son de la app Expo renderizada con **React Native Web**, no de un dispositivo físico; las `01–08` y `stage-*` son de la réplica web `web/`. Ninguna es del Simulador de iOS.
- La versión Expo Go se validó con TypeScript, Jest (6 suites / 91 tests), ESLint, Expo Doctor, export web, QA Playwright y publicación **EAS Update** con manifests `multipart/mixed` iOS/Android; la ruta nativa Liquid Glass (`expo-glass-effect`), el vidrio de Android, la háptica y los gestos solo pueden confirmarse abriéndola en Expo Go en un dispositivo físico.
- Los bundles de EAS Update en `assets.eascdn.net` exigen autorización de cliente Expo: `curl` devuelve `403 Unauthorized asset request`, así que la comprobación propia llega al manifest (IDs, runtime, assets y URL del bundle). EAS confirmó la subida de los dos bundles de app y el manifiesto enlaza el bundle de cada plataforma.
- El informe `ios-review.md` conserva el veredicto inicial (`bloqueado` por 2 P1) y termina con un addendum del hub que verifica su corrección; el informe `expo-eas-review.md` conserva la auditoría inicial (`requiere correcciones`) y su addendum con los P0/P1 resueltos. Los P2/P3 restantes están listados allí y en [docs/ORCHESTRATION.md](docs/ORCHESTRATION.md).
- El primer `xcodebuild` en Xcode 26 puede requerir ajustes menores de API de iOS 26 (Liquid Glass, `@Observable`) que no se pueden detectar sin el SDK de Apple.

## Estructura del repositorio

```text
.
├── assets/                  icono, OG y marca
├── bridge/                  servidor Node sin dependencias, agregación y generador demo
│   ├── src/                 server, lectura OpenCode, métricas, formato, tiempo
│   ├── scripts/             build-demo.mjs
│   └── test/                pruebas con node:test
├── docs/                    API, orquestación, revisiones y capturas
├── expo/                    app agnóstica para Expo Go (SDK 58, iOS + Android)
│   ├── app/                 Expo Router: _layout, index, session/[id]
│   ├── src/                 store, datos, tema, componentes y features
│   ├── assets/              icono, fuentes Figtree y fixtures demo
│   └── README.md            abrir, publicar y conectar el bridge
├── fixtures/                snapshots demo y detalles de sesión
├── ios/                     app SwiftUI iOS 26 (Xcode 26)
│   ├── Cauce.xcodeproj/
│   ├── Config/Info.plist
│   └── Cauce/               App, Core, DesignSystem, Features, Resources
├── tools/                   validadores de contrato y del proyecto Xcode
├── web/                     vista previa de diseño interactiva
├── DESIGN.md · PRODUCT.md   sistema de diseño y verdad de producto
└── .opencode/               skill de Impeccable instalada en el proyecto
```

## Cómo se construyó

El proyecto se construyó de forma completamente desatendida con una arquitectura **hub-and-spoke**: una sesión central (hub) definió el contrato de datos, el mundo visual y la propiedad de archivos; varios agentes especializados (spokes) ejecutaron en paralelo con **DeepSeek V4.1 Flash** (`opencode-go/deepseek-v4.1-flash`): bridge y datos demo, fundamentos iOS, pantallas iOS (Ahora, Sesiones, Análisis), vista previa web, revisión de diseño y revisión estática iOS. Después, el hub añadió una segunda ronda de spokes para la app **Expo Go agnóstica**: fundamentos y onboarding/Ajustes en el hub, pantallas Ahora, Sesiones+detalle y Análisis en tres spokes paralelos, QA con Playwright y primera publicación por túnel temporal. La ronda final estudió los repos Expo de la cuenta (`moodfood`, `appukis`, `stack`) para adoptar su norma de trabajo y despliegue, y lanzó en paralelo QA (Jest, lint, correcciones), documentación y auditoría EAS independiente; el hub aplicó las correcciones de código y configuración (runtime `exposdk:58.0.0`, canal `expo-go`, vidrio Android, back handler, iconos/`infoPlist`), publicó con **EAS Update** en la rama/canal `expo-go` y retiró el túnel temporal. El detalle, las reglas de coordinación y las herramientas de Impeccable usadas están en [docs/ORCHESTRATION.md](docs/ORCHESTRATION.md).

## Créditos y licencia

- Código MIT (ver [LICENSE](LICENSE)).
- Tipografía Figtree bajo SIL Open Font License 1.1 (`web/fonts/OFL-Figtree.txt`).
- Skill [Impeccable](https://github.com/pbakaus/impeccable) de Paul Bakaus, Apache 2.0, instalada en `.opencode/` y usada como guía de diseño, detector y rúbrica de revisión.
- Hecho para [OpenCode](https://opencode.ai) V2.
