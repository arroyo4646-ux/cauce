# Revisión independiente Expo Go / EAS Update — Cauce (Spoke T3)

- **Fecha:** 2026-12-24 (comprobaciones finales 22:14–22:15 UTC)
- **Alcance:** `expo/` (configuración Expo/EAS, dependencias, assets, rutas, store/datos, componentes y features), documentación de publicación (`expo/README.md`, `expo/PUBLISHED.md`, `expo/AGENTS.md`, `expo/docs/ARCHITECTURE.md`, `README.md` raíz) y comparación con los clones de solo lectura de `moodfood` y `appukis` en `/tmp/opencode/account-repos`.
- **Método:** revisión estática archivo por archivo + comandos de verificación sin credenciales ni secretos. No se ejecutaron `eas login`, `eas update`, `eas init`, `eas build` ni ninguna acción sobre la cuenta Expo. No se leyeron tokens ni `.env`. Solo se escribe este informe; no se modificó código, configuración ni documentación del proyecto.
- **Snapshot:** durante la auditoría otros spokes/hub estaban añadiendo tests y corrigiendo lint en `expo/src/**` (cambios concurrentes en `StepPulseChart.tsx`, `InsightsHeatmap.tsx`, tests, etc.). Las líneas citadas corresponden al árbol observado a las 22:15 UTC; los resultados finales de comandos son los de las 22:14–22:15 UTC.

## 1. Salida resumida de comandos

Todos ejecutados en `expo/`:

| Comando | Resultado |
|---|---|
| `npx expo-doctor` | **20/20 checks passed.** Sin incidencias. |
| `npx expo install --check` | **Dependencies are up to date** (exit 0). |
| `npx tsc --noEmit` | **0 errores** (exit 0) en la comprobación final. (Durante la auditoría hubo un fallo transitorio mientras se añadían tests sin tipos Jest; quedó resuelto antes del cierre. `npx tsc --noEmit --types jest` también da 0 errores.) |
| `npx expo export --platform ios --output-dir /tmp/opencode/expo-audit-ios` | **Exit 0.** Genera `_expo/static/js/ios/entry-1a042f5dc0aa7eb3659bb039eca9e9e3.hbc` (5 MB) + `metadata.json` (3,2 KB) + assets (fuentes Figtree e iconos). Total ~9,8 MB. Directorio de salida eliminado después. |
| `npx expo export --platform android --output-dir /tmp/opencode/expo-audit-android` | **Exit 0.** Genera `_expo/static/js/android/entry-baa04d32cf4ffcf267cfaa3217dc542f.hbc` (5 MB) + `metadata.json` (3,4 KB) + assets. Total ~9,8 MB. Directorio de salida eliminado después. |
| `npx expo-updates runtimeversion:resolve --platform ios` | `{"runtimeVersion":"1.0.0","fingerprintSources":null,"workflow":"managed"}` |
| `npx expo-updates runtimeversion:resolve --platform android` | `{"runtimeVersion":"1.0.0","fingerprintSources":null,"workflow":"managed"}` |
| `npx expo config --type introspect --json` (extracto) | `EXUpdatesURL = https://u.expo.dev/faa91577-9e94-4635-a62d-fafd197875e4`, `EXUpdatesRuntimeVersion = 1.0.0`, `EXUpdatesEnabled = true`, `EXUpdatesRequestHeaders = null` |
| `npx jest --silent` | **6 suites / 91 tests passed** (exit 0) en la comprobación final. |
| `npx expo lint` | **39 problemas (32 errores, 7 warnings)**, exit 1; principalmente reglas `react-hooks/refs` en gráficos con `PanResponder`/refs y warnings `import/no-duplicates` en `SettingsScreen.tsx`. |
| Inspección PNG (cabecera) | `assets/icon.png`: 1024×1024, 8 bits, color type **2 (RGB, sin alfa)**, 727.015 bytes. `assets/splash-icon.png` y `assets/favicon.png` son **byte-idénticos** a `icon.png` (mismo SHA-256 `b0e278d2…`). |

### `npx expo config --type public --json` (resumen, sin secretos)

- `name`: `Cauce`; `slug`: `cauce`; `scheme`: `cauce`; `version`: `1.0.0`; `sdkVersion`: `58.0.0`
- `owner`: `arroyo46s-team`
- `runtimeVersion`: `{ "policy": "appVersion" }` → resuelve a **`1.0.0`**, no a `exposdk:58.0.0`
- `updates.url`: `https://u.expo.dev/faa91577-9e94-4635-a62d-fafd197875e4` (dominio `u.expo.dev` bien escrito y UUID idéntico a `extra.eas.projectId`)
- `extra.eas.projectId`: `faa91577-9e94-4635-a62d-fafd197875e4`
- `icon`: `./assets/icon.png`
- `plugins`: `expo-router`, `expo-font`, `expo-secure-store`, `["expo-splash-screen", { image: "./assets/splash-icon.png", imageWidth: 200, resizeMode: "contain", backgroundColor: "#03161C" }]`
- `ios`: `supportsTablet: true`, `bundleIdentifier: dev.cauce.app`; `android`: `package: dev.cauce.app`, `adaptiveIcon.foregroundImage: ./assets/icon.png`, `adaptiveIcon.backgroundColor: #03161C`, `predictiveBackGestureEnabled: false`

### Comparación con hermanos (`/tmp/opencode/account-repos`)

- `moodfood/eas.json` y `appukis/eas.json`: **idénticos** a `expo/eas.json` (cli >=16, `appVersionSource: remote`, perfiles development/preview/production con canales development/preview/production). Ninguno declara canal `expo-go`.
- `moodfood/app.json` y `appukis/app.json`: `owner: arroyo46s-team`, `runtimeVersion: { policy: "appVersion" }`, `extra.eas.projectId`; `appukis` tiene `updates.url`, `moodfood` no lo tiene en su `app.json`. Es decir, **los hermanos también usan `appVersion`**; copiar esa política para una publicación dirigida a Expo Go arrastra el mismo problema de runtime (ver P0).
- `appukis/docs/TESTFLIGHT.md` describe compilación/subida a TestFlight con `eas-cli build/submit`; no hay `TESTBUILD.md` en los clones. `moodfood/docs/ARCHITECTURE.md` y `README.md` dicen publicar solo con EAS Update a la rama `expo-go`.

## 2. Tabla PASS / FAIL

| Comprobación | Resultado | Nota |
|---|---|---|
| `owner`, `extra.eas.projectId`, `updates.url` y UUID | **PASS** | `arroyo46s-team`; `faa91577-9e94-4635-a62d-fafd197875e4` idéntico en `projectId` y en `u.expo.dev/…`; sin errata de dominio. |
| `scheme`, `slug`, icono principal | **PASS** | `scheme: cauce`, `slug: cauce`, `icon: ./assets/icon.png`. |
| Icono PNG para App Store/EAS | **PASS** | 1024×1024, RGB sin canal alfa (color type 2). |
| `expo-updates` instalado y compatible SDK 58 | **PASS** | `expo-updates ~58.0.25`; `expo install --check` y `expo-doctor` OK; la introspección aplica `EXUpdatesURL`/`EXUpdatesRuntimeVersion`. |
| Config plugins (`expo-router`, `expo-font`, `expo-secure-store`, `expo-splash-screen`) | **PASS** | Correctos para Expo Go y CNG; `expo-glass-effect` y `expo-blur` no requieren plugin. |
| **`runtimeVersion` para Expo Go** | **FAIL** | `policy: appVersion` + `version: 1.0.0` resuelve `1.0.0`; Expo Go SDK 58 espera `exposdk:58.0.0`. Ver P0-1. |
| Rama/canal `expo-go` y comando de publicación | **FAIL (riesgo)** | `eas.json` no define canal `expo-go`; `eas update --branch expo-go` publica en rama pero no garantiza crear/vincular el canal `expo-go` que usa el enlace de Expo Go. Ver P1-1. |
| `npx expo-doctor` | **PASS** | 20/20. |
| `npx expo install --check` | **PASS** | Dependencias al día. |
| `npx tsc --noEmit` | **PASS** | 0 errores en la comprobación final. |
| `npx expo export --platform ios` | **PASS** | Bundle Hermes 5 MB + metadata; exit 0. |
| `npx expo export --platform android` | **PASS** | Bundle Hermes 5 MB + metadata; exit 0. |
| `expo-glass-effect` (guard + fallback) | **PASS** | `LIQUID_GLASS` solo en iOS con `isLiquidGlassAvailable()` + try/catch; `GlassView`/`GlassContainer` solo si true; Android/iOS antiguo/web usan fallback. |
| Blur Android (`expo-blur`) | **FAIL** | `blurMethod` sin `blurTarget`: expo-blur avisa y cae a `'none'` en Android. Ver P1-2. |
| `expo-secure-store` / AsyncStorage | **PASS** | Token en SecureStore en nativo, AsyncStorage en web y para preferencias (`CauceProvider.tsx:92-107`); errores capturados. |
| Fuentes cargadas antes de renderizar | **PASS** | `useFonts` + `SplashScreen.preventAutoHideAsync/hideAsync` en `app/_layout.tsx:43-51`; Figtree 400–900 y fuentes Ionicons incluidas en el bundle. |
| StatusBar / SafeArea / Modal back | **PASS** | `StatusBar` en `_layout.tsx:26`; `SafeAreaProvider` + `useSafeAreaInsets` en pantallas; `ConnectionSheet` Modal con `onRequestClose={close}` (`ConnectionSheet.tsx:84`). |
| `Alert.alert` / `Switch` | **PASS (nativo)** | Reset con confirmación nativa (`SettingsScreen.tsx:209`) y `Switch` nativos (`294`, `465`); no probado en dispositivo. |
| Back Android en detalle de sesión | **FAIL** | BackHandler crudo de `MainShell` sigue activo bajo la ruta `session/[id]` y puede consumir el atrás. Ver P1-3. |
| PanResponder dentro de ScrollView | **FAIL (riesgo)** | `onStartShouldSetPanResponder` siempre true + `onPanResponderTerminationRequest: false` en reloj/mapa/pulso; riesgo de bloquear scroll vertical. Ver P2-1. |
| Código web-only protegido | **PASS** | `Platform.OS === 'web'` en `Glass.tsx`, `haptics.ts`, `CauceProvider.tsx`, `SessionsScreen.tsx`; `BlurView` no se usa en web. |
| Documentación de publicación vs realidad | **FAIL** | `PUBLISHED.md` sigue con el túnel anónimo ngrok; README raíz y `expo/README.md` tienen afirmaciones desactualizadas (tests, evidencia EAS Update). Ver P2-2. |
| Iconos splash/adaptive (advisory) | **PASS con reserva** | `splash-icon.png`/`favicon.png` idénticos al icono opaco; `adaptiveIcon.foregroundImage` es el icono completo con fondo. Ver P2-3. |
| `npx expo lint` | **FAIL** | 39 problemas (32 errores, 7 warnings), exit 1; contradice la regla de entrega de `AGENTS.md`. No bloquea el bundle de Metro. |
| `npm test` | **PASS** | 6/6 suites, 91/91 tests en la comprobación final; la documentación dice que no hay tests (desactualizado). |

## 3. Hallazgos

### P0 — Bloquea publicación / apertura en Expo Go

#### P0-1. `runtimeVersion` resuelto a `1.0.0` en lugar de `exposdk:58.0.0`

- **Archivo/línea:** `expo/app.json:49-51` (`"runtimeVersion": { "policy": "appVersion" }`) con `expo/app.json:6` (`"version": "1.0.0"`).
- **Hecho verificado:**
  - `npx expo-updates runtimeversion:resolve --platform ios` y `--platform android` devuelven `{"runtimeVersion":"1.0.0"}`.
  - La introspección de Expo configura `EXUpdatesRuntimeVersion = 1.0.0`.
  - El propio `expo/PUBLISHED.md:8,24` documenta que Expo Go SDK 58 usa `runtimeVersion: exposdk:58.0.0`.
- **Impacto:** al ejecutar `eas update --branch expo-go` (con o sin `--environment production`), el update se publica con `runtimeVersion: 1.0.0`. Expo Go solo entiende `exposdk:<SDK>` (en SDK 58, `exposdk:58.0.0`), por lo que no encontrará un update compatible en la rama/canal y no cargará la app; el enlace permanente fallará o mostrará que no hay update. Los repos hermanos usan `appVersion` y `moodfood` ni siquiera declara `updates.url`; alinearse con ellos sin corregir esto copia el defecto para Expo Go.
- **Fix exacto:** en `expo/app.json:49-51`, sustituir:

```json
"runtimeVersion": {
  "policy": "appVersion"
},
```

por una de estas dos opciones (equivalen a `exposdk:58.0.0` en este proyecto porque `sdkVersion` es `58.0.0`):

```json
"runtimeVersion": "exposdk:58.0.0",
```

o

```json
"runtimeVersion": {
  "policy": "sdkVersion"
},
```

- **Verificación obligatoria antes de publicar:**

```bash
cd expo
npx expo-updates runtimeversion:resolve --platform ios
npx expo-updates runtimeversion:resolve --platform android
# Debe imprimir: {"runtimeVersion":"exposdk:58.0.0", ...} en ambas
npx expo config --type introspect --json  # EXUpdatesRuntimeVersion = exposdk:58.0.0
```

- **Nota para el futuro:** si más adelante se hace `eas build` para tiendas, conviene un `app.config.js`/perfil que use `appVersion` o `fingerprint` para builds nativos, en lugar de dejar `exposdk:58.0.0` fijo para todo; para Expo Go SDK 58, el runtime debe ser `exposdk:58.0.0`.

### P1 — Riesgo alto

#### P1-1. Canal `expo-go` no declarado ni garantizado; flags de `eas update`

- **Archivo/línea:** `expo/eas.json:6-25` (solo perfiles/canales `development`, `preview`, `production`; no hay canal `expo-go`), `expo/AGENTS.md:40,42`, `expo/docs/ARCHITECTURE.md:145-146`, `expo/README.md:33`.
- **Hecho:** la norma de cuenta y el hub hablan de rama/canal `expo-go`, pero `eas.json` no lo declara. Con `eas update --branch expo-go`, EAS CLI crea la rama `expo-go`, pero las versiones actuales de EAS CLI no crean automáticamente el canal con el mismo nombre al publicar con `--branch`; el enlace de Expo Go usa `channel-name=expo-go` contra el proyecto, por lo que si el canal `expo-go` no existe o no está vinculado a la rama `expo-go`, el enlace puede no resolver el update. No se puede comprobar el estado real del proyecto en la cuenta sin credenciales (no se ejecutó ningún comando de cuenta).
- **Flags:** `--environment production` es correcto y necesario en SDK 58 (documentación de Expo lo exige desde SDK 55); `--message` es necesario para ejecución no interactiva/CI; `--platform all` conviene pasarlo explícitamente para publicar iOS y Android en el mismo grupo (aunque el valor por defecto suele ser all, explicitarlo evita publicar solo una plataforma).
- **Fix exacto:** antes de publicar, verificar/crear el canal y vincularlo a la rama (comandos los ejecuta el hub/owner, no este spoke):

```bash
cd expo
npx eas-cli channel:view expo-go        # si no existe:
npx eas-cli channel:create expo-go
npx eas-cli channel:edit expo-go --branch expo-go   # si no queda vinculado por defecto
npx eas-cli update --branch expo-go --environment production --platform all --message "Cauce Expo Go 2026-12-24"
```

- **Verificación:** la salida de `eas update` debe indicar rama `expo-go`, runtime `exposdk:58.0.0` y plataformas iOS/Android; `eas channel:view expo-go` debe mostrar la rama `expo-go`. Abrir en Expo Go con:

```text
exp://u.expo.dev/faa91577-9e94-4635-a62d-fafd197875e4?runtime-version=exposdk%3A58.0.0&channel-name=expo-go
```

- **Opcional para futuro EAS Build:** añadir a `expo/eas.json` un perfil con `channel: "expo-go"` si se quiere que un build use esa rama; no es necesario para publicar en Expo Go ahora.

#### P1-2. El fallback Android de `BlurView` no aplica blur (`blurTarget` ausente)

- **Archivo/línea:** `expo/src/components/Glass.tsx:105-112` (`<BlurView ... blurMethod="dimezisBlurViewSdk31Plus" ... />`), documentado como blur en `expo/README.md:8` y `expo/docs/ARCHITECTURE.md:114`.
- **Hecho estático:** el tipo `blurMethod` es válido en `expo-blur 58.0.7`, pero la implementación de `expo-blur` comprueba en Android que si `blurMethod` es `dimezisBlurView` o `dimezisBlurViewSdk31Plus` y no hay `blurTarget`, emite `console.warn` y el lado nativo cae a `none`. En `Glass.tsx` no se pasa `blurTarget` (y en web no se usa blur). Resultado esperado en Android: sin blur real (solo relleno translúcido/borde/brillo) y warning repetido por cada panel; la afirmación de README/ARCHITECTURE sobre blur Android no se cumple.
- **Fix exacto:** o bien pasar una ref al contenedor de fondo que se quiere desenfocar (`blurTarget={backgroundRef}`) desde el ancestro común (por ejemplo envolver el fondo/pantalla en `MainShell` y `ConnectionSheet` en una `View` con `ref` y pasarla por contexto/prop a `GlassPanel`/`BlurView`), o bien eliminar `blurMethod` para no prometer blur nativo y actualizar README/ARCHITECTURE para decir "relleno translúcido + brillo sin blur en Android". La primera opción es la que restaura el efecto de cristal en Android; no verificable sin dispositivo.

#### P1-3. El back físico Android en el detalle de sesión puede ser consumido por `MainShell`

- **Archivo/línea:** `expo/src/components/MainShell.tsx:21-30` (`BackHandler.addEventListener('hardwareBackPress', ...)`), `expo/app/_layout.tsx:28-38` (Stack raíz con `index` y `session/[id]`), `expo/src/features/sessions/SessionsScreen.tsx:140` y `expo/src/features/home/HomeScreen.tsx:100` (`router.push('/session/…')`).
- **Hecho:** `MainShell` registra un listener crudo de `BackHandler` y no lo elimina al perder foco. Al navegar a `session/[id]` se apila una pantalla sobre `index`; `MainShell` sigue montado detrás. Si el usuario venía de la pestaña Sesiones/Análisis/Ajustes (`selectedTab !== 'home'`), al pulsar atrás en Android en el detalle el listener de `MainShell` cambia la pestaña a `home` y devuelve `true`, consumiendo el evento en lugar de dejar que el Stack haga pop del detalle. Solo funciona bien si `selectedTab === 'home'` (devuelve `false`).
- **Fix exacto:** registrar el listener solo mientras `MainShell` está enfocado, usando `useFocusEffect` de `expo-router` (con `useCallback`), o comprobar `router.canGoBack()` antes de interceptar:

```tsx
import { useCallback } from 'react';
import { useFocusEffect } from 'expo-router';

useFocusEffect(
  useCallback(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (selectedTab !== 'home') {
        setSelectedTab('home');
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [selectedTab, setSelectedTab]),
);
```

- Verificar en Android Expo Go: atrás en detalle vuelve a la lista (no salta a Ahora); atrás en pestañas vuelve a Ahora; atrás en Ahora sale de la app.

### P2 — Mejoras / riesgos medios

#### P2-1. `PanResponder` dentro de `ScrollView` puede bloquear el scroll vertical

- **Archivo/línea:**
  - `expo/src/features/home/ElCauceChart.tsx:163-166` (`onStartShouldSetPanResponder: () => true`, `onPanResponderTerminationRequest: () => true`) sobre overlay de todo el gráfico, dentro del `ScrollView` de `HomeScreen`.
  - `expo/src/features/sessions/StepPulseChart.tsx:52-58` (`onStartShouldSetPanResponder` true, `onPanResponderTerminationRequest: () => false`) dentro del `ScrollView` de `SessionDetailScreen`.
  - `expo/src/features/insights/TideClock.tsx:109-112` y `expo/src/features/insights/InsightsHeatmap.tsx:101-104` (misma configuración, `terminationRequest: false`) dentro del `ScrollView` de `InsightsScreen`.
- **Hecho:** en reloj, mapa de calor y pulso, cualquier toque que empiece dentro del gráfico captura el responder y no permite que el `ScrollView` padre lo recupere para hacer scroll vertical (`terminationRequest: false`); en el gráfico de El Cauce se captura al inicio aunque se permite terminar, por lo que también puede interferir con el gesto de scroll/arrastre. El reloj y el mapa ocupan buena parte del ancho de Análisis; el pulso ocupa el ancho completo en Sesión. No se ha verificado en dispositivo; es un riesgo estático conocido de `PanResponder` anidado en scroll.
- **Fix exacto:** no capturar en `onStartShouldSetPanResponder` (`() => false`) salvo para toques de selección con `Pressable`; usar `onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > Math.abs(g.dy) && Math.abs(g.dx) > 4` en gráficos de arrastre horizontal y `onPanResponderTerminationRequest: () => true` para permitir que el scroll vertical tome el gesto. Alternativamente migrar a `react-native-gesture-handler` con `Pan` y `activeOffsetX`/`failOffsetY`. Verificar en Expo Go iOS/Android que se puede hacer scroll vertical deslizando sobre cada panel y que el scrub horizontal/dial siguen respondiendo.

#### P2-2. Documentación de publicación desactualizada / afirmaciones no ciertas

- **Archivo/línea:**
  - `expo/PUBLISHED.md:1-32`: sigue describiendo como publicación actual el túnel anónimo `exp://3olzeew-anonymous-8089.exp.direct`, scope `@anonymous/…` y comandos `expo start --tunnel ngrok`; no contiene enlace/QR de EAS Update ni evidencia de la rama `expo-go`; línea 18 dice que para enlace permanente "hace falta una cuenta gratuita de Expo".
  - `expo/README.md:8`: afirma blur en Android (no efectivo por P1-2). `expo/README.md:33`: remite el enlace permanente/QR a `PUBLISHED.md`, que aún muestra el túnel. `expo/README.md:61`: afirma que los manifests/bundles fueron "servidos para la publicación por EAS Update en la rama `expo-go`", pero la evidencia de `PUBLISHED.md` es del túnel Metro anónimo, no de EAS Update. `expo/README.md:62`: dice que no hay archivos de prueba propios (`No tests found`) y que lint falla; ahora hay 6 suites/91 tests que pasan, aunque lint sigue fallando (39 problemas).
  - `README.md:168,172-173,198`: sigue presentando el túnel ngrok como publicación actual y dice que para EAS Update hace falta `npx expo login`, `eas init`, etc., en contradicción con el proyecto ya configurado y con la norma de cuenta (`expo-go`).
  - `expo/AGENTS.md:42,44` y `expo/docs/ARCHITECTURE.md:138,145-146`: describen `runtimeVersion: { policy: appVersion }` como estado correcto y `PUBLISHED.md` como lugar del enlace permanente; también dicen que no hay tests (`No tests found`), ya desactualizado.
- **Fix exacto:** tras corregir P0/P1 y publicar, actualizar:
  - `PUBLISHED.md` con fecha real, enlace permanente `exp://u.expo.dev/faa91577-9e94-4635-a62d-fafd197875e4?runtime-version=exposdk%3A58.0.0&channel-name=expo-go` (y QR correspondiente), rama/canal `expo-go`, runtime `exposdk:58.0.0`, salida/timestamp de `eas update` y evidencia de manifest/update; retirar el túnel anónimo como "publicación actual" y conservarlo solo como ayuda histórica/dev si se desea.
  - `expo/README.md`: quitar afirmación de blur Android si no se implementa `blurTarget`; actualizar estado real de tests (91/91) y lint (39 problemas) o corregir lint; no afirmar evidencia EAS Update hasta que exista.
  - `README.md` raíz: reemplazar "Publicación actual (túnel temporal)" por EAS Update, rama `expo-go`, enlace/QR de `PUBLISHED.md`, y quitar la instrucción de `eas init`/login como requisito (el proyecto ya está configurado).
  - `expo/AGENTS.md` y `expo/docs/ARCHITECTURE.md`: documentar `runtimeVersion` correcto para Expo Go (`exposdk:58.0.0`/`sdkVersion`) y el comando real de publicación con `--environment production --platform all` y verificación del canal; actualizar estado de tests/arquitectura.

#### P2-3. Iconos splash/favicon y foreground Android (advisory)

- **Archivo/línea:** `expo/app.json:8,17-20,25,31-44`; `expo/assets/icon.png`, `expo/assets/splash-icon.png`, `expo/assets/favicon.png`.
- **Hecho:** `icon.png` cumple 1024×1024 RGB sin alfa (correcto para App Store/EAS), pero `splash-icon.png` y `favicon.png` tienen el **mismo SHA-256 y 727.015 bytes** que `icon.png`: son el icono completo opaco (fondo + marca), no un recurso transparente específico de splash/favicon. Además `android.adaptiveIcon.foregroundImage` apunta al mismo `icon.png` con fondo incorporado, y `backgroundColor` `#03161C` se aplica detrás; el launcher Android recorta/zoomea el foreground (zona segura) y el fondo tappado puede producir recorte o fondo "no transparente". El splash con `resizeMode: "contain"` e `imageWidth: 200` mostrará un cuadrado opaco de 200 pt sobre `#03161C`.
- **Fix exacto (advisory, no bloquea Expo Go):** generar `assets/adaptive-icon-foreground.png` transparente 1024×1024 con la marca dentro de la zona segura (~66% central) y usarlo en `android.adaptiveIcon.foregroundImage`; generar `assets/splash-icon.png` transparente con la marca/wordmark (o ajustar `backgroundColor` del splash al mismo color de fondo del icono si se mantiene opaco); usar un `favicon.png` ligero (p. ej. 48/64/196 px) en vez del icono 1024. Afecta a builds de tienda/EAS Build; Expo Go usa su propio icono de app.

#### P2-4. Configuración iOS para builds independientes (conexión HTTP local)

- **Archivo/línea:** `expo/app.json:11-14` (solo `supportsTablet` y `bundleIdentifier`, sin `infoPlist`).
- **Hecho:** la app se conecta al bridge local por `http://<IP-LAN>:8787` (`CauceProvider.tsx`/`api.ts`). En Expo Go el Info.plist y los permisos los aporta Expo Go, por lo que no bloquea la publicación/expediente de Expo Go. En un futuro `eas build` independiente en iOS haría falta declarar acceso a red local y excepción ATS para HTTP local (y, como los hermanos `appukis`/`moodfood`, declarar `ITSAppUsesNonExemptEncryption: false`); en Android convendría revisar el tráfico cleartext local. `moodfood` añade `infoPlist.ITSAppUsesNonExemptEncryption` y `NSLocationWhenInUseUsageDescription`; `appukis` añade `ITSAppUsesNonExemptEncryption: false`.
- **Fix exacto (para cuando haya EAS Build/TestFlight, no para Expo Go):** añadir en `app.json` `ios.infoPlist` algo como:

```json
"infoPlist": {
  "ITSAppUsesNonExemptEncryption": false,
  "NSLocalNetworkUsageDescription": "Cauce se conecta al bridge local de OpenCode en tu red.",
  "NSAppTransportSecurity": { "NSAllowsLocalNetworking": true }
}
```

y revisar la política cleartext de Android para la URL LAN. Validar con un build real; no forma parte del alcance de Expo Go.

### P3 — Notas y aspectos verificados

- **Guards de `expo-glass-effect`:** `expo/src/components/Glass.tsx:8-14,61-80,141-145`. `LIQUID_GLASS` solo evalúa `isLiquidGlassAvailable()` en iOS, dentro de `try/catch`; `GlassView`/`GlassContainer` solo se renderizan si es true. En Android/iOS anterior/web no se montan componentes de Liquid Glass, por lo que no hay riesgo de crash por API no disponible en Expo Go. El fallback usa `BlurView` solo en nativo (`useBlur = blur && Platform.OS !== 'web'`, línea 85), con el problema de Android descrito en P1-2.
- **`BlurView` prop:** `blurMethod="dimezisBlurViewSdk31Plus"` es un valor válido del tipo `BlurMethod` de `expo-blur 58.0.7` (comprobado en tipos y `tsc`); el problema no es de tipos sino de ausencia de `blurTarget` en Android.
- **`expo-secure-store` / AsyncStorage:** `expo/src/store/CauceProvider.tsx:92-107` usa `Platform.OS === 'web' ? AsyncStorage : SecureStore` para el token y `AsyncStorage` para preferencias; todas las lecturas/escrituras están en `try/catch`. Correcto para Expo Go iOS/Android y web QA.
- **Fuentes:** `expo/app/_layout.tsx:43-51` carga las 6 variantes Figtree (400–900) y mantiene el splash hasta `loaded || error`. En caso de `error`, se renderiza con los nombres de fuente personalizados sin cargarlos (fallback del sistema, no crash); se podría mejorar con fallback explícito o log, pero no es bloqueante. Las fuentes aparecen incluidas en los exports iOS/Android.
- **StatusBar / SafeArea / Modal / Alert / Switch:** `StatusBar` de `expo-status-bar` cambia según tema (`app/_layout.tsx:26`); `SafeAreaProvider` envuelve la app (`_layout.tsx:54-60`) y las pantallas usan `useSafeAreaInsets` (`HomeScreen`, `SessionsScreen`, `SessionDetailScreen`, `InsightsScreen`, `SettingsScreen`, `OnboardingScreen`, `ConnectionSheet`). `ConnectionSheet` es `Modal` transparente con `onRequestClose={close}` (`ConnectionSheet.tsx:84`), por lo que el botón atrás Android cierra la hoja; `Alert.alert` (`SettingsScreen.tsx:209`) y `Switch` (`294,465`) son nativos y funcionan en Expo Go. No hay evidencia de ejecución en dispositivo.
- **Teclado/Modal:** `ConnectionSheet` aplica `KeyboardAvoidingView` con `behavior="padding"` solo en iOS (`ConnectionSheet.tsx:92-93`); en Android depende del modo de ventana de Expo Go/`adjustResize`. No se ha verificado en dispositivo; conviene probar que el teclado no tapa los campos en Android.
- **Código web-only:** `SessionsScreen.tsx:44-45` (reset de foco web), `haptics.ts:4` (no-op web), `Glass.tsx` (sin blur web), `CauceProvider.tsx:94,103` (SecureStore solo nativo). Correctamente protegido; `BlurView` no se renderiza en web.
- **Lint:** `npx expo lint` falla con 39 problemas (32 errores, 7 warnings) en la comprobación final; los errores son principalmente `react-hooks/refs` en `ElCauceChart`, `StepPulseChart`, `TideClock`, `InsightsHeatmap` (acceso de refs durante render en `PanResponder.create`/panHandlers) y warnings de imports duplicados en `SettingsScreen.tsx:23-24`. No bloquea Metro/Expo Go (el export nativo termina con éxito), pero incumple la regla de entrega de `expo/AGENTS.md:28,68` y debe corregirse o documentarse como excepción. En paralelo, otros spokes están modificando estos archivos; reejecutar lint al integrar.
- **Tests:** `npm test` pasó 6 suites / 91 tests en la comprobación final; la documentación (`expo/README.md:62`, `expo/docs/ARCHITECTURE.md:138`) sigue diciendo que no hay tests (`No tests found`), actualizar.
- **`eas.json`:** idéntico a `moodfood`/`appukis`; `cli.version >= 16.0.0`, `appVersionSource: remote`, perfiles `development`/`preview`/`production` con `environment` en preview/production. No hay `expo-go` profile/channel (ver P1-1). `autoIncrement: true` en production es irrelevante para Expo Go (no se ejecutó build).
- **Exportaciones nativas:** ambos exports `--platform ios` y `--platform android` generan bundles Hermes de ~5 MB y metadata con assets (iconos, fuentes Figtree e Ionicons); esto demuestra que Metro puede empaquetar el proyecto sin código nativo propio, pero **no** sustituye a una compilación nativa ni a una prueba en Expo Go.

## 4. Plan de publicación recomendado (para el hub/owner)

No ejecutado por este spoke (sin credenciales/acciones de cuenta):

1. Corregir `expo/app.json:49-51` a `runtimeVersion` `"exposdk:58.0.0"` o `{ "policy": "sdkVersion" }`.
2. Verificar `npx expo-updates runtimeversion:resolve --platform ios|android` → ambos `exposdk:58.0.0`.
3. Asegurar canal `expo-go` vinculado a rama `expo-go` (`eas channel:view expo-go`; si falta, `eas channel:create expo-go` y `eas channel:edit expo-go --branch expo-go`).
4. Publicar con `npx eas-cli update --branch expo-go --environment production --platform all --message "Cauce Expo Go 2026-12-24"` (o `--channel expo-go`; no ambos flags a la vez; `--environment production` es obligatorio en SDK 58).
5. Confirmar en la salida de EAS Update: rama/canal `expo-go`, runtime `exposdk:58.0.0`, plataformas iOS y Android.
6. Abrir en Expo Go: `exp://u.expo.dev/faa91577-9e94-4635-a62d-fafd197875e4?runtime-version=exposdk%3A58.0.0&channel-name=expo-go`.
7. Actualizar `PUBLISHED.md`, `README.md` raíz, `expo/README.md`, `AGENTS.md` y `docs/ARCHITECTURE.md` con el enlace/QR y evidencia reales; retirar el túnel ngrok como publicación actual.

## 5. Veredicto

**Requiere correcciones** antes de publicar en EAS Update y abrir en Expo Go. El proyecto está bien configurado en `owner`, `projectId`, `updates.url`, dependencias (`expo-doctor` 20/20, `expo install --check` OK), `tsc` sin errores y bundles iOS/Android exportables, pero el **P0 de `runtimeVersion`** (`1.0.0` en lugar de `exposdk:58.0.0`) hace que el update publicado no sea compatible con Expo Go SDK 58. Además hay que verificar/crear el canal `expo-go` y resolver los P1 (back Android en detalle, blur Android) antes de dar la app por lista.

## 6. Límites

- **Sin dispositivo físico ni ejecución en Expo Go:** no se abrió la app en iPhone ni Android; no se validó Liquid Glass nativo de `expo-glass-effect`, el fallback de blur, háptica, teclado/Modal, gestos PanResponder/scroll, ni el render real en iOS 26/Android. Todas las conclusiones de render/gestos son estáticas o basadas en el código de librerías.
- **Sin comprobaciones de cuenta Expo/EAS:** no se ejecutó `eas whoami`, `channel:view`, `eas update`, `eas build`, `eas init` ni login; no se verificó que el proyecto `@arroyo46s-team/cauce` y el canal `expo-go` existan realmente en la cuenta, ni se publicó nada. No se leyeron tokens, credenciales ni `.env`.
- **Exports JS, no builds nativos:** `npx expo export` valida el empaquetado Metro/Hermes de iOS y Android, no la compilación nativa CNG, iconos de launcher, permisos iOS/Android ni App Store/TestFlight.
- **Cambios concurrentes:** otros agentes modificaron tests, lint y algunos componentes durante la auditoría; los resultados corresponden al árbol observado a las 22:14–22:15 UTC. Reejecutar `npx tsc --noEmit`, `npm test`, `npx expo lint`, `npx expo-doctor` y `npx expo-updates runtimeversion:resolve` tras integrar todos los cambios.
- **No se ejecutó `expo export --platform web`** (no necesario para EAS Update nativo); la QA Playwright documentada en `PUBLISHED.md`/README no se reprodujo en este informe.

## Addendum — verificación de correcciones (hub)

- **Fecha de re-comprobación:** 2026-12-24, 22:22 UTC
- **Método:** reejecución de comprobaciones read-only y revisión estática de los archivos corregidos. No se ejecutaron comandos EAS que modifiquen estado, no se usaron credenciales/secretos y no se editó código ni documentación (solo se añade este addendum).
- **Nota sobre el estado de la cuenta:** los datos de publicación y del canal (`eas update` publicado, group `843013de-3bf6-47bd-85b4-3edc77b061f6`, canal activo) fueron proporcionados por el hub; este spoke no ejecutó `eas channel:list`, `eas whoami` ni `eas update`. Sí se comprobó de forma independiente el endpoint público de manifest con `curl` read-only (ver abajo).

### Estado de P0/P1

| Hallazgo | Estado | Evidencia de la re-comprobación |
|---|---|---|
| **P0-1** `runtimeVersion` incompatible con Expo Go | **RESUELTO** | `expo/app.json:49` es ahora `"runtimeVersion": "exposdk:58.0.0"`. `npx expo-updates runtimeversion:resolve --platform ios` y `--platform android` devuelven ambos `{"runtimeVersion":"exposdk:58.0.0","fingerprintSources":null,"workflow":"managed"}`. `npx expo config --type public` confirma `sdkVersion: 58.0.0`, `runtimeVersion: "exposdk:58.0.0"`, `owner: arroyo46s-team`, `updates.url` y `projectId` `faa91577-9e94-4635-a62d-fafd197875e4`. El hub confirma publicación en rama `expo-go`, runtime `exposdk:58.0.0`, android+ios, group `843013de-3bf6-47bd-85b4-3edc77b061f6`; manifest endpoint iOS/Android HTTP 200 multipart/mixed (49/52 assets) según el hub. Verificación propia con `curl -sS -o /dev/null -w` al mismo endpoint (`runtime-version=exposdk%3A58.0.0&channel-name=expo-go&platform=ios|android`): **HTTP 200 en ambos** (sin cabeceras de cliente Expo devuelve `text/plain`; no se descargaron assets del CDN, que requieren auth de cliente Expo). |
| **P1-1** Canal `expo-go` no declarado/garantizado | **RESUELTO** | Según el hub: `eas channel:create expo-go --non-interactive`; `eas channel:list` muestra **Active**, rama `expo-go`, runtime `exposdk:58.0.0`, plataformas android+ios y último update reciente; la lista de ramas coincide. No verificable por este spoke sin credenciales; el endpoint público de manifest responde 200 con `channel-name=expo-go`. |
| **P1-2** Blur Android no efectivo (`blurTarget` ausente) | **RESUELTO (código)** | `expo/src/components/Glass.tsx:85-88` documenta que `expo-blur` en Android requiere `BlurTargetView` y ahora usa `const useBlur = blur && Platform.OS === 'ios'`; se eliminó `blurMethod` y `BlurView` solo se renderiza en iOS (`Glass.tsx:108-115`). Android usa relleno translúcido + brillo sin warning de `expo-blur`. Queda pendiente actualizar README/ARCHITECTURE (P2-2): `expo/README.md:8`, `expo/docs/ARCHITECTURE.md:114` y `README.md:101,175` aún mencionan blur nativo en Android. |
| **P1-3** Back Android consumido por `MainShell` bajo `session/[id]` | **RESUELTO** | `expo/src/components/MainShell.tsx:22-35` usa `useFocusEffect(useCallback(...))` importado de `expo-router`, con limpieza `return () => sub.remove()`. El listener solo está activo cuando `MainShell` tiene foco; al enfocar `session/[id]` se elimina y el back Android hace pop nativo. Revisión estática confirmada; no probado en dispositivo. |

### Estado de P2/P3

| Hallazgo | Estado | Nota |
|---|---|---|
| **P2-1** `PanResponder` bloqueando scroll vertical | **RESUELTO en código (pendiente verificación en dispositivo)** | `onPanResponderTerminationRequest: () => true` en los cuatro casos: `ElCauceChart.tsx:142`, `StepPulseChart.tsx:55`, `TideClock.tsx:103`, `InsightsHeatmap.tsx:104`. Debe confirmarse en Expo Go iOS/Android que el scroll vertical sobre los paneles y el scrub/dial conviven correctamente; no se probó en dispositivo. |
| **P2-2** Documentación de publicación desactualizada | **ABIERTO — en curso por hub/T2** | Al cierre de esta comprobación (22:22 UTC): `expo/PUBLISHED.md:1-32` sigue mostrando el túnel anónimo ngrok; `expo/README.md:8,33,61-62`, `README.md:172-173,198`, `expo/AGENTS.md:42`, `expo/docs/ARCHITECTURE.md:114,138,145-146` aún tienen afirmaciones viejas (blur Android, `policy: appVersion`, “No tests found”, túnel como publicación actual). El hub indica que se está actualizando tras el publish final; no bloquea EAS Update, pero debe finalizarse para no publicar evidencia falsa. |
| **P2-3** Iconos splash/favicon y foreground Android | **ABIERTO (advisory)** | Sin cambios en `expo/assets/*.png` ni en `expo/app.json:17-20`: `splash-icon.png`/`favicon.png` siguen siendo idénticos al icono opaco 1024×1024 y `adaptiveIcon.foregroundImage` apunta al icono completo con fondo. No bloquea Expo Go; afecta a futuros EAS Build/tienda. |
| **P2-4** `infoPlist` iOS / red local para builds independientes | **ABIERTO (advisory)** | `expo/app.json:11-14` sigue sin `infoPlist`; no afecta a Expo Go. Revisar para futuro EAS Build/TestFlight (`NSLocalNetworkUsageDescription`, ATS local, `ITSAppUsesNonExemptEncryption: false`). |
| **P3** Lint / tests / gates | **RESUELTO** | `npm run lint` termina silencioso y con **exit 0** (0 errores/warnings; ya no hay los 39 problemas del informe inicial). `npm test -- --runInBand`: **6 suites / 91 tests passed**, exit 0. `npx tsc --noEmit`: **0 errores**, exit 0. `npx expo-doctor`: **20/20 checks passed**. Queda desactualizada la documentación que decía “No tests found”/lint roto (incluido en P2-2). |
| **P3** Nota de fuentes / dispositivo | **ABIERTO (límite)** | Sin cambios en los límites: no hay prueba en iPhone/Android físico ni ejecución real en Expo Go en este entorno; Liquid Glass, gestos, teclado/Modal y háptica quedan por confirmar al abrir el enlace. |

### Comandos de la re-comprobación

| Comando | Resultado |
|---|---|
| `npx expo-updates runtimeversion:resolve --platform ios` | `{"runtimeVersion":"exposdk:58.0.0","fingerprintSources":null,"workflow":"managed"}` |
| `npx expo-updates runtimeversion:resolve --platform android` | `{"runtimeVersion":"exposdk:58.0.0","fingerprintSources":null,"workflow":"managed"}` |
| `npx expo config --type public --json` (resumen) | `sdkVersion: 58.0.0`, `runtimeVersion: exposdk:58.0.0`, `owner: arroyo46s-team`, `updates.url: https://u.expo.dev/faa91577-9e94-4635-a62d-fafd197875e4`, `extra.eas.projectId` idéntico. |
| `npx tsc --noEmit` | **Exit 0**, sin salida (0 errores). |
| `npm test -- --runInBand` | **Test Suites: 6 passed, 6 total; Tests: 91 passed, 91 total**; exit 0. |
| `npm run lint` | **Exit 0**, sin errores ni warnings. |
| `npx expo-doctor` | **20/20 checks passed. No issues detected.** |
| `curl` read-only al manifest endpoint (`?runtime-version=exposdk%3A58.0.0&channel-name=expo-go&platform=ios|android`) | **HTTP 200** en iOS y Android (sin cabeceras de cliente Expo: `text/plain`; el hub reporta `multipart/mixed` con las cabeceras adecuadas y 49/52 assets; CDN de assets no verificado por requerir auth de cliente Expo). |

### Veredicto actualizado

**Listo para EAS Update / publicar.** Los P0/P1 están resueltos y verificados en código/configuración; el runtime resuelto es `exposdk:58.0.0` en iOS y Android, el canal `expo-go` está activo y vinculado a la rama `expo-go` según el hub, y el manifest endpoint responde HTTP 200 para ambas plataformas. La publicación EAS Update ya fue realizada según el hub (group `843013de-3bf6-47bd-85b4-3edc77b061f6`). Queda como seguimiento no bloqueante: finalizar la documentación P2-2 (en curso) y abordar P2-3/P2-4 antes de futuros EAS Build/tienda. **Caveat:** no se ha abierto la app en un dispositivo físico ni ejecutado en Expo Go desde este entorno; la confirmación visual de Liquid Glass, gestos, scroll y háptica sigue siendo manual.

### Cierre del hub — documentación final y publicación definitiva (24 dic 2026, 22:31 UTC)

- **P2-2 — RESUELTO:** `expo/PUBLISHED.md` reescrito para la publicación permanente con EAS Update (enlace, QR, grupo, IDs, evidencia y límites; el túnel ngrok figura como retirado, HTTP 404); `README.md` raíz, `expo/README.md`, `expo/AGENTS.md` y `expo/docs/ARCHITECTURE.md` actualizados sin referencias viejas al túnel, a `policy: appVersion`, al blur nativo en Android ni a «No tests found». `docs/ORCHESTRATION.md` recoge la ronda de normas de la cuenta y la publicación EAS.
- **P2-3 — PARCIAL (advisory para tiendas):** `expo/app.json` usa `./assets/android-icon-foreground.png` (1024×1024 RGBA con el icono al 68,75 % centrado, margen seguro para máscaras adaptativas) y se añadió `expo/assets/icon.svg`. `splash-icon.png`/`favicon.png` siguen siendo la marca opaca 1024×1024; no afecta a Expo Go.
- **P2-4 — RESUELTO (advisory para builds):** `expo/app.json` incluye `ios.infoPlist` con `ITSAppUsesNonExemptEncryption: false`, `NSLocalNetworkUsageDescription` y `NSAppTransportSecurity` (`NSAllowsLocalNetworking` y `NSAllowsArbitraryLoads`) para el bridge local en futuros EAS Build/TestFlight.
- **Publicación definitiva:** desde el árbol limpio del commit `94f7e51f078ed87e1ac0b15480bffe89eb664810` (`main`), `eas update --branch expo-go --environment production --platform all` publicó el grupo **`f34d8688-883c-4c10-9d6e-d4ef7c29f5c0`** (iOS `01a2aa2a-3e14-7a1d-9e4f-c0bdfda79378`, Android `01a2aa2a-3e14-7a37-a4ba-007c15ba1ee7`, runtime `exposdk:58.0.0`, 49/52 assets). `eas channel:list` confirma canal `expo-go` **Active** → rama `expo-go` → grupo `f34d8688-…`. Manifests públicos con cabeceras Expo: HTTP 200 `multipart/mixed` en iOS y Android con los IDs definitivos.
- **Re-comprobación final:** `npm test -- --runInBand` 6 suites / 91 tests; `npm run lint` 0 errores/0 avisos; `npm run typecheck` 0 errores; `npx expo-doctor` 20/20; `runtimeversion:resolve` iOS/Android `exposdk:58.0.0`; `curl` al túnel antiguo `3olzeew-anonymous-8089.exp.direct` → 404.
- **Veredicto final:** **publicada y verificada a nivel de EAS Update/manifest**. Sigue abierto el límite P3 de dispositivo físico (sin iPhone/Android ni apertura real en Expo Go en este entorno) y la descarga de bytes del CDN, que requiere autorización de cliente Expo (`curl` → 403).
