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
- Las pestañas principales (Ahora, Sesiones, Análisis, Ajustes) son estado interno de `MainShell` y `CauceProvider`; el detalle de sesión es una ruta propia (`/session/[id]`).
- Docs: `https://docs.expo.dev/router/introduction.md`.

## Publicación con EAS

- **Norma de la cuenta para apps Expo:** se publica **solo con EAS Update** a la rama/canal `expo-go`, abierta desde **Expo Go**. Proyecto `@arroyo46s-team/cauce` (projectId `faa91577-9e94-4635-a62d-fafd197875e4`), dashboard `https://expo.dev/accounts/arroyo46s-team/projects/cauce`. El canal `expo-go` de EAS existe y apunta a la rama `expo-go`; la actualización publicada (runtime `exposdk:58.0.0`, Android + iOS) se abre desde Expo Go.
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
  - `src/data/api.ts` — cliente HTTP del bridge y validación de URL.
  - `src/store/CauceProvider.tsx` — estado global, hidratación, polling, conexión y acciones.
  - `src/components/Controls.tsx` y `src/components/Glass.tsx` — primitivas de UI y vidrio.
  - `src/format.ts` — formato es-ES y lógica de fechas/objetivo mensual.
- Cada módulo toca únicamente sus propios archivos. No cambies `app.json`, `eas.json`, `package.json` ni configuración de EAS sin coordinarlo.
- **Tema y UI:** color y tipografía siempre desde `useTheme()` / `@/theme`; texto con `AppText` y `ft(...)`, superficies con `GlassPanel`/`Panel`. No uses las paletas estáticas directamente en pantallas.
- **Accesibilidad:** `accessibilityRole`, `accessibilityLabel` y estados en controles; áreas táctiles cómodas; respeta **Reduce Motion** (`useReducedMotion`) deteniendo animaciones ambientales, pulsos, cuentas y dejando los gráficos estáticos. Comprueba también contraste en Marea y Amanecer.
- **Datos y privacidad:** nunca inventes métricas ni datos. El modo demo usa fixtures sintéticos marcados como «Datos de ejemplo». En vivo, la app solo consume agregados del bridge local; nunca prompts ni contenido de mensajes. El bridge abre `opencode.db` en solo lectura.
- **Red y secretos:** el bridge es local (`cd bridge && npm start`), sin exposición pública. Para datos reales desde el móvil usa la IP LAN o **Tailscale** (norma de la cuenta: preferir Tailscale antes que abrir puertos públicos). `CAUCE_TOKEN` es opcional y viaja como `Authorization: Bearer`; el token se guarda con `expo-secure-store` en nativo (AsyncStorage en web). Nunca leas, imprimas ni commitees tokens ni `.env`; los secretos y `.env` quedan fuera del repo.
- **Idioma:** toda la interfaz y la documentación en español. No añadas copy en inglés visible al usuario.

## Arquitectura y verificación

- Lee `README.md` para uso y `docs/ARCHITECTURE.md` para stack, mapa de carpetas, contratos de datos, store/polling, gráficos, accesibilidad, publicaciones y tests.
- Tests con Jest (`jest-expo`), configuración en `package.json` y `jest.setup.js` (mock de AsyncStorage); mapper `@/` → `src/` en Jest, aunque el código usa imports relativos. Añade pruebas junto al código o en `src/**/__tests__/`.
- Entrega verificada: `npm run typecheck` sin errores, `npm run lint` sin errores y `npm test` en verde. Si algo no se ha podido ejecutar o probar (p. ej. un iPhone físico), dilo explícitamente.
