# AGENTS.md — Cauce (Expo / React Native)

App móvil Expo (iOS + Android, Expo Go). Prioriza patrones mobile-first, rendimiento y compatibilidad multiplataforma. Los textos de interfaz y la documentación van en español.

## Expo cambia — no confíes en tu memoria

Expo publica cambios de ruptura en cada SDK. Antes de tocar APIs de Expo, EAS o React Native:

1. Lee la versión mayor de `expo` en `package.json` (hoy SDK **58**).
2. Consulta la documentación versionada: `https://docs.expo.dev/versions/v58.0.0/`.
3. Para el resto, parte de `https://docs.expo.dev/llms.txt` (índice con correcciones a errores habituales) y sigue el enlace a la página concreta; no respondas de memoria.

## Comandos

El proyecto usa npm (`package-lock.json`), no bun.

```bash
npx expo install <package>  # SIEMPRE en vez de npm install: resuelve versiones compatibles con el SDK
npm run start               # expo start (LAN)
npm run tunnel              # túnel ngrok temporal SOLO para desarrollo local
npm run lint                # expo lint
npm run typecheck           # tsc --noEmit
npm test                    # Jest (jest-expo)
npx expo-doctor             # diagnostica dependencias y configuración
npx expo install --fix      # corrige versiones incompatibles
```

Antes de dar una tarea por terminada: `npm run typecheck`, `npm run lint` y `npm test` en verde (y `npx expo-doctor` si cambias dependencias o configuración).

## Navegación y rutas

- Usa **Expo Router** para toda la navegación. En Cauce las rutas viven en `app/` (raíz de `expo/`, no en `src/app/`): cada archivo ahí es una pantalla y `_layout.tsx` define el navegador (`Stack` raíz).
- Mantén fuera de `app/` el código que no sea ruta (componentes, hooks, lógica) en `src/`.
- Importa `Stack`, `Link`, `router`, `useRouter` y `useLocalSearchParams` desde `expo-router`.
- Las pestañas principales (Ahora, Sesiones, Análisis, Sistema y Ajustes; **5 pestañas**) son estado interno de `MainShell` y `CauceProvider`; el detalle de sesión es una ruta propia (`/session/[id]`).
- Docs: `https://docs.expo.dev/router/introduction.md`.

## Publicación con EAS

- **Norma de la cuenta para apps Expo:** se publica **solo con EAS Update** a la rama/canal `expo-go`, abierta desde **Expo Go**. Proyecto `@arroyo46s-team/cauce` (projectId `faa91577-9e94-4635-a62d-fafd197875e4`), dashboard `https://expo.dev/accounts/arroyo46s-team/projects/cauce`. El canal `expo-go` de EAS existe y apunta a la rama `expo-go` (**Active**); la última actualización publicada (25 dic 2026, 17:11:36 UTC, runtime `exposdk:58.0.0`, Android + iOS) se hizo desde el commit limpio `52c09ca0a303a6b580a488ce75c6d3c675b1b39b`: grupo `7c58cd21-98c4-4ea6-ae54-68be6ef7d2c6`, iOS `01a2ae2f-c65e-7ec2-9a22-d6d31c2fab1f`, Android `01a2ae2f-c65e-7866-a416-36e0b739578e`, mensaje «Cauce: observabilidad de tu VM — uptime, CPU, memoria, discos, red, servicios», 49/52 assets; se abre desde Expo Go.
- **No se publica la app Expo en GitHub Pages.** La web de GitHub Pages del repo es solo la prueba de diseño independiente (`web/`), no esta app.
- `app.json` ya declara `owner: arroyo46s-team`, `runtimeVersion: "exposdk:58.0.0"` (explícito: Expo Go SDK 58 necesita ese runtime, no `policy: appVersion`), `updates.url: https://u.expo.dev/faa91577-9e94-4635-a62d-fafd197875e4` y `extra.eas.projectId`; `expo-updates` está instalado. `eas.json` replica los perfiles de los repos hermanos (`development`, `preview`, `production` con `environment: production`).
- `npm run tunnel` (ngrok) es solo una ayuda temporal de desarrollo; nunca es el mecanismo de publicación ni debe sustituir al enlace permanente de EAS Update.
- No ejecutes comandos de publicación (`eas update`, `eas build`, `eas submit`) salvo que la tarea lo pida explícitamente. El enlace permanente y el QR viven en `PUBLISHED.md`.

## Reglas del proyecto

- Si no existen `ios/` y `android/`, no los crees ni edites a mano (Continuous Native Generation). Configura el comportamiento nativo en `app.json` y config plugins. Aquí no hay código nativo propio: todo lo que usa la app está incluido en Expo Go SDK 58.
- Usa `npx expo install` para añadir dependencias; prefiere módulos oficiales de Expo a librerías de terceros. Consulta `https://docs.expo.dev/versions/latest/index.md`.
- **Contratos compartidos** (no los edites desde una feature o pantalla; si necesitas un cambio, pídelo en tu informe):
  - `src/types.ts` — contrato de datos (Snapshot, SessionDetail, etc.; `schemaVersion: 1`).
  - `src/theme.ts` y `src/useTheme.ts` — paletas Marea/Amanecer, tipografía, espaciado, iconos y colores de datos.
  - `src/data/api.ts` — cliente HTTP del bridge (`/api/health`, `/api/snapshot`, `/api/sessions/:id`, `/api/system`; `fetchSystemInfo`/`isSystemInfo`) y validación de URL.
  - `src/store/CauceProvider.tsx` — estado global, hidratación, polling, conexión y acciones; incluye `systemInfo`, `systemLoading`, `systemError`, `systemUpdatedAt` y `loadSystemInfo(force?)`.
  - `src/components/Controls.tsx` y `src/components/Glass.tsx` — primitivas de UI y vidrio.
  - `src/format.ts` — formato es-ES y lógica de fechas/objetivo mensual.
- **Sistema / VM:** la pantalla es `src/features/system/SystemScreen.tsx` con helpers puros en `SystemSupport.ts`; consume `GET /api/system` a través del provider (`loadSystemInfo`), nunca con `fetch` directo. En demo usa `getDemoSystemInfo()` (VM sintética `t3-vm-demo`, marcada como «Datos de ejemplo»); en live el polling solo refresca Sistema cuando esa pestaña está activa, valida con `isSystemInfo` y conserva los últimos datos si falla (error/reintento).
- Cada módulo toca únicamente sus propios archivos. No cambies `app.json`, `eas.json`, `package.json` ni configuración de EAS sin coordinarlo.
- **Tema y UI:** color y tipografía siempre desde `useTheme()` / `@/theme`; texto con `AppText` y `ft(...)`, superficies con `GlassPanel`/`Panel`. No uses las paletas estáticas directamente en pantallas.
- **Accesibilidad:** `accessibilityRole`, `accessibilityLabel` y estados en controles; áreas táctiles cómodas; respeta **Reduce Motion** (`useReducedMotion`) deteniendo animaciones ambientales, pulsos, cuentas y dejando los gráficos estáticos. Comprueba también contraste en Marea y Amanecer.
- **Datos y privacidad:** nunca inventes métricas ni datos. El modo demo usa fixtures sintéticos marcados como «Datos de ejemplo». En vivo, la app solo consume agregados del bridge local y metadatos de `GET /api/system` (host/VM, CPU, memoria, discos, red sin loopback/virtuales, puertos, servicios, nombre/PID/RSS de procesos y bridge); nunca prompts ni contenido de mensajes, ni variables de entorno, argumentos, contenido de archivos o credenciales. El bridge abre `opencode.db` en solo lectura.
- **Red y secretos:** el bridge es local (`cd bridge && npm start`), sin exposición pública. Para datos reales desde el móvil usa la IP LAN o **Tailscale** (norma de la cuenta: preferir Tailscale antes que abrir puertos públicos). `CAUCE_TOKEN` es opcional y viaja como `Authorization: Bearer`; el token se guarda con `expo-secure-store` en nativo (AsyncStorage en web). Nunca leas, imprimas ni commitees tokens ni `.env`; los secretos y `.env` quedan fuera del repo.
- **Idioma:** toda la interfaz y la documentación en español. No añadas copy en inglés visible al usuario.

## Arquitectura y verificación

- Lee `README.md` para uso y `docs/ARCHITECTURE.md` para stack, mapa de carpetas, contratos de datos, store/polling, gráficos, accesibilidad, publicaciones y tests.
- Tests con Jest (`jest-expo`), configuración en `package.json` y `jest.setup.js` (mock de AsyncStorage); mapper `@/` → `src/` en Jest, aunque el código usa imports relativos. Añade pruebas junto al código o en `src/**/__tests__/`. Estado verificado: **7 suites / 120 tests** (SystemSupport 27 + data 23 + Sessions 24 + Home 14 + Insights 12 + format 20), `tsc --noEmit` 0 errores, `expo lint` 0 errores/0 avisos, `expo-doctor` 20/20 y `expo export --platform web` OK.
- Entrega verificada: `npm run typecheck` sin errores, `npm run lint` sin errores y `npm test` en verde. Si algo no se ha podido ejecutar o probar (p. ej. un iPhone físico, o la app nativa iOS sin Xcode), dilo explícitamente.
