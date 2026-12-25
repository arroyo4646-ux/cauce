# Revisión estática iOS — Cauce (Spoke 8)

- **Fecha:** 2026-12-23
- **Alcance:** `ios/Cauce/App`, `Core`, `DesignSystem`, `Features/{Onboarding,Home,Sessions,Insights,Settings}`, `Resources/Assets.xcassets`, `Resources/Demo`, `ios/Config/Info.plist`, `ios/Cauce.xcodeproj/project.pbxproj` y `Cauce.xcscheme`.
- **Referencias leídas:** `PRODUCT.md`, `DESIGN.md`, `docs/API.md`, `.opencode/skills/impeccable/reference/ios.md`, `craft-floor.md`.
- **Ownership:** esta revisión solo escribe `docs/reviews/ios-review.md`; no se modificó ningún archivo fuente, proyecto, asset ni documento.

## Método y limitación principal

Revisión **estática** archivo por archivo, actuando como compilador en la cabeza y como QA de diseño/ejecución. Se ejecutaron las comprobaciones de sintaxis y estructura, se contrastó cada modelo `Codable` con los fixtures reales de `ios/Cauce/Resources/Demo`, se verificaron firmas de inicializadores entre archivos, APIs de SwiftUI/Foundation para iOS 26/Xcode 26, concurrencia/MainActor y se recorrieron los blueprints de `DESIGN.md` pantalla por pantalla.

**Limitación principal:** en esta máquina Linux no hay Xcode ni SDK de iOS. **No se ha compilado ni ejecutado la app y no se afirma que compile.** Los resultados de sintaxis/pbxproj no sustituyen a `xcodebuild`; cualquier verificación de APIs de iOS 26 (Liquid Glass, `Tab`, `MeshGradient`, `@Observable`, Swift 5 mode + MainActor) debe confirmarse en Xcode 26.

## Resultado de syntax check y pbxproj

### Syntax check

El script no tiene bit de ejecución (`Permission denied` al invocarlo directamente), por lo que se ejecutó con Node:

```text
$ node /tmp/opencode/check-swift.mjs ios/Cauce
Swift syntax check: 45 files, 0 with errors, 0 error nodes.
```

Salida: 0 errores de sintaxis tree-sitter en 45 archivos Swift.

### pbxproj / scheme / Info.plist

```text
$ python3 tools/validate-pbxproj.py ios/Cauce.xcodeproj/project.pbxproj
OK target Cauce id=CA0CE0000000000000000006 productType=com.apple.product-type.application
OK scheme BlueprintIdentifier matches target id
OK target build configurations: ['Debug', 'Release']
OK: pbxproj, scheme and Info.plist structure look consistent
```

Revisión manual adicional del proyecto:

- `objectVersion = 77`, `preferredProjectObjectVersion = 77`, `CreatedOnToolsVersion = 26.0`, `LastUpgradeCheck = 2600`; coherente con Xcode 26.
- Grupo sincronizado `CA0CE0000000000000000005` con `path = Cauce`, incluido en `fileSystemSynchronizedGroups` del target `CA0CE0000000000000000006`; incluye automáticamente los `.swift`, `Assets.xcassets` y los JSON de `Resources/Demo` (los `.json` se copian planos al bundle, que es lo que contempla `DemoData`).
- Fases `Sources`, `Frameworks` y `Resources` presentes y vacías (correcto con grupos sincronizados).
- `INFOPLIST_FILE = Config/Info.plist`, `GENERATE_INFOPLIST_FILE = NO`, ruta resuelve a `ios/Config/Info.plist`; el plist está fuera de `Cauce/` para no copiarse como recurso.
- `PRODUCT_BUNDLE_IDENTIFIER = dev.cauce.app`, `IPHONEOS_DEPLOYMENT_TARGET = 26.0`, `SWIFT_VERSION = 5.0`, `SWIFT_STRICT_CONCURRENCY = minimal`, `TARGETED_DEVICE_FAMILY = "1,2"`, `SUPPORTED_PLATFORMS = "iphoneos iphonesimulator"`.
- Configuraciones Debug/Release de proyecto y target (`CA0CE...000C/D` y `CA0CE...000E/F`) presentes; lista de configuraciones del target `000B` apunta a `000E/F`.
- Esquema compartido `Cauce.xcscheme` apunta al `BlueprintIdentifier` `CA0CE0000000000000000006`; `BuildableName = Cauce.app` coincide con el producto `CA0CE0000000000000000004`.
- `Info.plist`: `CFBundleDisplayName = Cauce`, `CFBundleDevelopmentRegion = es`, `NSLocalNetworkUsageDescription` presente, `NSAppTransportSecurity` presente, orientaciones iPhone portrait e iPad todas; `UILaunchScreen` vacío válido para SwiftUI.
- Assets: `Assets.xcassets` con `AppIcon.appiconset/Contents.json` (imagen universal iOS 1024×1024) y `AppIcon.png` verificado como PNG 1024×1024 RGB sin canal alfa; `AccentColor.colorset` con variantes claro/oscuro.
- `DEVELOPMENT_TEAM = ""`: no impide compilar para simulador, pero un dispositivo físico requerirá elegir equipo en Xcode (ya documentado en `ios/README.md`).

## Verificación de modelos Codable frente a fixtures y `docs/API.md`

Se inspeccionaron los 4 snapshots (`demo-today.json`, `demo-7d.json`, `demo-30d.json`, `demo-all.json`) y `demo-session-details.json` (76 detalles) con un script de validación de claves, tipos y nulos contra las propiedades Swift.

| Modelo Swift | Fixture / contrato | Resultado |
|---|---|---|
| `Snapshot` | 4 snapshots | OK. Todas las claves requeridas presentes. El fixture incluye `limits` extra; `JSONDecoder` ignora claves desconocidas y `Snapshot` no lo declara (válido). `schemaVersion: Int`, `generatedAt: Double`, `sessionTotal: Int`. |
| `SnapshotRangeInfo`, `SourceInfo` | 4 snapshots | OK. `range.key` ∈ {`today`,`7d`,`30d`,`all`} coincide con `SnapshotRange.rawValue`; `from`/`to` numéricos; `source.kind = "demo"`. |
| `SnapshotSummary` | 4 snapshots | OK. 34 campos coinciden. `medianFirstTokenMs`, `medianStepDurationMs`, `medianOutputSpeed`, `peakHour`, `peakWeekday`, `estimatedCacheSavings` son `Double?`/`Int?`; en los fixtures vienen presentes (no nulos) pero el opcional cubre el `null` que permite la API. |
| `SnapshotDeltas` | 4 snapshots | OK. 9 claves `Double?`; en `demo-all` todas son `null` y decodifican correctamente. |
| `Series`, `SeriesPoint` | 4 snapshots (24/7/30/90 puntos) | OK. `bucket` es `"hour"`/`"day"` (`String`); `label` string; `avgFirstTokenMs` aparece como `null`, `int` y `float` y el modelo es `Double?`. |
| `HourlyPoint`, `WeeklyPoint`, `HeatCell` | 4 snapshots | OK. 24/7/168 entradas; `hour`, `weekday` Int; tokens/costes numéricos; `steps`, `prompts`, `toolCalls` Int. |
| `ModelUsage` | 4 snapshots (8 modelos) | OK. `variant` `String?`, `avgFirstTokenMs` `Double?`, resto coincide; `isFree` Bool. |
| `ProjectUsage`, `ToolUsage` | 4 snapshots | OK. `lastActiveAt` numérico; `ToolUsage.avgDurationMs` `Double?`. |
| `Insight`, `InsightTone` | 4 snapshots (5 insights c/u) | OK. `tone` en fixtures `positive`/`neutral`; `warning` válido por API; el `init(from:)` degrada valores desconocidos a `.neutral`. `value` string (incluye `""` permitido). |
| `SessionSummary`, `SessionModelRef`, `SessionProjectRef`, `SessionStatus` | sesiones de snapshots y `active` | OK. `agent` `String?`; `parentID` `String?` (74 nulos en detalles); `avgFirstTokenMs`/`outputSpeed` `Double?`; `model`/`project` objetos completos; `status` ∈ {`active`,`completed`} en fixtures y el `init(from:)` tolera futuros. |
| `SessionDetail`, `PromptTick`, `Step` | 76 detalles | OK. `prompts` solo `{at: number}`; `steps[].completedAt` siempre presente; `firstTokenMs` `Double?` (12 nulos en detalles); `durationMs`/`outputSpeed` `Double?`; `agent` `String?`; `toolNames` array de strings; `finish` string. |
| Cobertura de detalles | snapshots + `active` vs `demo-session-details.json` | OK. 76/76 ids presentes; 0 ids de sesiones o activas sin detalle (today 11, 7d 21, 30d 39, all 76). |
| `HealthResponse`, `HealthOpenCode` | `docs/API.md` (sin fixture) | OK por contrato: `ok` Bool, `time` numérico, `opencode.connected` Bool, `dbPath`/`version` y `error` opcionales. |

**Conclusión de decodificación:** 0 discrepancias de campos/tipos/nullables/enums entre los modelos Swift y los fixtures/`docs/API.md`. No se detecta ningún campo que haga fallar el decode con los datos incluidos.

---

## P0 — Bloqueantes de compilación

**Ninguno identificado en la revisión estática.** No se encontraron errores de sintaxis, tipos incompatibles claros, etiquetas de inicializador inexistentes, símbolos duplicados ni APIs usadas con firmas incorrectas para iOS 26 según el conocimiento disponible y las firmas contrastadas (`SecureField` con `prompt:`, `Text.foregroundStyle` devolviendo `Text` en iOS 17+, `.buttonStyle(.glass/.glassProminent)`, `.glassEffect(_:in:)`, `.tint(Color?)`, `.tabBarMinimizeBehavior(.onScrollDown)`, `MeshGradient(width:height:points:colors:)`, `matchedTransitionSource`/`.navigationTransition(.zoom(sourceID:in:))`, `onScrollVisibilityChange(threshold:)`, `Path(CGRect)`, `Capsule(style:)`, literales de array en `AccessibilityTraits`, `.onChange(of:)` de dos parámetros).

**Advertencia obligada:** sin Xcode 26 no se puede afirmar que `xcodebuild` pase; lo anterior es una revisión estática, no una compilación. Queda por validar en Xcode la resolución real de `@Observable`/`@MainActor` y las APIs de iOS 26.

---

## P1 — Lógica y ejecución

### P1-1. Carrera de generación entre peticiones en vuelo y cambio de modo/conexión (`CauceStore.swift`)

**Dónde:**
- `ios/Cauce/Core/CauceStore.swift:166-174` (`enterDemo`), `185-243` (`connect`), `205-209` (limpieza de snapshots/caché), `257-308` (`load`), `289-294` (guardado tras `await`), `297-306` (catch), `450-463` (`logoutToOnboarding`), `485-502` (`pollOnce`), `501` (`applyCycleStatus`).

**Problema real:** las tareas de carga en vivo no se cancelan ni se invalidan al cambiar de modo o de conexión. El único control tras el `await` es `guard phase == .main else { return }` (`load` línea 290/298), pero `phase` sigue siendo `.main` cuando se pasa a demo o cuando se reconecta a otro servidor estando ya en `.main`.

Escenarios concretos:
1. **Demo/live:** hay un `load`/`pollOnce` en vivo en vuelo; el usuario activa «Usar datos de ejemplo» (`SettingsView.swift:166-193` → `enterDemo`). `enterDemo` carga los JSON demo y pone `isDemo = true`, pero la respuesta en vivo llega después, pasa el guard de `phase == .main`, y **sobrescribe `snapshots[range]` con datos del bridge real** (`CauceStore.swift:291-294`), además de que `pollOnce` puede aplicar `.online`/`.offline` en `connectionStatus` (`501`) pisando `.demo`. Resultado: la UI etiquetada «Datos de ejemplo» muestra datos reales.
2. **Reconexión:** el usuario edita la conexión desde Ajustes (`ConnectionSheet` modo `.edit`) y guarda una URL/token nuevos mientras un `load` del servidor anterior está en vuelo. `connect` limpia snapshots y caché (`205-209`) y escribe el snapshot `today` nuevo; la respuesta antigua llega después y **sobrescribe `snapshots[range]` y `writeCache(...)`** bajo la nueva configuración (`291-294`), contaminando memoria y caché en disco con datos del servidor anterior.
3. **Logout:** `logoutToOnboarding` pone `connectionStatus = .unknown` (`460`), pero un `pollOnce` en vuelo puede llamar a `applyCycleStatus(status)` (`501`) después y dejar `connectionStatus` en `.online`/`.offline` ya en onboarding.

**Fix exacto:**
1. Añadir en `CauceStore` un contador de generación:
   ```swift
   private var connectionGeneration = 0
   ```
   e incrementarlo al inicio de `connect` (tras validar, antes de limpiar estado), en `enterDemo` y en `logoutToOnboarding` (también al inicio de `bootstrap` si se quiere invalidar).
2. En `load`:
   - Capturar `let generation = connectionGeneration` antes de la petición (antes de `CauceAPI.snapshot`).
   - En éxito sustituir `guard phase == .main else { return }` (`290`) por:
     ```swift
     guard phase == .main, !isDemo, generation == connectionGeneration else { return }
     ```
   - En `catch` sustituir `guard phase == .main else { return }` (`298`) por el mismo guard (y no leer caché en demo).
3. En `pollOnce`, capturar `let generation = connectionGeneration` al inicio y antes de `applyCycleStatus(status)` (`501`) exigir `guard !Task.isCancelled, phase == .main, generation == connectionGeneration, !isDemo else { return }`. Aplicar la misma comprobación de generación a `healthStatus`/`applyCycleStatus` en `refreshAll` y `connect`.
4. Alternativa complementaria: guardar las `Task` de refresco en propiedades y cancelarlas en `connect`/`enterDemo`/`logoutToOnboarding` (la generación sigue siendo necesaria para respuestas ya en vuelo).

### P1-2. `connect` no retorna hasta cargar rangos secundarios y salud; la hoja de conexión queda bloqueada hasta 20 s (`CauceStore.swift`, `ConnectionSheet.swift`)

**Dónde:**
- `ios/Cauce/Core/CauceStore.swift:204-223` (commit y `phase = .main`), `225-243` (espera de `rangeTask`, `allTask` y `healthTask` antes del `return nil`).
- `ios/Cauce/Features/Onboarding/ConnectionSheet.swift:291-300` (espera a `store.connect` antes de `dismiss()`), `280-301` (`startConnect`), `76` (`.interactiveDismissDisabled(isConnecting)`), `246` (botón secundario `.disabled(isConnecting)`).

**Problema real:** `connect` valida salud y snapshot `today`, y ya ha persistido URL/token/fase, pero después **espera** a `load(insightsRange)` y `load(.all)` (timeout de 20 s cada uno, `CauceAPI.swift:112/124`) y a `healthStatus` (10 s). En onboarding, el cambio de fase puede retirar la hoja, pero en **Ajustes → Editar conexión** la fase ya es `.main`, la hoja permanece montada y `ConnectionSheet` mantiene `isConnecting = true` hasta que terminan todos esos rangos. Si `.all` o el rango de Análisis tarda o agota timeout, la hoja muestra el spinner de «Guardar y reconectar», con «Cancelar» deshabilitado y sin poder deslizar para cerrar, aunque la conexión ya sea válida. Además `authFailedThisCycle` puede acabar marcando `connectionStatus` como offline si falla un rango secundario.

**Fix exacto:** en `connect`, tras el commit de estado (después de `CauceHaptics.success` en `223`), devolver `nil` inmediatamente y lanzar las cargas secundarias/health sin bloquear el retorno:

```swift
// ... commit estado, snapshots[.today], phase = .main ...
CauceHaptics.success(enabled: hapticsEnabled)
let generation = connectionGeneration
Task { @MainActor in
    let range = self.insightsRange
    if range != .today {
        await self.load(range, force: true)
    }
}
Task { @MainActor in
    await self.load(.all, force: true)
}
Task { @MainActor in
    let resolved = await self.healthStatus(baseURL: baseURL)
    guard self.phase == .main, !self.isDemo,
          generation == self.connectionGeneration, !Task.isCancelled else { return }
    self.applyCycleStatus(resolved)
}
return nil
```

(La generación es la de P1-1; si se prefiere, guardar esa `Task` para cancelarla en cambios de conexión.) En `ConnectionSheet`, `dismiss()` ocurrirá en cuanto `connect` retorne tras validar y persistir.

---

## P2 — Diseño, accesibilidad y requisitos

### P2-1. Estado «en curso/ahora» falso o congelado con caché offline y en demo

**Dónde:** `HomeNowPanel.swift:9-11` (`activeSession = snapshot.active.first`), `37-45` (`PulseDot(active: true)` fijo), `92-99` (`FlowRibbon` animado), `116-129` (`activityLine`/etiqueta VoiceOver calculadas con `now: snapshot.generatedAt`, no con la hora real); `HomeRecentSessionsPanel.swift:53-62`, `72-74`; `SessionRow.swift:65-73`; `SessionBadges.swift:44-46`.

**Problema:** cuando `store.isOfflineWithCache` está activo (snapshot viejo) o en demo con fecha fijada, `CauceFormat.relative(active.updatedAt, now: snapshot.generatedAt)` sigue devolviendo «ahora» y la UI muestra «en curso · actualizada ahora», `PulseDot` pulsando y «En curso» indefinidamente. Contradice «sin estado falso en vivo» y la franja offline no lo matiza en «Ahora mismo».

**Fix:** pasar a `HomeNowPanel`/filas el estado `isLiveFresh` (p. ej. `store.isLive && !store.isOfflineWithCache && !store.isDemo && now - snapshot.generatedAt < 30_000`), usar `Date()` real o `store.lastSyncAt` para el texto relativo, y cuando no sea fresco: desactivar `PulseDot` (`active: false`), cambiar el título a «Última sesión activa (sin conexión)» o similar y no rotular «en curso · actualizada ahora»; en `HomeRecentSessionsPanel`/`SessionRow`/`SessionStatusPill` usar el mismo criterio de frescura para `PulseDot`/«En curso». En demo, etiquetar explícitamente la sesión como ejemplo si se mantiene la animación.

### P2-2. Contraste AA insuficiente en textos pequeños de la paleta clara («Amanecer»)

**Dónde:** tokens en `DesignSystem/Theme.swift:53-112`; usos de texto pequeño: `Components.swift:236-246` (acción «Ver todas» en coral), `SettingsView.swift:150-152` y `437-441` («Editar conexión», «Volver a la introducción»), `SessionDetailPanels.swift:40-44` (píldora de caché en aqua, `caption`), `SessionBadges.swift:34-56` (estado interrumpido en ámbar, `caption`), `ConnectionSheet.swift:111,158` (placeholder `cauceFaint`), y botones prominentes con texto blanco sobre coral (`cauceOnAccent` claro blanco).

**Medición (relación de contraste WCAG calculada sobre `#FFFFFF` / `#F7FBF7`):**
- `cauceCoral` claro `#E14E2C`: **3,94:1** sobre blanco / **3,77:1** sobre `#F7FBF7` (falla 4,5 en texto normal).
- `cauceAqua`/`caucePositive` claro `#0C8A80`: **4,23:1** / **4,05:1** (falla 4,5).
- `cauceAmber` claro `#B27A16`: **3,69:1** / **3,53:1** (falla 4,5).
- `cauceFaint` claro `#718C8E`: **3,59:1** / **3,44:1** (falla 4,5; además se usa en placeholders de 17 pt y captions).
- `cauceSky` claro `#4B8CA3`: **3,76:1** / **3,60:1**.
- Texto blanco sobre botón coral claro `#E14E2C`: **3,94:1** (justo por debajo de 4,5 para 17 pt semibold).
- La paleta oscura es mayoritariamente conforme en texto (coral 5,23+, aqua 9,69+, amber 9,21+, muted 7,96+, faint 4,73 sobre panel); `cauceTeal` oscuro (3,62 en panel) solo se usa en gráficos/dots, no en texto.

**Fix:** no usar los acentos claros tal cual para texto pequeño. Opciones (elegir una y reflejarla también en `DESIGN.md` si cambian tokens):
- Introducir tokens de texto seguros para modo claro: p. ej. `cauceCoralText = #C24122` (4,93:1 sobre `#F7FBF7`, blanco encima 5,16:1), `cauceAquaText = #0B7D74` (4,79:1), `cauceAmberText = #8A5D0E` (5,50:1), `cauceFaint = #5C7476` (4,77:1), y usar el acento original solo para fills, iconos, dots y cifras grandes ≥ 24 pt bold.
- En botones prominentes, usar el coral de texto seguro como fill (para que el blanco supere 4,5) o aumentar tamaño/peso a cumplir «large text» con margen.
- Para `SessionCachePill`/estado ámbar usar `cauceInk`/texto oscurecido en lugar del acento claro.

### P2-3. Reduce Motion incompleto en transición zoom y animaciones numéricas

**Dónde:**
- `SessionsView.swift:42-45` (`.navigationTransition(.zoom(sourceID: session.id, in: namespace))` incondicional) y `287` (`.matchedTransitionSource`).
- `.animation(.cauceSoft, ...)` / `.contentTransition(.numericText(...))` sin condicionar: `InsightsLedgers.swift:194,204`; `InsightsBudget.swift:146,155,162,168,235,238`; `InsightsTideClock.swift:152,195,233`; `InsightsHeatmap.swift:90,91`; `SettingsView.swift:300-301`.

**Problema:** `DESIGN.md` exige que Reduce Motion detenga el zoom y las animaciones/sweep/breathing, usando crossfade o estado final estático. El `OceanBackdrop`, `FlowRibbon`, `PulseDot`, `CauceSkeleton`, `ElCauceChart`, `StepPulseChart`, presupuesto y gráficos ya lo respetan, pero el zoom de navegación y varias transiciones numéricas/animaciones de estado no.

**Fix:**
- En `SessionsView` condicionar el destino con `@Environment(\.accessibilityReduceMotion)` (ya está declarado en la vista):
  ```swift
  .navigationDestination(for: SessionSummary.self) { session in
      Group {
          if reduceMotion {
              SessionDetailView(session: session)
          } else {
              SessionDetailView(session: session)
                  .navigationTransition(.zoom(sourceID: session.id, in: namespace))
          }
      }
  }
  ```
  y aplicar `.matchedTransitionSource(...)` solo si `!reduceMotion` (o dejar que no se use si no hay transición zoom).
- Añadir `@Environment(\.accessibilityReduceMotion) private var reduceMotion` donde falte (por ejemplo en `SettingsView`) y cambiar cada `.animation(.cauceSoft, value:)` por `.animation(reduceMotion ? nil : .cauceSoft, value:)`, y cada `.contentTransition(.numericText(value:))` por `.contentTransition(reduceMotion ? .opacity : .numericText(value:))` (o `.identity` si se prefiere estático).

### P2-4. «Marea del mes» no implementa el fallback de últimos 30 días

**Dónde:** `InsightsBudget.swift:22-58` (solo suma el mes del `snapshot` recibido), `InsightsView.swift:195-210` (solo pasa `store.snapshots[.all]` y su error); `CauceStore.swift:116-124` tiene un helper `monthlyTokensLast30Days` sin usar. `DESIGN.md:96` exige: «si no está disponible, usar los últimos 30 días etiquetado claramente».

**Problema:** si el snapshot `.all` no está cargado, falla, o su serie no tiene puntos del mes actual (p. ej. actividad histórica en meses anteriores), el panel muestra error/«Sin consumo registrado este mes»/0 % en vez de recurrir a los últimos 30 días del snapshot de 30 días si existe. Además `.all` solo se refresca en bootstrap/connect/pull-to-refresh, no en el polling.

**Fix:** en `InsightsView.budgetSection` pasar también `store.snapshots[.thirtyDays]` (y errores) a `InsightsBudgetPanel`. En `InsightsBudgetMetrics` añadir un modo/etiqueta (`isFallback: Bool`, `periodTitle`): si `.all` falta o no hay puntos del mes actual y existe `thirtyDays`, sumar `thirtyDays.series.points` (o `summary.totalTokens` si se prefiere) y mostrar «Últimos 30 días · …» en el subtítulo/caption, dejando claro que no es el mes natural; el estado de error solo si no hay ni `.all` ni `.thirtyDays`. Reutilizar/adaptar `monthlyTokensLast30Days` para que reciba el snapshot.

### P2-5. Falta la fila «Tokens desde caché» en Eficiencia cuando `estimatedCacheSavings` es `nil`

**Dónde:** `InsightsLedgers.swift:32-40`. `DESIGN.md:94`: «Ahorro estimado por caché (if non-null) or "Tokens desde caché"». `API.md:96`: `estimatedCacheSavings` es `null` para datos reales de OpenCode.

**Problema:** en modo en vivo, `estimatedCacheSavings` siempre será `null`, así que la fila simplemente desaparece y no aparece la alternativa exigida. `summary.cacheReadTokens` está disponible en el contrato.

**Fix:** añadir el `else` en `InsightsEfficiencyPanel`:
```swift
if let savings = summary.estimatedCacheSavings {
    InsightsHairline()
    InsightsLedgerRow(
        label: "Ahorro estimado por caché",
        caption: "estimación con tarifas de ejemplo",
        value: CauceFormat.currency(savings),
        numericValue: savings
    )
} else {
    InsightsHairline()
    InsightsLedgerRow(
        label: "Tokens desde caché",
        caption: "leídos de la caché",
        value: CauceFormat.tokens(summary.cacheReadTokens),
        numericValue: summary.cacheReadTokens,
        meter: summary.cacheHitRate,
        meterColor: .cauceTeal
    )
}
```

### P2-6. «Cronología» trunca a 48 pasos y no refleja la selección de pasos > 47

**Dónde:** `SessionActivityPanels.swift:515-534` (`limit: Int = 48`, `displayed = prefix(limit)`), `542-568` (solo pinta `displayed` y marca `selectedIndex == item.index`); `SessionDetailView.swift:80-84` pasa `limit: 48`.

**Problema:** el blueprint exige que el detalle funcione para una sesión de 200 pasos y que se pueda rastrear cualquier anomalía hasta el paso. El gráfico «Pulso» sí soporta 200 pasos y permite seleccionar uno > 47, mostrando su callout, pero «Cronología» no muestra esos pasos ni resalta el seleccionado; el usuario pierde la mitad o más del historial.

**Fix:** renderizar todos los pasos en `SessionTimelinePanel` con un `LazyVStack(spacing: 0)` dentro de un contenedor/ForEach (el `LazyVStack` solo materializa las filas visibles), eliminando el `prefix(limit)` o sustituyéndolo por paginación explícita («Ver más pasos») que incluya siempre una ventana alrededor de `selectedIndex`; en el subtítulo mostrar `N pasos` y no «Primeros 48 de N pasos». Alternativa mínima: si se mantiene el límite, desplazar la ventana mostrada para incluir `selectedIndex` y cambiar el subtítulo a «Pasos X–Y de N».

### P2-7. Los chips de filtro de Sesiones no son sticky

**Dónde:** `SessionsView.swift:80-106` (`headerMeta`, franja offline, `filterRow` y lista comparten el `VStack` dentro del `ScrollView`); `filterRow` está en `88-91`; blueprint `DESIGN.md:84`: «Sticky range/filter chips».

**Problema:** al hacer scroll por la lista de sesiones, los chips de alcance/modelo y la búsqueda se desplazan fuera de la vista; la blueprint pide chips fijos/sticky.

**Fix:** sacar `filterRow` del `ScrollView` y anclarla bajo la barra de búsqueda, o usar `LazyVStack(pinnedViews: [.sectionHeaders])` con el bloque de filtros como `Section` header, o aplicar `.safeAreaInset(edge: .top, spacing: 0)` sobre el `ScrollView` con `filterRow` sobre fondo de océano/glass; mantener el `padding(.horizontal, 20)` y el desplazamiento horizontal interno de la fila.

### P2-8. Ajustes no usa el `List` inset-grouped nativo pedido por el diseño

**Dónde:** `SettingsView.swift:14-34` (usa `ZStack` + `ScrollView` + `VStack`), `463-474` (`sectionGroup` con `VStack` y `.cauceGlassPanel`), `476-481` (`row`). Blueprint `DESIGN.md:103`: «Native `List` inset-grouped con `.scrollContentBackground(.hidden)` sobre `OceanBackdrop`».

**Problema:** se ha reinventado la estructura de Ajustes con scroll y paneles de cristal propios en lugar del `List` agrupado nativo; se pierden comportamientos nativos de lista (insets, separadores, accesibilidad de secciones, sizing de celdas) y se contradice la blueprint y `reference/ios.md` («Grouped/inset lists for settings-shaped content»).

**Fix:** reemplazar el `ScrollView`/`VStack` por:
```swift
List {
    Section("Conexión") { ... }
    Section("Objetivo") { ... }
    Section("Apariencia") { ... }
    Section("Interacción") { ... }
    Section("Privacidad") { ... }
    Section("Acerca de") { ... }
}
.listStyle(.insetGrouped)
.scrollContentBackground(.hidden)
```
sobre `ZStack { OceanBackdrop(); List... }`; si se quiere estética glass, usar `.listRowBackground(...)`/`Color.clear` por sección o un fondo de grupo consistente con la blueprint, manteniendo los controles nativos (`Toggle`, `Picker(.segmented)`, `Stepper`, `Link`, `Button`) y el `confirmationDialog`.

### P2-9. Huecos de Liquid Glass: sin `GlassEffectContainer`, chips táctiles no interactivos y controles glass dentro de paneles glass

**Dónde:**
- No existe ningún `GlassEffectContainer` en `ios/Cauce` (grep 0 resultados), pese a estar citado en la blueprint (`DESIGN.md:46`, brief de producto). Chips/controles contiguos están en `Glass.swift:112-148` (`CauceRangeChips`), `SessionsView.swift:205-236` (`filterRow`), `HomeVitalsStrip.swift:80-88`, `SessionDetailPanels.swift:410-436`.
- `Glass.swift:92-99`: `CauceChip` no seleccionado usa `cauceGlassCapsule(interactive: false)` aunque es un `Button`; `DESIGN.md:46` pide `.interactive()` en glass táctil y «chips y botones glass responden con interacción glass nativa» (`DESIGN.md:55`).
- Controles glass anidados en paneles glass: `Components.swift:278-294` (`CauceErrorPanel` con `.buttonStyle(.glass)` dentro de su propio `.cauceGlassPanel`), `InsightsBudget.swift:261-278` y `305-319` (`adjustGoalButton`/retry con `.cauceGlassCapsule` dentro del panel glass de `InsightsBudgetPanel` en `100`), `SessionsView.swift:304-324` (botón `.glass` dentro del panel glass del estado vacío).

**Fix:**
- Envolver los grupos de chips/controles contiguos en `GlassEffectContainer(spacing: 8) { ... }` (rango, filtros de sesiones, cápsulas de hechos, signos vitales) y, si se desea morph, `glassEffectID` con namespace; evitar contenedores alrededor de paneles grandes.
- En `CauceChip` pasar `interactive: true` (o usar un estilo de botón glass para chips) en la rama no seleccionada para que el toque tenga respuesta glass nativa.
- Dentro de paneles glass, sustituir botones glass por botones locales con `.fill(Color.caucePanelFill)`, borde `Color.cauceLine` y texto/icono de acento (la blueprint dice que los módulos dentro de un panel usan fills locales, no más glass).

### P2-10. Dynamic Type limitado en etiquetas de Canvas y varios textos fijos

**Dónde:** `StepPulseChart.swift:302` (`Font.system(size: 11, ...)` fijo), `InsightsHeatmap.swift:182,234` (etiquetas de días/horas fijas a 11 pt), `InsightsTideClock.swift:114` (etiquetas cardinales fijas a 12 pt); además hay bastantes `lineLimit(1)` + `minimumScaleFactor` en tarjetas/datos (`HomeVitalsStrip.swift:124-143`, `SessionRow.swift:56-80`, etc.). `ElCauceChart` sí usa `@ScaledMetric` para eje/altura/ancho de callout.

**Problema:** las etiquetas dibujadas en Canvas con tamaño fijo no escalan con el tamaño de texto del usuario; en tamaños de accesibilidad quedan muy pequeñas frente al resto. La blueprint de accesibilidad pide Dynamic Type con `@ScaledMetric` y evitar truncar donde sea práctico.

**Fix:** añadir `@ScaledMetric(relativeTo: .caption) private var labelFontSize: CGFloat = 11` (y otro para 12 pt en el reloj) y pasarlo a los `Font.system(size:)`/`Text` de Canvas, con un tope razonable (p. ej. `min(..., 18)`), ajustando la altura del gráfico/etiquetas si crece; revisar que las etiquetas no se solapen en `accessibilitySize` (alternar a menos etiquetas o abreviar). En tarjetas, permitir 2 líneas o `.fixedSize(horizontal: false, vertical: true)` donde el layout lo permita en lugar de solo reducir escala.

### P2-11. Errores de snapshot ocultos cuando ya hay datos y la salud sigue «online»

**Dónde:** `CauceStore.swift:291-306` guarda `errors[range]` aunque exista snapshot previo; las vistas priorizan el snapshot y no muestran error: `HomeView.swift:60-72` y `79-82`, `InsightsView.swift:121-138`, `SessionsView.swift:56-66` y `83-86`; `CauceStore.swift:65-69` (`isOfflineWithCache` solo es true con `connectionStatus == .offline`).

**Problema:** si el snapshot de un rango falla (500, payload inesperado, timeout del snapshot) pero el health check responde bien, `pollOnce` deja `connectionStatus = .online`; la app sigue mostrando el snapshot antiguo sin franja de «sin conexión», sin aviso de error ni indicación de antigüedad, aunque `errors[range]` tenga mensaje. El usuario cree que los datos son actuales.

**Fix:** exponer en `CauceStore` un estado derivado por rango, p. ej. `func isStale(_ range: SnapshotRange) -> Bool { snapshots[range] != nil && errors[range] != nil }`, y mostrar una franja inline/aviso discreto con el mensaje y «Reintentar» (o la franja de datos desactualizados) encima del contenido cuando `errors[range] != nil` o la frescura supere el umbral, sin sustituir los datos si existen. Alternativa: usar `lastFailureAt[range]` y mostrarlo junto al footer/franja.

### P2-12. `OceanBackdrop` duplicado en cada pantalla (varias mallas animadas simultáneas)

**Dónde:** `RootView.swift:9-10` ya monta `OceanBackdrop`; además lo montan `HomeView.swift:18-19`, `SessionsView.swift:20-21`, `InsightsView.swift:17-18`, `SettingsView.swift:16-17` y `SessionDetailView.swift:25-26`. Cada `OceanBackdrop` crea su propio `TimelineView(.animation(minimumInterval: 1/24))`, `MeshGradient` y `Canvas` de contornos (`OceanBackdrop.swift:22-35`).

**Problema:** en `TabView` puede haber varias pantallas vivas a la vez; se renderizan y animan varias mallas de fondo superpuestas (la de `RootView` queda tapada por la de la pestaña) a 24 fps, gasto innecesario de GPU/batería y doble trabajo en transiciones. La blueprint habla de un `OceanBackdrop` compartido.

**Fix:** dejar un único `OceanBackdrop` en `RootView` y eliminar las copias internas de Home/Sessions/Insights/Settings/SessionDetail (dejando `ZStack` con el contenido o usando fondos transparentes), o bien eliminar el de `RootView` y montar una sola instancia por fase/contenedor de nivel superior (no una por pestaña). En `NavigationStack`, verificar que el fondo raíz se vea a través de las pantallas con `scrollContentBackground(.hidden)`/fondos transparentes.

---

## P3 — Detalles y mejoras baratas

1. **Token no precargado en onboarding tras «Volver a la introducción».** `CauceStore.swift:448-463` conserva `token` con la intención de precargar el formulario (comentario en `448-449` y `ios/README.md:121`), pero `ConnectionSheet.swift:267-278` solo hace `token = store.currentToken()` en `mode == .edit`; en onboarding el `SecureField` queda vacío y, al reconectar, `connect` sobrescribe/borra el token guardado (`CauceStore.swift:212,215`). Fix: en `prefillIfNeeded` rellenar `token = store.currentToken()` también si `mode == .onboarding` y hay token no vacío (el `SecureField` ya lo enmascara), o actualizar el comentario/README si se decide no precargarlo.
2. **`.all` no se refresca en el polling.** `CauceStore.swift:485-502` solo refresca `.today` e `insightsRange`; `SessionsView` y la «Marea del mes» dependen de `.all` (`CauceStore.swift:49-51`, `InsightsView.swift:195-210`) y solo lo recargan en bootstrap/connect/pull-to-refresh; pueden quedar obsoletos en sesiones largas. Fix: incluir `.all` en `pollOnce`/`refreshAll` (aunque sea cada N ciclos) o invalidar `.all` y forzar carga al aparecer Sesiones/Análisis.
3. **Gestos de arrastre con `minimumDistance: 0` dentro de `ScrollView`.** `ElCauceChart.swift:130-144`/`79`, `StepPulseChart.swift:36-41`, `InsightsHeatmap.swift:202-207`, `InsightsTideClock.swift:90-95`: los gestos de arrastre sobre gráficas que ocupan bastante alto pueden competir con el scroll vertical del `ScrollView` al iniciar el dedo sobre la gráfica. Verificar en dispositivo/simulador; si bloquea el scroll, usar `.simultaneousGesture` o `minimumDistance` mayor para el arrastre horizontal/vertical, manteniendo el tap claro.
4. **Decodificación/escritura JSON en el hilo principal.** `DemoData.swift:57-70` decodifica el JSON completo de detalles (~1,1 MB, 76 sesiones) de forma síncrona la primera vez que se abre cualquier detalle en demo; `CauceStore.swift:546-555` codifica/decodifica snapshots para caché en disco en MainActor (`@MainActor`). Puede causar micro-tirones. Fix: mover decodificación/codificación a un `Task.detached`/actor y cachear, o dividir los detalles demo por sesión/índice; escribir la caché en segundo plano.
5. **Código muerto/duplicado.** `CauceStore.swift:84-124` (`monthlyTokensThisMonth`, `monthlyProjection`, `monthlyTokensLast30Days`) no se usa en ninguna vista; `CauceStore.refreshAll` (`312-339`) solo lo usa `bootstrap`; `DemoData.hasBundledSnapshots/resetCache` (`80-88`) y `CauceIconButton` (`Glass.swift:153-176`) no se usan. Reutilizar (p. ej. fallback de presupuesto) o eliminar para reducir superficie de revisión.
6. **Copy/formato menor.** `InsightsLedgers.swift:19` «cache leída / entrada efectiva» → «caché leída / entrada efectiva»; `SessionsView.swift:310` «Limpiar filtros» frente a «Limpiar búsqueda» de la blueprint (`DESIGN.md:84`); `SettingsView.swift:390-394` muestra «Cauce» + «Versión 1.0» frente a «Cauce 1.0» de la blueprint; `CauceFormat.swift:89-99` imprime «220,0 M» / «620,0 M» con decimal `,0` innecesario en cifras ≥ 100 M (se puede recortar el sufijo `,0` para alinear con los ejemplos «25,8 M»).
7. **ATS demasiado amplio.** `Info.plist:27-33` activa `NSAllowsArbitraryLoads = true` globalmente además de `NSAllowsLocalNetworking`. Para una app que solo habla con el bridge en red local, conviene dejar solo `NSAllowsLocalNetworking = true` (y excepciones si hiciera falta para IPs privadas) o documentar por qué se permite HTTP a cualquier host; reduce riesgo de revisión de privacidad/seguridad.
8. **Barra de modelos omite `cacheWriteTokens`.** `HomeCurrentsPanel.swift:122-135` reparte solo cacheRead/input/reasoning/output sobre `model.totalTokens`, que incluye cacheWrite; la barra no suma el 100 % cuando hay escritura de caché. Añadir segmento `cacheWrite` con `.cauceTokenCacheWrite` (como en `ElCauceChart`/`InsightsModelShareBar`) o usar como denominador la suma de los cuatro segmentos.
9. **Toggle «Usar datos de ejemplo» al apagarlo.** `SettingsView.swift:166-193`: aunque haya un bridge live ya configurado, al desactivar demo siempre abre `ConnectionSheet`; la blueprint (`DESIGN.md:104`) dice «switching off only allowed if live is configured, else opens ConnectionSheet». Si hay URL live válida, se podría volver directamente a live (y abrir la hoja solo si no hay configuración); si se mantiene el comportamiento actual, documentarlo en la blueprint.
10. **Zona horaria de demo inconsistente entre pantallas.** `HomeSupport.swift:15-25` y `SessionListSupport.swift:161-174` usan `Calendar.current`, mientras `InsightsSupport.swift:51-71` y `InsightsBudget.swift:24-28` usan la zona del snapshot (`snapshot.range.timezone`); `CauceFormat.dayAndTime/time` (`Formatters.swift:204-235`) usan `Calendar.current`. En demo anclado a `Europe/Madrid`, si el dispositivo está en otra zona, fechas/agrupaciones y presupuesto pueden discrepar. Fix: derivar el calendario/zona del snapshot (`InsightsFormat.calendar(for:)`) en las etiquetas ligadas al snapshot (al menos en demo) o documentar que demo usa la zona del dispositivo.
11. **Cachés estáticos mutables en `DemoData`.** `DemoData.swift:25-26` (`snapshotCache`, `detailsCache`) son estado estático mutable no aislado; en Swift 5 minimal solo dará advertencia de concurrencia, pero en Swift 6 sería error. Anotar `@MainActor` en `DemoData` (solo se usa desde MainActor) o encapsular en un actor/caché thread-safe.

---

## Veredicto

**`bloqueado`**

Motivos: 2 hallazgos **P1** de lógica/ejecución (carrera de respuestas en vuelo al cambiar de modo/conexión, y bloqueo de la hoja de conexión al esperar rangos secundarios antes de retornar de `connect`). No se identificaron **P0** estáticos, pero al no haber Xcode no se afirma que la app compile; los P1 obligan a bloquear hasta corregirlos y validar en Xcode 26. Quedan **12 P2** y **11 P3** para pulir diseño, accesibilidad y requisitos.

---

## Addendum — verificación de correcciones (hub)

- **Fecha:** 2026-12-24
- **Método:** segunda pasada de solo lectura sobre el código actualizado (`git diff` incluido) y ejecución de las mismas comprobaciones estáticas. No se editó código fuente, proyecto ni assets; solo se añade esta sección al informe. Sigue sin haber Xcode en esta máquina: **no se afirma que la app compile**.

### Comprobaciones actualizadas

```text
$ node /tmp/opencode/check-swift.mjs ios/Cauce
Swift syntax check: 45 files, 0 with errors, 0 error nodes.
```

```text
$ python3 tools/validate-pbxproj.py ios/Cauce.xcodeproj/project.pbxproj
OK target Cauce id=CA0CE0000000000000000006 productType=com.apple.product-type.application
OK scheme BlueprintIdentifier matches target id
OK target build configurations: ['Debug', 'Release']
OK: pbxproj, scheme and Info.plist structure look consistent
```

Ambos con exit 0. No se detectan errores de sintaxis ni regresiones de compilación estática en los cambios revisados (`.navigationDestination` con `if/else` es `@ViewBuilder`; `GlassEffectContainer(spacing:content:)` tiene la firma usada; la llamada actualizada a `SessionTimelinePanel` coincide con su init sintetizado; no hay atributos `@MainActor` duplicados).

### P1 resueltos

- **P1-1 — RESUELTO (carrera de generación).** Evidencia: `ios/Cauce/Core/CauceStore.swift:45` (`connectionGeneration`); incremento en `enterDemo` (`170`) y limpieza de `loadingRanges` (`171`); incremento tras validar en `connect` (`211`); incremento en `logoutToOnboarding` (`469`); captura de generación en `load` (`269`), `defer` condicionado (`271-277`), guards de éxito/error (`307`, `315`); `refreshAll` captura y comprueba generación antes de `applyCycleStatus` (`337`, `355`); `pollOnce` captura y comprueba antes de aplicar estado (`506`, `520`); las tareas de salud de `connect` también comprueban generación (`247-249`). Los escenarios demo/live, reconexión y logout quedan cubiertos. *Residual menor no bloqueante:* `loadDetail` (`CauceStore.swift:363+`) sigue sin captura de generación; una respuesta de detalle de una conexión anterior podría repoblar `details[id]`. Se deja como nota P3 (ver abajo).
- **P1-2 — RESUELTO (bloqueo de la hoja de conexión).** Evidencia: `ios/Cauce/Core/CauceStore.swift:232-251` retorna `nil` inmediatamente tras el commit y lanza `Task { @MainActor ... }` para `load(insightsRange)`, `load(.all)` y `healthStatus`, con guard de generación/modo antes de aplicar estado; `ios/Cauce/Features/Onboarding/ConnectionSheet.swift:289-300` recibe el retorno de `connect`, pone `isConnecting = false` y hace `dismiss()`. La hoja ya no espera los rangos secundarios ni el health de confirmación.

### P2 resueltos

- **P2-2 — RESUELTO (contraste paleta clara).** Evidencia: `ios/Cauce/DesignSystem/Theme.swift:62` (`cauceFaint #5C7476`), `71` (`cauceCoral #C24122`), `76` (`cauceAqua #0B7D74`), `81` (`cauceTeal #1F7F79`), `86` (`cauceAmber #8A5D0E`), `91` (`cauceSky #356F85`), `110` (`caucePositive #0B7D74`), `111` (`cauceNegative #B83A1C`); tonos `*Soft` actualizados en coherencia. Medición sobre `#F7FBF7`: coral 4,93:1, aqua/positive 4,79:1, teal 4,60:1, amber 5,50:1, sky 5,34:1, faint 4,77:1, negative 5,49:1; blanco sobre coral nuevo 5,16:1. Todos ≥ 4,5:1. `DESIGN.md` actualizado en las filas afectadas. *Residual documental:* `DESIGN.md:33` aún muestra `#0C8A80` / `#D14526` en la fila «positive / negative» en vez de `#0B7D74` / `#B83A1C`.
- **P2-5 — RESUELTO (fila «Tokens desde caché»).** Evidencia: `ios/Cauce/Features/Insights/InsightsLedgers.swift:32-51` añade la rama `else` con `label: "Tokens desde caché"`, `value: CauceFormat.tokens(summary.cacheReadTokens)`, medidor de caché; caption corregida a «caché leída / entrada efectiva» en `19`.
- **P2-6 — RESUELTO (Cronología completa).** Evidencia: `ios/Cauce/Features/Sessions/SessionActivityPanels.swift:518-534` elimina `limit` y usa `SessionIndexed.wrap(steps)`; `552` usa `LazyVStack(spacing: 0)`; subtítulo muestra el total de pasos; `ios/Cauce/Features/Sessions/SessionDetailView.swift:80-83` actualiza la llamada sin `limit` (única llamada en el proyecto). La selección de cualquier paso, incluidos índices > 47, queda representable y resaltada.

### P2 resueltos parcialmente

- **P2-3 — PARCIAL.** Resuelto el zoom/matched source condicionado a Reduce Motion en `ios/Cauce/Features/Sessions/SessionsView.swift:42-48` y `287-298`. **Sigue abierto** el resto de P2-3: `.animation(.cauceSoft, ...)`/`.contentTransition(.numericText(...))` incondicionales en `InsightsLedgers.swift`, `InsightsBudget.swift`, `InsightsTideClock.swift`, `InsightsHeatmap.swift` y `SettingsView.swift`.
- **P2-1 — PARCIAL.** Resuelto en `HomeNowPanel`: `ios/Cauce/Features/Home/HomeNowPanel.swift:8` lee el store, `15-17` define `isExample`/`isOfflineStale`, `45-59` muestra `PulseDot(active: !isOfflineStale)`, «Última sesión conocida» + «Sin conexión» o «Datos de ejemplo», `107` congela `FlowRibbon` al estar offline, y `131-153` evita «en curso/ahora» falso en textos y accesibilidad (demo etiquetada como ejemplo). **Sigue abierto** el mismo criterio en `HomeRecentSessionsPanel.swift:53-74`, `SessionRow.swift:65-73` y `SessionBadges.swift:44-46` (filas/estado «En curso» y `PulseDot` con snapshot viejo o demo).
- **P2-9 — PARCIAL.** Resuelto `CauceChip` no seleccionado usando `interactive: true` (`ios/Cauce/DesignSystem/Glass.swift:97`) y `CauceRangeChips` envuelto en `GlassEffectContainer(spacing: 8)` (`131-140`). **Sigue abierto:** otros grupos de chips/controles contiguos sin `GlassEffectContainer` (`SessionsView` filtros, `HomeVitalsStrip`, `SessionQuickFactsStrip`, etc.) y controles glass anidados en paneles glass (`CauceErrorPanel`, `InsightsBudgetPanel`, estado vacío de Sesiones).
- **P2-12 — PARCIAL.** Resuelto el doble fondo raíz+pestaña: `ios/Cauce/App/RootView.swift:11-17` solo monta `OceanBackdrop` en onboarding; en `.main` cada pestaña conserva el suyo. **Sigue abierto:** varias mallas animadas si `TabView` mantiene vivas varias pestañas (cada pantalla conserva su `OceanBackdrop`). *Observación de regresión visual menor:* al quitar el fondo de `RootView` en `.main`, la transición de fase onboarding→main (opacidades cruzadas) puede dejar ver el fondo de ventana durante el crossfade; fix barato: poner `CauceMetrics.backdropGradient` estático detrás del `switch` en `RootView` (sin `TimelineView`) o mantener un único `OceanBackdrop` raíz y quitar los de pestañas.

### P3 resueltos

- **P3-1 — RESUELTO.** `ios/Cauce/Features/Onboarding/ConnectionSheet.swift:275` precarga siempre `token = store.currentToken()` (también en onboarding); se añadió `@MainActor` a `ConnectionSheet`, `OnboardingView` y `SettingsView` sin incidencias.
- **P3-8 — RESUELTO.** `ios/Cauce/Features/Home/HomeCurrentsPanel.swift:127` añade el segmento `cacheWrite` con `.cauceTokenCacheWrite`, de modo que la barra suma cacheRead + cacheWrite + input + reasoning + output sobre `totalTokens`.
- **P3-6 — PARCIAL.** Corregida la caption «caché leída…» (`InsightsLedgers.swift:19`). Siguen abiertos los demás detalles de copy/formato de P3-6 («Limpiar filtros» vs «Limpiar búsqueda», «Versión 1.0» vs «Cauce 1.0», sufijo `,0` en cifras ≥ 100 M).

### Pendiente (P2/P3 abiertos)

- **P2 abiertos:** P2-3 (resto de transiciones numéricas/animaciones), P2-4 (fallback de presupuesto a últimos 30 días), P2-7 (chips sticky en Sesiones), P2-8 (`List` inset-grouped nativo en Ajustes), P2-10 (Dynamic Type en etiquetas de Canvas), P2-11 (errores de snapshot ocultos con datos), y las partes pendientes de P2-1 (filas/estado activo), P2-9 (resto de Liquid Glass) y P2-12 (varias mallas por pestaña).
- **P3 abiertos:** P3-2 (`.all` fuera del polling), P3-3 (gestos `minimumDistance: 0`), P3-4 (decode/escritura JSON en main), P3-5 (código muerto), P3-6 (resto copy/formato), P3-7 (ATS amplio), P3-9 (toggle demo), P3-10 (zona horaria demo), P3-11 (cachés estáticas de `DemoData`).
- **Nuevos residuales menores detectados en la verificación:** `CauceStore.loadDetail` sin generación (respuesta vieja podría repoblar `details`), `DESIGN.md:33` con hex antiguos de `positive/negative`, y riesgo de destello de fondo en la transición onboarding→main al no haber fondo en `RootView` para `.main`.

### Veredicto actualizado

**`publicable con reservas`**

Los dos **P1 están resueltos** con evidencia y no se detectan **P0** ni regresiones bloqueantes en los cambios aplicados. Quedan **P2/P3** abiertos (3 P2 resueltos, 4 P2 parciales, 5 P2 sin tocar; 2 P3 resueltos, 1 P3 parcial y 8 P3 pendientes) y sigue siendo obligatorio compilar y probar en Xcode 26 / Simulador, ya que esta verificación es únicamente estática.

---

## Addendum — ronda Sistema (25 dic 2026)

- **Alcance:** quinta pestaña `AppTab.system` «Sistema» (`ios/Cauce/App/MainTabView.swift`, icono `server.rack`), modelos `SystemInfo*` (`Core/Models.swift`), `CauceAPI.fetchSystemInfo` (`Core/CauceAPI.swift`), estado/load de Sistema con guardas de generación y demo `DemoData.demoSystemInfo` (`Core/CauceStore.swift`, `Core/DemoData.swift`), vistas `Features/System/{SystemView,SystemPanels,SystemSupport,SystemSkeletonView}.swift` y la mención de Sistema en la cadencia de `Features/Settings/SettingsView.swift`.
- **Comprobaciones estáticas:**
  ```text
  $ node /tmp/opencode/check-swift.mjs ios/Cauce
  Swift syntax check: 49 files, 0 with errors, 0 error nodes.
  $ python3 tools/validate-pbxproj.py ios/Cauce.xcodeproj/project.pbxproj
  OK: pbxproj, scheme and Info.plist structure look consistent
  ```
- **Límite:** sin Xcode en esta máquina no se ha compilado ni probado en dispositivo; esta nota es solo estática y **no modifica el veredicto histórico** (`publicable con reservas`). Tampoco se ha probado en iPhone/Android físico la app Expo Go, cuya pestaña Sistema se verificó con Playwright sobre React Native Web contra el bridge real.
