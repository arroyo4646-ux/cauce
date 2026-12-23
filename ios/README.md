# Cauce para iOS

App nativa en SwiftUI para iOS 26 que convierte el consumo de OpenCode en un observatorio de marea: tokens, caché, coste, ritmo y sesiones, en vivo desde el bridge local o con datos de ejemplo.

- **Lenguaje:** Swift 5 (modo de lenguaje Swift 5, `SWIFT_STRICT_CONCURRENCY = minimal`).
- **Mínimo:** iOS 26.0. Xcode 26. Sin paquetes de terceros.
- **Idioma de la interfaz:** español (es-ES). Identificadores en inglés.
- **Bundle:** `dev.cauce.app`. iPhone y iPad (`TARGETED_DEVICE_FAMILY = "1,2"`).

## Cómo abrir y ejecutar

1. Abre `ios/Cauce.xcodeproj` con Xcode 26 o posterior.
2. Elige el esquema compartido **Cauce** y un iPhone o iPad (simulador o dispositivo con iOS 26).
3. Para dispositivo físico, selecciona tu equipo en *Signing & Capabilities* (la firma es automática y `DEVELOPMENT_TEAM` va vacío en el proyecto).
4. Arranca. La app abre en la pantalla de bienvenida.

No hay que añadir archivos al proyecto a mano: el target usa un `PBXFileSystemSynchronizedRootGroup` con `path = Cauce`, de modo que **todo lo que se añada bajo `ios/Cauce/` se incluye solo** (los `.swift` se compilan; `Assets.xcassets` y los `.json` de recursos se copian al bundle).

`Config/Info.plist` vive fuera de `Cauce/` a propósito (`INFOPLIST_FILE = Config/Info.plist`, `GENERATE_INFOPLIST_FILE = NO`) para que el grupo sincronizado no lo copie como recurso.

## Conectar con el bridge

El bridge se ejecuta en el mismo equipo que OpenCode (por defecto en el puerto `8787`):

```bash
cd bridge
npm start          # http://0.0.0.0:8787
# opcional: CAUCE_TOKEN=... npm start
```

En la app, pulsa **Conectar mi OpenCode** e introduce:

- Simulador iOS en la misma máquina: `http://localhost:8787` o `http://127.0.0.1:8787`.
- iPhone/iPad en la red local: `http://<IP-LAN-del-equipo>:8787`, por ejemplo `http://192.168.1.42:8787`.
- Token: solo si el bridge define `CAUCE_TOKEN`. Se guarda en el llavero (`KeychainStore`, servicio `dev.cauce.app`, cuenta `bridge-token`), nunca en `UserDefaults`.

La app pide permiso de red local la primera vez (texto en `NSLocalNetworkUsageDescription`). `NSAppTransportSecurity` permite HTTP en la red local porque el bridge de desarrollo sirve HTTP sin TLS. El onboarding se puede probar sin bridge con **Explorar con datos de ejemplo**.

### Datos de ejemplo

El bridge genera los JSON sintéticos con `npm run demo` y los copia a `ios/Cauce/Resources/Demo/`:

```
demo-today.json  demo-7d.json  demo-30d.json  demo-all.json  demo-session-details.json
```

`DemoData` los busca en el subdirectorio `Demo`, luego en la raíz del bundle (los grupos sincronizados copian los JSON planos) y luego en `Resources/Demo`. Si los archivos faltan, la app muestra un panel de error en español en lugar de romperse.

## Estructura

```
ios/
├── Cauce.xcodeproj/
│   ├── project.pbxproj                      # objectVersion 77, grupo sincronizado "Cauce"
│   └── xcshareddata/xcschemes/Cauce.xcscheme
├── Config/Info.plist
├── README.md
└── Cauce/
    ├── App/
    │   ├── CauceApp.swift                   # @main, inyecta CauceStore
    │   ├── RootView.swift                   # OceanBackdrop + fase onboarding/principal + tasks
    │   └── MainTabView.swift                # TabView nativo (Ahora, Sesiones, Análisis, Ajustes)
    ├── Core/
    │   ├── Models.swift                     # contrato de docs/API.md (Codable, Hashable, Sendable)
    │   ├── Formatters.swift                 # CauceFormat (es-ES)
    │   ├── CauceAPI.swift                   # cliente async del bridge
    │   ├── DemoData.swift                   # carga de los JSON de ejemplo
    │   ├── SettingsStore.swift              # preferencias en UserDefaults
    │   ├── KeychainStore.swift              # token en el llavero
    │   ├── CauceStore.swift                 # @MainActor @Observable: estado, carga, polling, caché
    │   └── Haptics.swift                    # CauceHaptics
    ├── DesignSystem/
    │   ├── Theme.swift                      # colores dinámicos Marea/Amanecer, tipografía, animaciones
    │   ├── Glass.swift                      # cauceGlassPanel/Capsule, CauceChip(s), CauceIconButton
    │   ├── OceanBackdrop.swift              # MeshGradient + contornos + brillos
    │   ├── FlowRibbon.swift                 # corrientes luminosas con gota coral
    │   └── Components.swift                 # DeltaPill, ModelOrb, PulseDot, CauceSkeleton, SectionTitle, estados, BrandMark
    ├── Features/
    │   ├── Onboarding/                      # OnboardingView + ConnectionSheet (superficie de persuasión)
    │   ├── Settings/                        # SettingsView
    │   ├── Home/HomeView.swift              # (lo sustituye el spoke de Home)
    │   ├── Sessions/                        # (lo sustituye el spoke de Sesiones)
    │   └── Insights/InsightsView.swift      # (lo sustituye el spoke de Análisis)
    └── Resources/
        ├── Assets.xcassets/                 # AppIcon (1024), AccentColor
        └── Demo/                            # JSON de ejemplo (los genera el bridge)
```

## Cómo funcionan los datos

- **`CauceStore`** es la única fuente de verdad (`@MainActor @Observable`). Inyectado con `.environment(store)` en `CauceApp`.
- **`bootstrap()`** hidrata preferencias, y si el onboarding ya se completó entra en `.main` y carga demo o los rangos clave (`.today`, `insightsRange`, `.all`). No bloquea la interfaz: las vistas muestran esqueletos.
- **`enterDemo()`** carga los cuatro snapshots de ejemplo y ajusta el estado a `.demo`.
- **`connect(serverURL:token:)`** normaliza la URL, comprueba `/api/health`, mide latencia y verifica el acceso a datos pidiendo el snapshot de hoy *antes* de guardar nada. Solo si todo va bien persiste URL/token/preferencias, limpia la caché anterior, entra en `.main` y carga `insightsRange` y `.all`. Si falla, devuelve un mensaje en español y no cambia el estado.
- **`load(_:force:)`** nunca lanza. Si falla, conserva el snapshot anterior, guarda el mensaje en `errors[range]` y, si no había nada en memoria, recurre al snapshot en caché. En modo demo lee `DemoData`.
- **`refreshAll(force:)`** recarga `.today`, `insightsRange` y `.all` en paralelo y hace una comprobación silenciosa de salud. Es lo que usa `.refreshable`.
- **`loadDetail(id:)`** devuelve la caché en memoria, o pide el detalle al bridge / `demo-session-details.json`. Devuelve `nil` si falla.
- **`pingLive()`** expone `.checking` y luego `.online(latencyMs:)` u `.offline(mensaje)`; en demo se queda en `.demo`.
- **`startPolling()`** es un bucle cancelable que cada `refreshSeconds` (o 60 s si es Manual) refresca `.today` e `insightsRange` solo si está en `.main`, en vivo y con auto-refresco activo.

### Caché offline (modo en vivo)

Los snapshots en vivo se guardan en `Application Support/Cauce/cache/snapshot-<range>.json` (nunca en Documents). Al arrancar sin red se muestran los últimos datos y `isOfflineWithCache` pasa a `true` cuando el health check falla; `lastSyncAt` se rellena con la fecha del archivo.

### Convenciones de estado para las pantallas

| Situación | Cómo detectarla |
|---|---|
| Cargando por primera vez | `store.snapshots[range] == nil && store.loadingRanges.contains(range)` |
| Datos disponibles | `store.snapshots[range] != nil` (aunque `errors[range]` tenga un mensaje de un refresco fallido) |
| Error sin datos | `store.snapshots[range] == nil && store.errors[range] != nil` → `CauceErrorPanel` |
| Offline con datos añejos | `store.isOfflineWithCache` → franja «Sin conexión · últimos datos…» usando `store.lastSyncAt` |
| Sin datos y sin error | `CauceEmptyState` |

`errors[range]` puede ser no nulo mientras se sigue mostrando un snapshot antiguo: pinta los datos si el snapshot existe y reserva el panel de error para cuando no hay snapshot.

### Preferencias y secretos

- `UserDefaults` (claves `cauce.*`): `serverURL`, `hasCompletedOnboarding`, `isDemo`, `insightsRange`, `monthlyGoalMillions` (por defecto 600; 100…3000 en pasos de 100), `refreshSeconds` (por defecto 15; solo 0/5/15/30), `appearance`, `hapticsEnabled` (por defecto sí).
- Llavero: solo el token del bridge.
- `logoutToOnboarding()` vuelve al onboarding, limpia snapshots, detalles, errores y estado de conexión en memoria, pero conserva URL y token para poder precargar el formulario.

## Sistema de diseño

- **Paleta:** `Color.cauce*` dinámica (UIColor con proveedor de traits) con los hex de `DESIGN.md`: Marea (oscuro) y Amanecer (claro). Alias de datos: `cauceTokenCache = cauceTeal`, `cauceTokenInput = cauceAqua`, `cauceTokenOutput = cauceCoral`, `cauceTokenReasoning = cauceAmber`, `cauceTokenCacheWrite = cauceSky`.
- **Tipografía:** `Font.cauceDisplay(_:relativeTo:weight:)` (SF Rounded escalado con `UIFontMetrics`), `Font.cauceRounded(_:weight:)`, `Font.cauceBody(_:weight:)`. Para cifras gigantes suele ser mejor `@ScaledMetric` + `.system(size:weight:design:.rounded)`.
- **Cristal:** `cauceGlassPanel(cornerRadius:tint:)` usa `.glassEffect(.regular.tint(...), in: .rect(cornerRadius:))` + una sombra suave; `cauceGlassCapsule(tint:interactive:)` usa `.capsule`. Ambos caen a relleno sólido con `accessibilityReduceTransparency`.
- **Movimiento:** `OceanBackdrop`, `FlowRibbon`, `PulseDot` y `CauceSkeleton` se congelan con `accessibilityReduceMotion`; las transiciones usan `Animation.cauceSpring`/`.cauceSoft` o `.opacity` con movimiento reducido.
- **Háptica:** `CauceHaptics.selection/impact/success/warning/error(enabled:)`; pasa siempre `store.hapticsEnabled`.

## Accesibilidad

- Controles táctiles de 44 pt como mínimo (chips con área de 44 aunque su cápsula mida 36; botones de icono de 44).
- Dynamic Type en textos y titulares; los layouts hacen wrap o scroll en pantallas pequeñas.
- Etiquetas de VoiceOver en español en controles, estados y decoraciones ocultas (`OceanBackdrop`, `FlowRibbon`, `ModelOrb`, `PulseDot`, `CauceSkeleton`, `BrandMark`).
- Reduce Motion y Reduce Transparency respetados en todo el sistema de diseño.

## Estado de validación en este entorno

Este repositorio se construyó en una máquina Linux **sin Xcode ni SDK de iOS**, por lo que **la app no se ha compilado ni ejecutado en Xcode/Simulador todavía**. Lo que sí se comprobó:

- Todos los `.swift` se analizaron con `tree-sitter-swift` (0 nodos de error).
- `project.pbxproj` se analizó con el parser `xcode` de npm: 17 objetos, IDs de 24 hex únicos, todas las referencias resueltas, ajustes requeridos presentes en las cuatro configuraciones.
- `Config/Info.plist` y `Cauce.xcscheme` se validaron como XML/plist; los `Contents.json` como JSON; el esquema apunta al `BlueprintIdentifier` del target.
- La lógica de `CauceFormat` se contrastó a mano con los ejemplos del brief.

Al abrir por primera vez en Xcode 26 conviene compilar y revisar especialmente los gestos de cristal líquido y el render de `OceanBackdrop`/`FlowRibbon` en dispositivo o simulador reales.
