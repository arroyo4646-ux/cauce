# Publicación Expo Go — EAS Update (25 dic 2026)

Cauce está publicada de forma **permanente** con **EAS Update** para abrirla en **Expo Go** (iOS + Android), siguiendo la norma de los otros repos Expo de la cuenta (`moodfood`, `appukis`): rama/canal `expo-go`, team `arroyo46s-team`, runtime `exposdk:58.0.0` (SDK 58). **No** se usa GitHub Pages para esta app; la web de Pages del repositorio es solo la prueba de diseño independiente (`web/`).

- **Enlace permanente para Expo Go:**

  ```text
  exp://u.expo.dev/faa91577-9e94-4635-a62d-fafd197875e4?runtime-version=exposdk%3A58.0.0&channel-name=expo-go
  ```

- **QR:** [`docs/expo-go-qr.png`](../docs/expo-go-qr.png) (generado con ese mismo enlace y confirmado contra `qr.expo.dev/eas-update`)
- **Dashboard del proyecto:** <https://expo.dev/accounts/arroyo46s-team/projects/cauce>
- **Grupo publicado (último):** <https://expo.dev/accounts/arroyo46s-team/projects/cauce/updates/7c58cd21-98c4-4ea6-ae54-68be6ef7d2c6>
- **Proyecto / team:** `@arroyo46s-team/cauce` · `owner: arroyo46s-team` · projectId `faa91577-9e94-4635-a62d-fafd197875e4`
- **Rama y canal EAS:** `expo-go` (canal activo, sin protección, apuntando a la rama `expo-go`)
- **Runtime:** `exposdk:58.0.0` (valor explícito en `app.json`; no `policy: appVersion`, para que Expo Go SDK 58 acepte la actualización)
- **Plataformas:** `android` + `ios`
- **App:** Expo SDK 58.1.5 · Expo Router 58.1.2 · React Native 0.88.2 · TypeScript estricto · `expo-updates ~58.0.25`

## Cómo abrirla en el móvil

1. Instala **Expo Go** desde App Store (iOS) o Google Play (Android).
2. Escanea el [QR](../docs/expo-go-qr.png) con la cámara del iPhone (abre Expo Go) o desde **Expo Go → Scan QR code**. También puedes pegar el enlace permanente en Expo Go.
3. En la bienvenida pulsa **Explorar con datos de ejemplo**, o **Conectar mi OpenCode** si tienes el bridge levantado en tu red (`cd bridge && npm start`, URL `http://<IP-LAN>:8787` y el token si arrancaste el bridge con `CAUCE_TOKEN`).
4. La nueva pestaña **Sistema** muestra el estado de la VM/host (uptime en días, CPU, memoria, discos, red, servicios, procesos y bridge). En modo ejemplo usa `t3-vm-demo`; en live consulta `GET /api/system` del bridge real.

> Para datos reales, el móvil debe estar en la misma red que el equipo o conectado por **Tailscale**; no abras puertos públicos. El bridge abre OpenCode en solo lectura y nunca devuelve prompts ni contenido de mensajes. `/api/system` no devuelve entorno, argumentos de procesos, contenido de archivos ni credenciales.

## Última publicación

Publicada desde el árbol limpio del commit `52c09ca0a303a6b580a488ce75c6d3c675b1b39b` (`main`) el 2026-12-25 a las 17:11:36 UTC:

| Campo | Valor |
|---|---|
| Update group ID | `7c58cd21-98c4-4ea6-ae54-68be6ef7d2c6` |
| Update ID iOS | `01a2ae2f-c65e-7ec2-9a22-d6d31c2fab1f` |
| Update ID Android | `01a2ae2f-c65e-7866-a416-36e0b739578e` |
| Runtime version | `exposdk:58.0.0` |
| Plataformas | `android`, `ios` |
| Mensaje | `Cauce: observabilidad de tu VM — uptime, CPU, memoria, discos, red, servicios` |
| Assets | 49 iOS · 52 Android según los manifests (EAS contó 50/53 incluyendo metadatos) |
| Bundles | `entry-68b8d2f…hbc` iOS (4,3 MB) y `entry-987f97a…hbc` Android (4,3 MB), Hermes |
| Comando | `CI=1 eas update --branch expo-go --environment production --platform all --message "Cauce: observabilidad de tu VM — uptime, CPU, memoria, discos, red, servicios"` |

Publicaciones anteriores de Cauce: `f34d8688-883c-4c10-9d6e-d4ef7c29f5c0` (24 dic, QA y normas de cuenta), `843013de-3bf6-47bd-85b4-3edc77b061f6` (24 dic, primera con EAS Update) y el túnel anónimo ngrok (`3olzeew-anonymous-8089.exp.direct`, retirado y **HTTP 404**). El único enlace vigente es el permanente de EAS Update.

## Evidencia de publicación (verificada el 25 dic 2026)

| Comprobación | Resultado |
|---|---|
| `eas update` desde el commit `52c09ca` | `✔ Published!` · rama `expo-go` · runtime `exposdk:58.0.0` · plataformas `android, ios` · group `7c58cd21-…` · iOS `01a2ae2f-c65e-7ec2-…` · Android `01a2ae2f-c65e-7866-…` · 2 bundles de app subidos |
| `eas channel:list` | Canal `expo-go` (**Active**, ID `01a2aa19-c9b2-721b-bb6b-4888d353b382`) → rama `expo-go`, grupo `7c58cd21-…`, `android, ios`, runtime `exposdk:58.0.0` |
| Manifest iOS en `https://u.expo.dev/faa91577-9e94-4635-a62d-fafd197875e4?runtime-version=exposdk%3A58.0.0&channel-name=expo-go&platform=ios` con cabeceras Expo (`expo-protocol-version: 1`, `expo-runtime-version: exposdk:58.0.0`, `expo-platform: ios`, `accept: multipart/mixed, application/expo+json, application/json`) | **HTTP 200** · `multipart/mixed` · 21.761 bytes · 0,56 s · `id: 01a2ae2f-c65e-7ec2-9a22-d6d31c2fab1f` · `runtimeVersion: exposdk:58.0.0` · `createdAt: 2026-12-25T17:11:36.286Z` · 49 assets · `launchAsset` `application/javascript` |
| Manifest Android (mismas cabeceras, `expo-platform: android`) | **HTTP 200** · `multipart/mixed` · 22.955 bytes · 0,20 s · `id: 01a2ae2f-c65e-7866-a416-36e0b739578e` · `runtimeVersion: exposdk:58.0.0` · `createdAt: 2026-12-25T17:11:36.286Z` · 52 assets · `launchAsset` `application/javascript` |
| `npx expo-updates runtimeversion:resolve --platform ios` y `--platform android` | Ambos `{"runtimeVersion":"exposdk:58.0.0","fingerprintSources":null,"workflow":"managed"}` |
| `npm test -- --runInBand` (expo) | **7 suites, 120 tests passed** (incluye `SystemSupport` 27, API/demo 23, y el resto) |
| `npm run lint` (expo) | **0 errores, 0 avisos** (exit 0) |
| `npm run typecheck` (`tsc --noEmit`) | **0 errores** |
| `npx expo-doctor` | **20/20 checks passed** |
| `npm test` (bridge) | **58/58** (34 nuevos de `system.test.js` + `server-system.test.js`; integración real con `sampleMs: 20`) |
| `npm test` (web) + QA Playwright | **12/12** tests y QA web: 41/41 demo + 11/11 casos límite, live simulado con bearer, 320/360/390 sin overflow |
| QA Expo (Playwright RN Web, 390×844) | **9/9**: Sistema demo (13 días, 5 pestañas caben, Marea/Amanecer) y Sistema **live contra el bridge real** por Tailscale (`t3-vm`, Ubuntu 24.04.5, 6 días, `tailscale0`, `cauce-bridge.service`, «Reinicio pendiente»), refresco y sin errores de consola |
| `GET /api/system` real (bridge en la VM, `100.103.195.33:8788`) | **200** en ~0,35 s con bearer · **401** sin token · `t3-vm` Ubuntu 24.04.5 LTS · kernel 6.8.0-155-generic · x64 · Hetzner vServer · uptime 6,16 días · 8 núcleos AMD EPYC-Rome · 16 GB RAM · `/` ext4 + `/boot/efi` · `eth0` + `tailscale0` · servicios 27 running / 1 failed (`cloud-init-hotplugd.service`) · 335 procesos · bridge Node v22.24.0 tokenProtected |
| iOS estático | `node /tmp/opencode/check-swift.mjs ios/Cauce` → **49 archivos, 0 errores de sintaxis**; `python3 tools/validate-pbxproj.py` → OK. **Sin Xcode no se compila** |
| Capturas de la ronda | `docs/screenshots/system/`: `expo-sistema-demo.png`, `expo-sistema-vivo.png`, `expo-sistema-cpu.png`, `expo-sistema-servicios.png`, `web-sistema-demo.png` |
| `git status` antes de publicar | Árbol limpio en `52c09ca`; sin `.env`, tokens ni `node_modules` versionados |

## Límites honestos

- **No hay iPhone ni Android físico en este entorno.** El render nativo real (Liquid Glass de `expo-glass-effect`, fallback Android, háptica, teclado/Modal, gestos de scrub frente al scroll, cámara y notificaciones locales del escáner de Despensa) solo se confirma al abrir la app en el móvil. La QA visual de Cauce es Playwright sobre React Native Web 390×844, incluida la pestaña Sistema conectada al bridge real.
- **iOS nativo no se ha compilado:** el entorno es Linux sin Xcode ni `swiftc`. La ronda Sistema tiene validación estática (tree-sitter, 49 archivos sin errores de sintaxis) y revisión manual de tipos/firmas, pero no se afirma que compile en Xcode 26 ni que se haya probado en dispositivo.
- Los **bytes de los bundles en el CDN** (`assets.eascdn.net`) exigen autorización de cliente Expo (`curl` → `403 Unauthorized asset request`), por lo que la verificación propia llega al manifest `multipart/mixed`; EAS confirmó la subida de los dos bundles de app.
- La **publicación** solo usa EAS Update; para App Store/TestFlight o APK independiente haría falta EAS Build (los perfiles `development`/`preview`/`production` de `eas.json` ya siguen a los repos hermanos).
- `npm run tunnel` sigue disponible únicamente como ayuda temporal de desarrollo cuando el móvil no comparte red; no es publicación ni genera enlace permanente.
