# Arquitectura de Cauce (Expo / React Native)

Stack: **Expo SDK 58**, **Expo Router 58** (rutas en `app/`), **TypeScript estricto**, React 19.3, React Native 0.88, **react-native-reanimated 4**, react-native-gesture-handler, react-native-svg, expo-linear-gradient, expo-blur, expo-glass-effect, expo-haptics, expo-font (Figtree 400–900 autoalojada), expo-secure-store, AsyncStorage y Jest (`jest-expo`). Sin Zustand: el estado global es un Context (`CauceProvider`).

Imports relativos (`../`, `../../`). El mapper de Jest admite `@/` → `src/`, pero `tsconfig.json` no define `paths`; usa imports relativos para que `tsc` y Metro coincidan. App solo vertical (`orientation: portrait`), con tema oscuro *Marea* por defecto, claro *Amanecer* y opción *Sistema*. Todo lo que usa la app está incluido en Expo Go SDK 58: no hace falta development build ni código nativo propio.

## Mapa de carpetas

```
expo/
  app/                          rutas (Expo Router)
    _layout.tsx                 fuentes, SplashScreen, GestureHandler, SafeArea, CauceProvider, Stack
    index.tsx                   puerta de hidratación → onboarding o MainShell
    session/[id].tsx            ruta de detalle de sesión (lee el parámetro id)
  src/
    types.ts                    contrato de datos (Snapshot, SessionDetail, SessionSummary, Step, SystemInfo, …)
    theme.ts                    paletas Marea/Amanecer, Figtree, espaciado, colores de tokens, iconos
    useTheme.ts                 useTheme() → paleta resuelta según appearance + sistema
    format.ts                   formato es-ES, fechas con zona horaria, presupuesto mensual
    haptics.ts                  wrappers de expo-haptics (no-op en web o si está desactivado)
    data/
      api.ts                    cliente HTTP del bridge (/api/system incluido), validación de URL, errores en español
      demo.ts                   snapshots/detalles demo empaquetados (assets/demo/*.json) y getDemoSystemInfo()
    store/
      CauceProvider.tsx         estado global, hidratación, conexión, polling, acciones, systemInfo
    components/
      Background.tsx            OceanBackground: gradiente, curvas y corriente animada
      Glass.tsx                 GlassPanel / GlassGroup (Liquid Glass, blur iOS o relleno + brillo)
      Controls.tsx              AppText, ft, botones, chips, cabeceras, skeleton, FlowRibbon…
      TabBar.tsx                GlassTabBar: Ahora · Sesiones · Análisis · Sistema · Ajustes (5 pestañas)
      MainShell.tsx             conmuta pestañas sin navegador de rutas (incluye SystemScreen); back Android vuelve a Ahora solo con el shell enfocado
    features/
      onboarding/               OnboardingScreen, ConnectionSheet (modal de conexión)
      home/                     HomeScreen, HomePanels, ElCauceChart, HomeSupport
      sessions/                 SessionsScreen, SessionRow, SessionDetailScreen,
                                PulsePanel, StepPulseChart, sessionsSupport
      insights/                 InsightsScreen, TideClock, InsightsHeatmap,
                                InsightsBudget, InsightsPanels, InsightsSupport
      system/                   SystemScreen, SystemSupport, __tests__/SystemSupport.test.ts
      settings/                 SettingsScreen
  assets/
    icon.svg · icon.png · splash-icon.png · favicon.png
    fonts/                      Figtree 400–900 + OFL
    demo/                       demo-today/7d/30d/all.json + demo-session-details.json
  app.json · eas.json · package.json · tsconfig.json · eslint.config.js · jest.setup.js
  README.md · PUBLISHED.md · AGENTS.md · docs/ARCHITECTURE.md
```

## Reglas comunes

- Color, tipografía y espaciado SIEMPRE desde `useTheme()` / `src/theme.ts`. Texto con `<AppText>` y `ft(...)` de `src/components/Controls.tsx`; superficies con `GlassPanel`/`Panel`.
- Textos de interfaz en español; formato de números, fechas, moneda y porcentajes con `src/format.ts` (`es-ES`, zona horaria del dispositivo).
- **Contratos compartidos** — `src/types.ts`, `src/theme.ts`, `src/useTheme.ts`, `src/data/api.ts`, `src/store/CauceProvider.tsx`, `src/format.ts`, `src/components/Controls.tsx` y `Glass.tsx`. Una feature NO los edita: si necesita cambios, los pide en su informe.
- Cada módulo toca únicamente sus propios archivos. Las pantallas consumen `useCauce()` y sus utilidades puras locales (`HomeSupport`, `sessionsSupport`, `InsightsSupport`, `SystemSupport`).
- Entrega verificada: `npm run typecheck` sin errores, `npm run lint` sin errores y `npm test` en verde.
- Accesibilidad: `accessibilityRole`/`accessibilityLabel`/`accessibilityState` en controles, textos de gráficos significativos, foco visible, y respeto a Reduce Motion.
- Nada de datos inventados: los nombres y cifras salen del bridge o de los fixtures demo (marcados como «Datos de ejemplo»). En vivo solo se leen snapshots agregados y metadatos de `GET /api/system` (host/VM, CPU, memoria, discos, red, puertos, servicios, nombre/PID/RSS de procesos y bridge); nunca prompts ni contenido de mensajes, ni entorno, argumentos, contenido de archivos o credenciales.

## Contrato de datos

- `src/types.ts` define `Snapshot` (`schemaVersion: 1`, `generatedAt`, `range`, `source`, `summary`, `deltas`, `series`, `hourly`, `weekly`, `heatmap`, `models`, `projects`, `tools`, `sessions`, `active`, `insights`, `limits?`) y `SessionDetail` (`session`, `prompts`, `steps`, `tools`). También `RangeKey` (`today | 7d | 30d | all`), `TabKey` (`home | sessions | insights | system | settings`), `AppearanceMode`, `ConnectionStatus`, `SessionStatus`, `Step`, `HealthResponse` y `RANGES`.
- Observabilidad de la VM: `SystemInfo` (`schemaVersion: 1`, `generatedAt`, `source`, `host`, `uptime`, `cpu`, `memory`, `storage`, `network`, `services`, `processes`, `bridge`) con sus submodelos `SystemHostInfo`, `SystemUptime`, `SystemCpuInfo`, `SystemMemoryInfo`, `SystemStorageInfo`/`SystemStorageItem`, `SystemNetworkInfo`/`SystemNetworkInterface`, `SystemServicesInfo`/`SystemServiceItem`, `SystemProcessesInfo`/`SystemProcessItem` y `SystemBridgeInfo`. El contrato completo está en `../docs/API.md` (`GET /api/system`): todas las secciones pueden degradar a `available: false` con valores neutros y nunca incluyen entorno, argumentos, contenido de archivos ni credenciales.
- `src/data/api.ts` rechaza respuestas que no validen `schemaVersion === 1` y las colecciones mínimas de un `Snapshot`; el detalle debe traer `session` y `steps` en array. `isSystemInfo` valida la estructura mínima de `/api/system` (`host.hostname`, `uptime.seconds`, `cpu.perCore`/`loadAverage`, `memory.available`, `storage.items`, `network`/`services`/`processes` y `bridge.pid`/`version`).
- Las métricas y su definición exacta están en `../docs/API.md` (raíz del repo). El bridge las calcula ya agregadas.

## Datos y fuentes

### Modo demo

- `src/data/demo.ts` importa los JSON de `assets/demo/` (copias de `fixtures/` generadas por `bridge/scripts/build-demo.mjs`): `demo-today.json`, `demo-7d.json`, `demo-30d.json`, `demo-all.json` y `demo-session-details.json`.
- `getDemoSnapshot(range)` y `getDemoDetail(id)` sirven los datos sin red. Los snapshots llevan `source.kind: 'demo'` y la UI muestra la etiqueta «Datos de ejemplo» / `DemoPill`.
- `getDemoSystemInfo()` sirve la VM sintética `t3-vm-demo` para la pestaña Sistema: `generatedAt` fijado al 25 dic 2026 12:00 UTC, uptime 13 días 7 h 42 min, 4 núcleos, 16 GB (17 179 869 184 bytes), disco `/`, interfaces `eth0` y `tailscale0`, servicios, top de procesos y bridge de ejemplo; `source.kind: 'system'`. En demo la pantalla la marca como «Datos de ejemplo».
- Los datos son sintéticos y deterministas; no leen la base de datos real.

### Modo live: bridge local

El bridge está en `../bridge` (Node ≥ 22.5, sin dependencias, `node:sqlite`). Se arranca con `cd bridge && npm start`; escucha por defecto en `0.0.0.0:8787`, abre OpenCode en solo lectura y sirve también la vista previa web en `/`. Variables: `CAUCE_PORT` (8787), `CAUCE_HOST`, `CAUCE_DB` (`~/.local/share/opencode/opencode.db`), `CAUCE_TZ` (por defecto la del servidor) y `CAUCE_TOKEN` (opcional: exige `Authorization: Bearer <token>` en `/api/*` salvo `/api/health`).

Endpoints que usa la app (`src/data/api.ts`):

| Método y ruta | Uso en la app | Timeout |
|---|---|---|
| `GET /api/health` | `fetchHealth`: comprobar conexión y `opencode.connected`; público | 10 s |
| `GET /api/snapshot?range=<today\|7d\|30d\|all>&tz=<IANA>&limit=200` | `fetchSnapshot`: snapshots por rango con zona horaria del dispositivo | 20 s |
| `GET /api/sessions/:id` | `fetchSessionDetail`: detalle de una sesión | 20 s |
| `GET /api/system` | `fetchSystemInfo`: estado del host/VM (bearer si hay token; `HEAD` no se usa; sin query) | 12 s |
| `GET /api/sessions?range=&tz=&limit=` | Alias de lista que sirve el bridge; la app no lo usa | — |

- El cliente añade `Accept: application/json` y `Authorization: Bearer <token>` solo si hay token. Valida y normaliza la URL base con `normalizeBaseUrl` (solo `http`/`https`, sin usuario/contraseña ni query/hash, añade `http://` si se omite, quita la barra final).
- `fetchSystemInfo` valida la respuesta con `isSystemInfo`; si el payload no cumple el contrato lanza «El bridge devolvió una respuesta inesperada.».
- Errores del bridge en español: `400` parámetros inválidos, `401` token incorrecto, `404` ruta/sesión no encontrada, `503` base de datos no disponible. La app traduce fallos de red/timeout a mensajes claros (`GENERIC_CONNECTION_ERROR`, etc.). `/api/health` responde `200` con `ok: false` y `error` si no puede leer OpenCode.
- **Conectividad desde el móvil:** misma Wi-Fi con `http://<IP-LAN-del-equipo>:8787` o, preferiblemente, **Tailscale** (IP/tailnet o `tailscale serve`), sin abrir puertos públicos. Si el bridge usa `CAUCE_TOKEN`, introdúcelo en la app (se guarda con `expo-secure-store` en iOS/Android; AsyncStorage solo en web).
- **Secretos:** nunca se commitean tokens ni `.env`; la configuración de la app se hace en la pantalla de conexión (no requiere `.env`). Variables del bridge en un `.env` local fuera de git, con `.env.example` como referencia.

## Store, conexión y polling (`CauceProvider`)

- Estado en React Context (`useCauce()` lanza error si se usa fuera del provider). Claves persistidas en AsyncStorage: `cauce.serverUrl`, `cauce.isDemo`, `cauce.hasOnboarded`, `cauce.insightsRange`, `cauce.monthlyGoal`, `cauce.appearance`, `cauce.refreshSeconds`, `cauce.hapticsEnabled`; el token va aparte en `cauce.bridgeToken` (`SecureStore` en nativo, AsyncStorage en web).
- Valores por defecto: tema `dark` (Marea), refresco 15 s, objetivo mensual 600 M (rango 100–3000 M en pasos de 100), rango de Análisis `7d`, háptica activada, primera vez en onboarding.
- **Hidratación:** lee las claves y el token; si ya hay onboarding y una URL live guardada entra directo en modo live y carga `today`, el rango de Análisis y `all`; si hay onboarding pero modo demo, carga los cuatro snapshots demo; si no, muestra onboarding.
- **`enterDemo()`:** limpia snapshots/detalles y `systemInfo`/`systemError`/`systemUpdatedAt`, cancela generaciones en curso, activa demo y persiste `isDemo=1`, `hasOnboarded=1`. La pestaña Sistema usa `getDemoSystemInfo()`.
- **`connectLive(url, token)`:** valida URL, llama a `/api/health` y luego a `/api/snapshot?range=today`; si todo va bien fija `online` con latencia, persiste URL/modo/token, entra en `main`, carga en segundo plano el rango de Análisis, `all` y `loadSystemInfo(true)`. Devuelve `null` o un mensaje de error en español para mostrarlo inline en `ConnectionSheet`.
- **`loadRange(range, force)`:** deduplica peticiones en curso con un `Set` y usa un contador `generation` para descartar respuestas viejas al cambiar de conexión/modo. En demo lee el JSON empaquetado; en live llama al bridge. Guarda `snapshots`, `loadingRanges`, `errors` por rango y `lastSyncAt`.
- **`loadSystemInfo(force = false)`:** expone `systemInfo`, `systemLoading`, `systemError`, `systemUpdatedAt`. En demo devuelve `getDemoSystemInfo()`; en live llama a `fetchSystemInfo(baseUrl, token)` y descarta respuestas de una generación anterior. Si falla, conserva el último `systemInfo`, guarda `systemError` y `systemLoading = false`; la pantalla muestra el error completo solo si no hay datos previos y, si los hay, un banner con reintento. `force=false` no recarga si ya hay `systemInfo`. Se invoca al hidratar en live, en `connectLive`, en `refreshAll` (live), al montar `SystemScreen` y desde el polling cuando `selectedTab === 'system'`; `enterDemo` y `resetToOnboarding` limpian su estado.
- **`pingLive(manual)`:** comprueba `/api/health`; en manual muestra `checking`/`offline`; en automático conserva `online` si ya lo estaba (no parpadea la UI).
- **`refreshAll()`:** recarga `today`, el rango activo de Análisis, `all` y el estado de Sistema, y comprueba salud (en live; en demo recarga los snapshots demo). Es lo que usan los `RefreshControl` y el botón de refrescar.
- **Polling:** solo en `main`, modo live y `refreshSeconds > 0`. Intervalo configurable 5/15/30 s o Manual (0), por defecto 15 s. Cada tick recarga `today`, el rango de Análisis y `all`, hace ping de salud y refresca `loadSystemInfo(true)` solo si la pestaña activa es Sistema. Se limpia al desmontar/cambiar de modo.
- **Detalles:** `loadDetail(id)` cachea por id en memoria (`details`/`detailErrors`), usa `getDemoDetail` o `fetchSessionDetail`; `findSession(id)` busca primero en detalles y luego en todos los snapshots.
- **Conexión:** `ConnectionStatus` = `unknown | checking | online (latencyMs) | offline (message) | demo`. Si falla una recarga en live se conservan los últimos datos y se muestra la franja «Sin conexión · últimos datos de hace …».
- **Ajustes:** tema (`system | dark | light`), objetivo mensual, refresco, háptica, búsqueda de sesiones (en memoria), pestaña activa, rango de Análisis. `resetToOnboarding()` borra datos en memoria y vuelve a la introducción conservando URL y token guardados. `showIntro()` vuelve a onboarding sin borrar datos.

## Gráficos, vidrio y Reduce Motion

- **Gráficos SVG (`react-native-svg`) + Reanimated 4:**
  - `ElCauceChart` (Ahora): 5 capas apiladas (caché, caché escrita, entrada, razonamiento, salida) con curvas monótonas (Fritsch–Carlson en `HomeSupport`), revelado animado, cuenta coral, bead pulsante y scrub con callout por hora; también soporta acciones de accesibilidad. `HomeSupport` concentra geometría, paths, estadísticas y gradientes.
  - `TideClock` (Análisis): reloj de 24 horas con 24 radios, hora pico, franja activa y selección por arrastre; cambia con el rango.
  - `InsightsHeatmap`: mapa de calor 7 × 24 con rampa teal → aqua → amber → coral y selección por celda.
  - `StepPulseChart` + `PulsePanel` (detalle): barras por paso, arrastre para seleccionar y callout compartido con la cronología; la selección se refleja en ambas.
  - `InsightsBudget`: «Marea del mes», tubería de llenado con objetivo editable en Ajustes y proyección de ritmo.
  - `FlowRibbon`: corriente decorativa de onboarding/estados vacíos.
  - Los `PanResponder` de los gráficos (`ElCauceChart`, `TideClock`, `InsightsHeatmap`, `StepPulseChart`) ceden la terminación al `ScrollView` vertical (`onPanResponderTerminationRequest: () => true`) para permitir desplazarse aunque el gesto empiece sobre el gráfico.
- **Vidrio:** `Glass.tsx` decide `LIQUID_GLASS` una vez (solo iOS con `isLiquidGlassAvailable()`). En iOS 26+ usa `GlassView`/`GlassContainer` de `expo-glass-effect`; en iOS anterior usa `BlurView` de `expo-blur`; en **Android no hay blur nativo** (`expo-blur` necesita un `blurTarget`/`BlurTargetView`) y tanto Android como web usan relleno translúcido + brillo especular + borde. Las hojas modales usan `opaqueFallback` para que el texto de debajo no se transparente.
- **Reduce Motion:** `useReducedMotion()` de Reanimated se consulta en `OceanBackground`, `TabBar`, `OnboardingScreen`, `ConnectionSheet`, `HomeScreen`/`ElCauceChart`, `InsightsScreen`/`TideClock`/`InsightsHeatmap`, `PulsePanel`, `SystemScreen` y `FlowRibbon`/`PulseDot`. Con Reduce Motion activo se cancelan derivas, pulsos y cuentas; las transiciones de entrada (`EnteringSection` de Sistema) se omiten y los gráficos se muestran estáticos.
- **Háptica:** `haptics.ts` envuelve `expo-haptics` (selección, light, success, warning, error) y es no-op en web o cuando el usuario la desactiva en Ajustes.

## Pantallas y features

- **Onboarding** (`features/onboarding`): corriente animada, titular, privacidad («Tus datos nunca salen de tu red»), acciones demo/conectar y `ConnectionSheet` con validación inline, error accesible (`alert` + `liveRegion`) y token opcional.
- **Ahora** (`features/home`): cabecera con fecha y refresco, El Cauce, signos vitales (caché, TTFT, salida, coste, herramientas), Ahora mismo, Corrientes, Últimas sesiones, pie de sincronización y franja offline. Pull-to-refresh.
- **Sesiones** (`features/sessions`): cabecera fija con búsqueda sin acentos (título, modelo, proyecto, agente), filtros por alcance (Todas/Principales/Subagentes) y modelo, agrupación Hoy/Ayer/Esta semana/Anteriores, estados vacío/sin conexión, skeleton y pull-to-refresh. `SessionRow` memoizado.
- **Sesión** (`/session/[id]`): cabecera con volver (usa `router.back()` o `replace('/')`), hero con estado/modelo/coste/caché, composición de tokens, hechos rápidos, Pulso de la sesión, herramientas y cronología completa; carga/error/skeleton propios. El `BackHandler` de Android vive en `MainShell` con `useFocusEffect`, así que solo intercepta el botón atrás cuando el shell principal está enfocado y no interfiere con la ruta de detalle.
- **Análisis** (`features/insights`): selector de rango, Reloj de marea, Lecturas, Mapa de calor 7×24, Eficiencia, Actividad, Marea del mes (objetivo en Ajustes), Cartera de modelos, Herramientas y Proyectos; estados vacío/sin actividad y skeleton.
- **Sistema** (`features/system`): quinta pestaña (`TabKey` `'system'`, icono `server`). `SystemScreen.tsx` muestra hero de uptime en días + fecha de arranque + aviso «Reinicio pendiente», Host (nombre, distro, kernel, arquitectura, hardware, zona horaria), CPU y carga (uso muestreado, por núcleo hasta 16 con aviso de núcleos restantes, load 1/5/15, frecuencia y temperatura), Memoria/Swap, Almacenamiento, Red y puertos, Servicios (running/failed y lista), Procesos (top 5) y Bridge (PID, versión, Node, uptime, RSS, token, servidor en live). Incluye pull-to-refresh, skeletons, error con reintento, banner si falla una actualización con datos previos, `EnteringSection` desactivado con Reduce Motion, tema Marea/Amanecer y testIDs (`system-screen`, `system-uptime`, `system-cpu`, `system-memory`, `system-storage`, `system-network`, `system-services`, `system-processes`, `system-bridge`, `system-error`, `system-retry`, …). `SystemSupport.ts` concentra los formateadores puros (uptime, bytes, porcentajes, fecha de arranque, servicios, puertos, tonos) y sus tests.
- **Ajustes** (`features/settings`): estado de conexión, servidor, interruptor de modo demo, frecuencia de actualización (la nota indica que en vivo refresca Ahora, Análisis y Sistema), comprobar/editar conexión, objetivo mensual, tema (Sistema/Marea/Amanecer), háptica, nota de Reduce Motion, privacidad, enlace al repositorio, «Ver la introducción» y reset con confirmación nativa (`Alert`).

## Accesibilidad

- Roles semánticos (`header`, `button`, `tab`, `link`, `alert`, `image`, `progressbar` en los medidores de Sistema) y etiquetas en español en controles, pestañas, gráficos y estados. `accessibilityState` (`selected`, `busy`, `disabled`) y `accessibilityLiveRegion="polite"` en errores.
- Objetivos táctiles cómodos, `hitSlop` en iconos pequeños, textos con `numberOfLines`/`adjustsFontSizeToFit` para cifras largas, contraste cuidado en ambas paletas (Amanecer no es una inversión automática).
- Reduce Motion respetado en todas las animaciones ambientales/pulso/cuenta; los gráficos siguen siendo legibles y estáticos.
- En web (React Native Web) se elimina el anillo de foco nativo del campo de búsqueda y se muestra foco en el borde del contenedor.

## Tests y verificación

- Jest con preset `jest-expo`, `setupFiles: jest.setup.js` (mock de AsyncStorage) y `moduleNameMapper` `^@/(.*)$ → <rootDir>/src/$1`; ignora `node_modules/` y `dist/`. Suites actuales (7): `src/features/system/__tests__/SystemSupport.test.ts` (27), `src/data/__tests__/api.test.ts` (16), `src/data/__tests__/demo.test.ts` (7), `src/features/sessions/__tests__/sessionsSupport.test.ts` (24), `src/features/home/__tests__/homeSupport.test.ts` (14), `src/features/insights/__tests__/insightsSupport.test.ts` (12) y `src/__tests__/format.test.ts` (20).
- Comandos: `npm test` (Jest; `npm test -- --runInBand` en CI), `npm run typecheck` (`tsc --noEmit`), `npm run lint` (`expo lint`), `npx expo-doctor`, `npm run export:web` (export estático a `dist/`). El QA visual se hace con Playwright sobre React Native Web a 390 × 844.
- Estado verificado del árbol: `npm test -- --runInBand` → **7 suites, 120 tests en verde**; `npm run lint` → 0 errores, 0 avisos; `npm run typecheck` → 0 errores; `npx expo-doctor` → **20/20**; `npm run export:web` → OK; QA Playwright documentada: ronda previa demo (25/25) y live contra el bridge real (9/9), y ronda Sistema **9/9** sobre el build web Expo (Sistema demo con 13 días y 5 pestañas caben; live real por Tailscale con `t3-vm`, Ubuntu 24.04.5, 6 días, `tailscale0`, `cauce-bridge`, aviso «Reinicio pendiente» y refresco; sin overflow ni errores de consola). Capturas de Sistema en `../docs/screenshots/system/`. Publicación por EAS Update en rama/canal `expo-go` (runtime `exposdk:58.0.0`, Android + iOS). La app nativa iOS (`ios/`) suma la misma pestaña Sistema y solo tiene validación estática (49 archivos Swift, 0 errores de sintaxis; pbxproj OK) sin Xcode. No hay iPhone ni Android físico en este entorno: Liquid Glass nativo, vidrio de Android (relleno translúcido + brillo, sin blur nativo), háptica y gestos solo se confirman abriendo la app en Expo Go.
- Al añadir pruebas, colócalas junto al módulo o en `src/**/__tests__/` y evita duplicar el contrato del bridge: usa los fixtures de `assets/demo/`. `format.ts` mantiene `fmtDayAndTime` segura ante cambios de horario (DST) usando claves de día por zona horaria.

## Publicación (EAS Update, rama `expo-go`)

- **Norma de la cuenta:** la app Expo se publica **solo con EAS Update** en la rama/canal `expo-go`, para abrirla en **Expo Go**. No se usa GitHub Pages para esta app; la web de GitHub Pages del repo (`web/`) es solo la prueba de diseño independiente.
- Proyecto EAS: `@arroyo46s-team/cauce`, projectId `faa91577-9e94-4635-a62d-fafd197875e4`; dashboard `https://expo.dev/accounts/arroyo46s-team/projects/cauce`. El canal `expo-go` de EAS existe y apunta a la rama `expo-go`; la última actualización publicada (rama `expo-go`, runtime `exposdk:58.0.0`, plataformas Android + iOS) se publicó el **25 dic 2026, 17:11:36 UTC** desde el árbol limpio del commit `52c09ca0a303a6b580a488ce75c6d3c675b1b39b`: grupo `7c58cd21-98c4-4ea6-ae54-68be6ef7d2c6`, iOS `01a2ae2f-c65e-7ec2-9a22-d6d31c2fab1f`, Android `01a2ae2f-c65e-7866-a416-36e0b739578e`, mensaje «Cauce: observabilidad de tu VM — uptime, CPU, memoria, discos, red, servicios», 49/52 assets en los manifests, canal **Active**. El enlace permanente (sin cambios) y el QR están en [`PUBLISHED.md`](../PUBLISHED.md).
- `app.json` declara `owner: arroyo46s-team`, `runtimeVersion: "exposdk:58.0.0"` (explícito para Expo Go SDK 58; no `policy: appVersion`), `updates.url: https://u.expo.dev/faa91577-9e94-4635-a62d-fafd197875e4` y `extra.eas.projectId`; `expo-updates ~58.0.25` está instalado. `eas.json` replica a los repos hermanos: `development` (developmentClient, internal, canal development), `preview` (internal, APK, environment/channel preview) y `production` (autoIncrement, environment/channel production).
- Publicar una actualización (desde el árbol limpio del commit que se quiera publicar): `cd expo && CI=1 eas update --branch expo-go --environment production --platform all --message "…"` (lo ejecuta el hub/owner con sesión de Expo o `EXPO_TOKEN` en el entorno; nunca se guarda el token en el repo). El enlace permanente, el QR y la evidencia de manifests/bundles iOS y Android se recogen en [`PUBLISHED.md`](../PUBLISHED.md) y se enlazan desde el README raíz. Antes de publicar, en la ronda Sistema: `npm run typecheck` → 0 errores, `npm run lint` → 0 errores/0 avisos, `npm test -- --runInBand` → 7 suites/120 tests, `npx expo-doctor` → 20/20 y `npm run export:web` → OK.
- `npm run tunnel` (`expo start --tunnel ngrok`) es solo un túnel temporal de desarrollo local mientras Metro siga encendido; no es publicación ni genera enlace permanente.
- No hay `ios/` ni `android/` en el repo (Continuous Native Generation). Para tiendas haría falta EAS Build; para Expo Go no es necesario.
