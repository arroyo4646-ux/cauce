# Publicación Expo Go — EAS Update (24 dic 2026)

Cauce está publicada de forma **permanente** con **EAS Update** para abrirla en **Expo Go** (iOS + Android), siguiendo la norma de los otros repos Expo de la cuenta (`moodfood`, `appukis`): rama/canal `expo-go`, team `arroyo46s-team`, runtime `exposdk:58.0.0` (SDK 58). **No** se usa GitHub Pages para esta app; la web de Pages del repositorio es solo la prueba de diseño independiente (`web/`).

- **Enlace permanente para Expo Go:**

  ```text
  exp://u.expo.dev/faa91577-9e94-4635-a62d-fafd197875e4?runtime-version=exposdk%3A58.0.0&channel-name=expo-go
  ```

- **QR:** [`docs/expo-go-qr.png`](../docs/expo-go-qr.png) (generado con ese mismo enlace y confirmado contra `qr.expo.dev/eas-update`)
- **Dashboard del proyecto:** <https://expo.dev/accounts/arroyo46s-team/projects/cauce>
- **Grupo publicado (último):** <https://expo.dev/accounts/arroyo46s-team/projects/cauce/updates/f34d8688-883c-4c10-9d6e-d4ef7c29f5c0>
- **Proyecto / team:** `@arroyo46s-team/cauce` · `owner: arroyo46s-team` · projectId `faa91577-9e94-4635-a62d-fafd197875e4`
- **Rama y canal EAS:** `expo-go` (canal activo, sin protección, apuntando a la rama `expo-go`)
- **Runtime:** `exposdk:58.0.0` (valor explícito en `app.json`; no `policy: appVersion`, para que Expo Go SDK 58 acepte la actualización)
- **Plataformas:** `android` + `ios`
- **App:** Expo SDK 58.1.5 · Expo Router 58.1.2 · React Native 0.88.2 · TypeScript estricto · `expo-updates ~58.0.25`

## Cómo abrirla en el móvil

1. Instala **Expo Go** desde App Store (iOS) o Google Play (Android).
2. Escanea el [QR](../docs/expo-go-qr.png) con la cámara del iPhone (abre Expo Go) o desde **Expo Go → Scan QR code**. También puedes pegar el enlace permanente en Expo Go.
3. En la bienvenida pulsa **Explorar con datos de ejemplo**, o **Conectar mi OpenCode** si tienes el bridge levantado en tu red (`cd bridge && npm start`, URL `http://<IP-LAN>:8787` y el token si arrancaste el bridge con `CAUCE_TOKEN`).

> Para datos reales, el móvil debe estar en la misma red que el equipo o conectado por **Tailscale**; no abras puertos públicos. El bridge abre OpenCode en solo lectura y nunca devuelve prompts ni contenido de mensajes.

## Última publicación

Publicada desde el árbol limpio del commit `94f7e51f078ed87e1ac0b15480bffe89eb664810` (`main`) el 2026-12-24 a las 22:27:04 UTC:

| Campo | Valor |
|---|---|
| Update group ID | `f34d8688-883c-4c10-9d6e-d4ef7c29f5c0` |
| Update ID iOS | `01a2aa2a-3e14-7a1d-9e4f-c0bdfda79378` |
| Update ID Android | `01a2aa2a-3e14-7a37-a4ba-007c15ba1ee7` |
| Runtime version | `exposdk:58.0.0` |
| Plataformas | `android`, `ios` |
| Mensaje | `Cauce: observatorio de OpenCode para iOS y Android (Expo Go, EAS Update)` |
| Assets | 49 iOS · 52 Android (el límite de EAS es 2000 por actualización) |
| Bundles | `entry-47553c7…hbc` iOS (4,2 MB) y `entry-dde792f…hbc` Android (4,2 MB), Hermes |
| Comando | `CI=1 eas update --branch expo-go --environment production --platform all --message "Cauce: observatorio de OpenCode para iOS y Android (Expo Go, EAS Update)"` |

La publicación anterior (`843013de-3bf6-47bd-85b4-3edc77b061f6`) y el túnel anónimo ngrok (`3olzeew-anonymous-8089.exp.direct`) quedaron atrás; el túnel está retirado y su host devuelve **HTTP 404** (ya no hay procesos de Metro/ngrok de aquel túnel). El único enlace vigente es el permanente de EAS Update.

## Evidencia de publicación (verificada el 24 dic 2026)

| Comprobación | Resultado |
|---|---|
| `eas update` desde el commit `94f7e51` | `✔ Published!` · rama `expo-go` · runtime `exposdk:58.0.0` · plataformas `android, ios` · group `f34d8688-…` · iOS `01a2aa2a-3e14-7a1d-…` · Android `01a2aa2a-3e14-7a37-…` · 50 iOS assets / 53 Android assets (incluye metadatos del export) |
| `eas update:list --branch expo-go` | Grupo `f34d8688-883c-4c10-9d6e-d4ef7c29f5c0`, `android, ios`, runtime `exposdk:58.0.0`, mensaje correcto, «just now» |
| `eas channel:list` | Canal `expo-go` (**Active**, ID `01a2aa19-c9b2-721b-bb6b-4888d353b382`) → rama `expo-go`, grupo `f34d8688-…`, `android, ios`, runtime `exposdk:58.0.0` |
| Manifest iOS en `https://u.expo.dev/faa91577-9e94-4635-a62d-fafd197875e4?runtime-version=exposdk%3A58.0.0&channel-name=expo-go&platform=ios` con cabeceras Expo (`expo-protocol-version: 1`, `expo-runtime-version: exposdk:58.0.0`, `expo-platform: ios`, `accept: multipart/mixed, application/expo+json, application/json`) | **HTTP 200** · `multipart/mixed` · 21.761 bytes · 0,53 s · `id: 01a2aa2a-3e14-7a1d-9e4f-c0bdfda79378` · `runtimeVersion: exposdk:58.0.0` · `createdAt: 2026-12-24T22:27:04.852Z` · 49 assets · `launchAsset` `application/javascript` |
| Manifest Android (mismas cabeceras, `expo-platform: android`) | **HTTP 200** · `multipart/mixed` · 22.955 bytes · 0,19 s · `id: 01a2aa2a-3e14-7a37-a4ba-007c15ba1ee7` · `runtimeVersion: exposdk:58.0.0` · `createdAt: 2026-12-24T22:27:04.852Z` · 52 assets · `launchAsset` `application/javascript` |
| `npx expo-updates runtimeversion:resolve --platform ios` y `--platform android` | Ambos `{"runtimeVersion":"exposdk:58.0.0","fingerprintSources":null,"workflow":"managed"}` |
| `npm test -- --runInBand` | **6 suites, 91 tests passed** |
| `npm run lint` | **0 errores, 0 avisos** (exit 0) |
| `npm run typecheck` (`tsc --noEmit`) | **0 errores** |
| `npx expo-doctor` | **20/20 checks passed** |
| Túnel antiguo `https://3olzeew-anonymous-8089.exp.direct` | **HTTP 404** (retirado; sin procesos de aquel túnel) |
| `git status` tras publicar | Árbol limpio en `main` (`94f7e51`) antes de publicar; sin `.env`, tokens ni `node_modules` versionados |

**Límites honestos:**

- **No hay iPhone ni Android físico en este entorno.** No se ha abierto la app en Expo Go desde aquí: el render nativo real (Liquid Glass de `expo-glass-effect` en iOS 26+, blur nativo en iOS anterior, relleno translúcido + brillo en Android, háptica, teclado/Modal y gestos de scrub frente al scroll) solo se confirma al abrir el enlace en el móvil. La QA visual existente es Playwright sobre React Native Web a 390×844 (25/25 en demo + 9/9 en vivo).
- Los **bytes de los bundles en el CDN** (`assets.eascdn.net`) no se pueden descargar con `curl`: el CDN exige autorización de cliente Expo (`403 Unauthorized asset request`), por lo que la verificación propia llega hasta el manifest `multipart/mixed` (IDs, runtime, assets y URL del bundle). EAS sí confirmó la subida de los dos bundles de app (`✔ Uploaded 2 app bundles`).
- La **publicación** solo usa EAS Update; para App Store/TestFlight o APK independiente haría falta EAS Build (los perfiles `development`/`preview`/`production` de `eas.json` ya siguen a los repos hermanos).
- `npm run tunnel` sigue disponible únicamente como ayuda temporal de desarrollo cuando el móvil no comparte red; no es publicación ni genera enlace permanente.
