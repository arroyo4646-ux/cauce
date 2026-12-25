<img src="assets/icon.svg" width="64" height="64" alt="">

# Cauce

App **Expo Go** (iOS + Android, sin Mac) para mirar correr tu OpenCode y tu VM: un observatorio de marea de cada token, caché, sesión, modelo y del estado de la máquina donde corre el bridge. Usa el mismo contrato de datos, los mismos snapshots demo y el mismo lenguaje visual que la app nativa SwiftUI y la vista previa web, con vidrio adaptado a cada plataforma y **5 pestañas** (Ahora, Sesiones, Análisis, Sistema y Ajustes):

- **iOS 26+**: Liquid Glass nativo con `expo-glass-effect` (`GlassView`, `GlassContainer`).
- **iOS anterior**: blur nativo con `expo-blur` + relleno translúcido + brillo especular.
- **Android y web**: sin blur nativo (en Android `expo-blur` necesita `blurTarget`); relleno translúcido + brillo especular y bordes de cristal.
- **Gráficos**: SVG (`react-native-svg`) + Reanimated 4 (El Cauce, cuenta de cristal, reloj de marea, pulso por paso, mapa de calor, marea del mes).
- **Fuentes**: Figtree autoalojada (400–900) vía `expo-font`.
- **Sin código nativo propio**: todo lo que usa la app está incluido en Expo Go SDK 58; no hace falta development build.

## Cómo funciona

1. Al abrir eliges **Explorar con datos de ejemplo** (sin red) o **Conectar mi OpenCode** (URL del bridge local y token opcional si usas `CAUCE_TOKEN`).
2. En **Ahora** ves El Cauce (5 capas de tokens con arrastre y callout), signos vitales, Ahora mismo, Corrientes y Últimas sesiones. En modo demo todo va etiquetado como «Datos de ejemplo».
3. En **Sesiones** buscas sin acentos (título, modelo, proyecto o agente), filtras por alcance (Todas / Principales / Subagentes) y modelo, y abres una sesión en su ruta propia.
4. En la **Sesión** ves composición de tokens, hechos rápidos, Pulso de la sesión interactivo, herramientas y cronología completa por pasos.
5. En **Análisis** cambias entre Hoy / 7 días / 30 días / Todo y consultas Reloj de marea, Lecturas, Mapa de calor 7×24, Eficiencia, Actividad, Marea del mes, Cartera de modelos, Herramientas y Proyectos.
6. En **Sistema** ves la salud de la VM/host donde corre el bridge: uptime en días con fecha de arranque y aviso de reinicio pendiente, host/distro/kernel/hardware, CPU y carga (por núcleo, 1/5/15 min), memoria/swap, almacenamiento, red y puertos a la escucha, servicios systemd, top de procesos y estado del bridge. En demo es la VM sintética `t3-vm-demo` (**13 días 7 h 42 min, 4 núcleos, 16 GB**) marcada como «Datos de ejemplo»; en vivo consulta `GET /api/system` con bearer y conserva los últimos datos si falla, con error/reintento. Pull-to-refresh y respeto a Reduce Motion.
7. En **Ajustes** gestionas la conexión, el modo demo, la frecuencia de actualización (5/15/30 s o manual), el objetivo mensual de tokens, el tema (Marea / Amanecer / Sistema), la háptica, la privacidad y el reinicio de la introducción.

## Pantallas

- **Inicio (onboarding)**: corriente animada, titular, privacidad y hoja de conexión con validación de URL y error inline.
- **Ahora**: El Cauce, signos vitales, Ahora mismo, Corrientes, Últimas sesiones y pie de actualización; pull-to-refresh.
- **Sesiones**: cabecera fija con búsqueda, filtros y grupos Hoy / Ayer / Esta semana / Anteriores; estados vacío y sin conexión.
- **Sesión**: detalle en ruta propia con hero, composición, hechos rápidos, pulso, herramientas y cronología.
- **Análisis**: rangos, Reloj de marea, Lecturas, mapa de calor, ledgers de Eficiencia y Actividad, Marea del mes, modelos, herramientas y proyectos.
- **Sistema**: hero de uptime en días, host, CPU y carga, memoria/swap, almacenamiento, red, servicios, procesos y bridge; pull-to-refresh, estados de carga/error con reintento y tema Marea/Amanecer.
- **Ajustes**: conexión, objetivo, tema, háptica, privacidad, introducción y reset con confirmación nativa.

## Publicación

La app Expo se publica **solo con EAS Update** en la rama/canal `expo-go` (runtime `exposdk:58.0.0`, Android + iOS), para abrirla en **Expo Go**. Proyecto `@arroyo46s-team/cauce` (team `arroyo46s-team`): dashboard y actualizaciones en <https://expo.dev/accounts/arroyo46s-team/projects/cauce>. El enlace permanente, el QR y los detalles de la actualización publicada están en [`PUBLISHED.md`](./PUBLISHED.md).

- **Enlace permanente (sin cambios):** `exp://u.expo.dev/faa91577-9e94-4635-a62d-fafd197875e4?runtime-version=exposdk%3A58.0.0&channel-name=expo-go`
- **Última publicación (25 dic 2026, 17:11:36 UTC):** grupo `7c58cd21-98c4-4ea6-ae54-68be6ef7d2c6` · iOS `01a2ae2f-c65e-7ec2-9a22-d6d31c2fab1f` · Android `01a2ae2f-c65e-7866-a416-36e0b739578e` · commit limpio `52c09ca0a303a6b580a488ce75c6d3c675b1b39b` · mensaje «Cauce: observabilidad de tu VM — uptime, CPU, memoria, discos, red, servicios» · rama/canal `expo-go` **Active** · runtime `exposdk:58.0.0` · 49/52 assets · manifests HTTPS HTTP 200 `multipart/mixed` · bundles 4,3 MB. Evidencia completa en [`PUBLISHED.md`](./PUBLISHED.md).

**No se publica la app Expo en GitHub Pages.** La web de GitHub Pages del repositorio es solo la prueba de diseño independiente (`web/`), no esta app.

## Desarrollo

- Requisitos: **Node 20+** y npm; la app **Expo Go** en iPhone o Android (no hace falta Mac). Para datos reales, el bridge local necesita **Node ≥ 22.5**.
- `npm install` y `npm run start` (LAN); escanea el QR con la cámara del iPhone o desde **Expo Go → Scan QR code**.
- `npm run tunnel` (`expo start --tunnel ngrok`) es solo para desarrollo local cuando el móvil no está en la misma red: es un túnel temporal mientras Metro siga encendido y **no** es publicación.
- `npm test` (Jest con `jest-expo`), `npm run typecheck` (`tsc --noEmit`), `npm run lint` (`expo lint`) y `npx expo-doctor` (dependencias y configuración).
- `npm run web` abre la vista previa en navegador; `npm run export:web` genera el export estático en `dist/`.
- **Conectar el bridge:** en otra terminal, `cd ../bridge && npm start` (escucha en `0.0.0.0:8787`, solo lectura sobre OpenCode). En la app pulsa **Conectar mi OpenCode** o **Ajustes → Editar conexión** e introduce `http://<IP-LAN-del-equipo>:8787` y el token si arrancaste el bridge con `CAUCE_TOKEN=mi-secreto npm start`. El móvil debe estar en la misma red que el equipo o conectado por **Tailscale** (recomendado frente a abrir puertos públicos). El token se guarda con `expo-secure-store` en nativo (AsyncStorage solo en web); el resto de preferencias, con AsyncStorage.
- No hace falta `.env`: la configuración (URL, token, tema, objetivo…) se hace dentro de la app. Los secretos nunca se commitean; `.env` y `.env.*` están ignorados (salvo `.env.example`). Si usas variables del bridge, guárdalas en un `.env` local.
- Arquitectura y reglas: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) · [`AGENTS.md`](AGENTS.md).

## Privacidad

- El bridge abre la base de datos de OpenCode V2 en modo **solo lectura** y nunca escribe en ella.
- En modo live solo se leen snapshots agregados y metadatos de sesión; nunca prompts, contenido de mensajes, razonamiento, archivos ni credenciales.
- La pestaña Sistema consume `GET /api/system` (con bearer si el bridge usa `CAUCE_TOKEN`): metadatos del host/VM (host, CPU, memoria, discos, red sin loopback/virtuales, puertos, servicios, nombre/PID/RSS de procesos y bridge); nunca variables de entorno, líneas de comandos, argumentos, contenido de archivos ni credenciales.
- Los datos viajan solo por tu red local o tu tailnet de Tailscale. Los datos demo son sintéticos y están marcados como «Datos de ejemplo».
- Reduce Motion del sistema detiene las animaciones ambientales, los pulsos y las cuentas; los gráficos se muestran estáticos.

## Stack

Expo SDK 58 · Expo Router 58 · React Native 0.88 · TypeScript estricto · React Context + AsyncStorage + expo-secure-store · react-native-reanimated 4 · react-native-svg · expo-blur · expo-glass-effect · expo-linear-gradient · expo-haptics · Figtree · Jest (`jest-expo`) · ESLint (`expo lint`).

## Estado

- `npm test -- --runInBand`: **7 suites, 120 tests en verde** (Jest con `jest-expo`: SystemSupport 27, data 23, Sessions 24, Home 14, Insights 12, format 20). `npm run typecheck` (`tsc --noEmit`): 0 errores. `npm run lint` (`expo lint`): 0 errores y 0 avisos. `npx expo-doctor`: **20/20**. `expo export --platform web`: OK.
- QA con Playwright sobre React Native Web a 390 × 844: ronda previa 25/25 en demo y 9/9 en live; ronda Sistema **9/9** sobre el build web Expo (Sistema demo con 13 días y 5 pestañas caben; live contra el bridge real por Tailscale mostrando `t3-vm`, Ubuntu 24.04.5, 6 días, `tailscale0`, `cauce-bridge` y aviso «Reinicio pendiente»; refresco; sin overflow ni errores de consola). Capturas en [`../docs/screenshots/system/`](../docs/screenshots/system/).
- Publicación por **EAS Update** en la rama/canal `expo-go` (runtime `exposdk:58.0.0`, Android + iOS): última publicación del 25 dic 2026 a las 17:11:36 UTC desde el commit limpio `52c09ca0a303a6b580a488ce75c6d3c675b1b39b`, grupo `7c58cd21-98c4-4ea6-ae54-68be6ef7d2c6`, iOS `01a2ae2f-c65e-7ec2-9a22-d6d31c2fab1f`, Android `01a2ae2f-c65e-7866-a416-36e0b739578e`; enlace permanente y QR en [`PUBLISHED.md`](./PUBLISHED.md), con la evidencia de manifests/bundles iOS y Android.
- **No se ha probado en un iPhone ni Android físico desde este entorno**: la ruta Liquid Glass nativa (`expo-glass-effect`), el vidrio de Android (relleno translúcido + brillo, sin blur nativo), la háptica y los gestos solo se validan al abrir la app en Expo Go.
- La app nativa iOS (`ios/`) suma la misma pestaña Sistema; su validación en esta ronda es estática (49 archivos Swift, 0 errores de sintaxis; `validate-pbxproj` OK) y **no se ha compilado ni probado en dispositivo** sin Xcode.

## Estructura

```text
expo/
├── app/                         _layout.tsx (Stack), index.tsx, session/[id].tsx
├── src/
│   ├── types.ts · format.ts · theme.ts · useTheme.ts · haptics.ts
│   ├── data/                    api.ts (bridge HTTP e /api/system), demo.ts (fixtures y VM demo)
│   ├── store/CauceProvider.tsx  estado, snapshots, systemInfo, polling, conexión, acciones
│   ├── components/              Background, Glass, Controls, TabBar, MainShell
│   └── features/                onboarding, home, sessions, insights, system, settings
├── assets/                      icono, fuentes Figtree, demo JSON
├── docs/ARCHITECTURE.md · AGENTS.md
├── app.json · eas.json · package.json · tsconfig.json
└── README.md · PUBLISHED.md
```

Created in [T3 Code](https://t3.codes).
