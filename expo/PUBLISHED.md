# Publicación Expo Go — 24 dic 2026

Túnel anónimo activo (sin cuenta Expo) para abrir Cauce en **Expo Go**:

- **Enlace para Expo Go:** `exp://3olzeew-anonymous-8089.exp.direct`
- **Manifest HTTPS:** `https://3olzeew-anonymous-8089.exp.direct`
- **QR:** [`docs/expo-go-qr.png`](../docs/expo-go-qr.png)
- **Runtime:** `exposdk:58.0.0` (Expo SDK 58.1.5, Expo Router 58.1.2, React Native 0.88.2)
- **Scope:** `@anonymous/cauce-fb52306d-59ea-403e-9a32-f8f240772145`
- **Servidor:** `npx expo start --tunnel ngrok --port 8089` (Metro en `localhost:8089`, túnel ngrok de `@expo/ngrok`)

## Cómo abrirla en el móvil

1. Instala **Expo Go** desde App Store (iOS) o Google Play (Android).
2. Escanea el QR con la cámara del iPhone (abre Expo Go) o desde **Expo Go → Scan QR code**.
3. En la bienvenida pulsa **Explorar con datos de ejemplo**, o **Conectar mi OpenCode** si tienes el bridge levantado en tu red (`cd bridge && npm start`, URL `http://<IP-LAN>:8787`).

> El túnel es **temporal**: vive mientras el proceso de Metro siga encendido en este entorno. Si deja de responder, ejecuta `cd expo && npm install && npm run tunnel` en tu equipo y escanea el QR nuevo. Para un enlace permanente hace falta una cuenta gratuita de Expo y publicar con **EAS Update** (o **EAS Build** para tienda).

## Evidencia de publicación (verificada el 24 dic 2026)

| Comprobación | Resultado |
|---|---|
| Manifest iOS (`Accept: application/expo+json`, `expo-platform: ios`) | HTTP 200 · `application/expo+json` · 2.398 bytes · 0,49 s · `runtimeVersion: exposdk:58.0.0` |
| Manifest Android (`expo-platform: android`) | HTTP 200 · `application/expo+json` · 2.402 bytes · 0,38 s |
| Bundle iOS solicitado a Metro desde el manifest | HTTP 200 · `application/javascript` · **11.805.343 bytes** · 20,5 s · 2.044 módulos |
| Bundle Android solicitado a Metro desde el manifest | HTTP 200 · `application/javascript` · **11.794.702 bytes** · 14,7 s · 2.042 módulos |
| `expo-doctor` | 20/20 |
| `npx tsc --noEmit` | 0 errores |
| QA Playwright (React Native Web, 390×844) | 25/25 demo + 9/9 live contra el bridge real; 0 errores de consola |

**Límite honesto:** no hay ningún iPhone ni Android físico en este entorno. La publicación se verificó a nivel de manifest y bundles nativos de Metro, y la interfaz con Playwright sobre React Native Web. El render nativo real (Liquid Glass de `expo-glass-effect` en iOS 26+, blur de Android, háptica, gestos) solo se confirma al abrir el enlace en Expo Go.
