# Cauce — Design System & Direction

> **Mode:** Operate (monitoring instrument used in flow), with one authored onboarding/persuasion moment.
> **World:** *Observatorio de marea* — a nighttime estuary observatory rendered in glass, ink and bioluminescent water. Not a dark SaaS dashboard; not neon cyberpunk; not generic glassmorphism over random blobs. The background is authored water (a moving bathymetric mesh with contour lines). Glass panels are real instruments floating over it. Coral is the living signal (output, action, now), aqua and deep teal are water and cache, amber is thought (reasoning).

## Direction contract

- **THESIS:** Cauce is a tide observatory for OpenCode usage: data flows like water through glass instruments, and the first screen is a live streamgraph rather than a grid of KPI cards.
- **OWN-WORLD:** Deep estuary ink (#03161C → #062A33), foam text (#F4FBF7), coral (#FF6B47), aqua (#63E6D4), deep teal (#1E8C86), amber (#F6C56A). Heavy rounded numerals, 28 pt continuous glass panels, capsule chips, hairline instrument rows. Light mode "Amanecer" is sea mist and coral dawn, not inverted dark.
- **STORY:** The visitor sees how much OpenCode consumed *today* in two seconds, scrubs the current to inspect any hour, notices what is live, then traces any anomaly into a model and a session. In Análisis they learn their rhythm (tide clock), their cache efficiency and their direction of travel.
- **FIRST VIEWPORT:** Native large title "Ahora" over the ocean ground. Immediately below, **El Cauce** fills the first viewport: a luminous multi-layer streamgraph with the day's total in rounded display figures, a delta pill, a live "ahora" bead and a compact legend. It is data, not decoration.
- **FORM:** Operate mode, native iOS 26 with Liquid Glass (`.glassEffect`, `GlassEffectContainer`, glass button styles, glass tab bar with scroll minimization, zoom navigation transition). Onboarding is the single authored persuasion surface: full-bleed animated current, wordmark, "Mira correr tu OpenCode." and two glass actions.
- **FINISH:** "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance."

## Color tokens

Dynamic `Color` extensions live in `ios/Cauce/DesignSystem/Theme.swift`; web tokens in `web/styles/tokens.css`.

| Role | Dark — Marea | Light — Amanecer | Use |
|---|---|---|---|
| ground top / mid / bottom | `#03161C` / `#062A33` / `#031015` | `#F7FBF7` / `#DCEFEB` / `#E8F1EA` | Ocean backdrop |
| ground glow | `#0B3C44` (teal) + faint coral | `#C7E8E1` + faint peach | Center of mesh / dawn |
| ink | `#F4FBF7` | `#0B2A30` | Primary text, key figures |
| muted | `#A6C4C6` | `#4E6E73` | Secondary text |
| faint | `#76989B` | `#5C7476` | Captions, axes (AA-safe in light mode) |
| line | white 10% | ink 10% | Hairline separators |
| coral (accent / output) | `#FF6B47` | `#C24122` | Primary action, output tokens, "ahora" bead, warnings (light value tuned for AA with white text) |
| aqua (input) | `#63E6D4` | `#0B7D74` | Input tokens, positive signal, live |
| teal (cache) | `#1E8C86` | `#1F7F79` | Cache-read tokens, cache visuals |
| amber (reasoning) | `#F6C56A` | `#8A5D0E` | Reasoning tokens |
| sky (cache write) | `#9DD7EC` | `#356F85` | Cache-write tokens (when non-zero) |
| glass tint (dark) | coral 6% + teal 4% | white 35% + aqua 6% | Panel tint |
| positive / negative | aqua / coral | `#0B7D74` / `#B83A1C` | Delta pills and state |

Semantic mapping for deltas: rising tokens/sessions are painted aqua (more flow, neutral-positive); rising cost or latency is coral (wants attention); falling cost or latency is aqua. Never colour text purely decoratively.

## Typography

- **iOS:** SF Pro for text; SF Rounded for wordmark, display numerals, section titles and hero metrics. No bundled fonts. Use text styles with `.font(.system(.title2, design: .rounded, weight: .bold))`, and `@ScaledMetric(relativeTo:)` for oversized figures (hero 46–54 pt, panel titles 20–22 pt, body 15–17 pt, captions 12–13 pt). Monospaced digits (`.monospacedDigit()`) wherever numbers change live. Tracking ≥ -0.03em (use `.tracking(-0.6)` on 44 pt, not tighter).
- **Web:** Figtree variable (OFL, self-hosted woff2) as the SF-like rounded-humanist companion; `font-variant-numeric: tabular-nums` on data. No second display face.
- **Hierarchy:** one large rounded figure per panel maximum. Section headers are sentence case titles with optional trailing action, never uppercase eyebrows above every block. Spanish sentence case ("Cache", "Tiempo hasta el primer token").

## Shape, surface, elevation

- Panels: continuous rounded rectangles, radius 28 pt (24 for nested modules inside a panel; 16 for small inserts). Small controls are capsules. Do not round every box to a pill.
- Glass: true `.glassEffect(.regular.tint(...), in: .rect(cornerRadius: 28))` for panels that float over the backdrop; `.interactive()` only on tappable glass. Use `GlassEffectContainer` when chips/controls morph or sit tightly together. Reserve glass for instruments and controls; list rows live inside one glass panel per group to avoid glass-on-glass noise.
- No nested glass panels inside glass panels. No 1 pt visible border under a wide soft shadow. Use at most one soft shadow (`black 18–26%, radius 24, y 12–16`) on floating glass clusters; the material does the rest.
- Data modules inside a panel use local fills (`Color.cauceInk.opacity(0.05–0.08)`), hairlines and space — not more glass.
- Touch targets: 44×44 pt minimum. Capsule chips may be 36 pt tall visually but must carry 44 pt hit area with `.contentShape`.

## Motion grammar

1. **Focal moment — "la marea entra":** on first appearance of Ahora, El Cauce reveals left-to-right with a soft spring while the coral bead travels to "ahora"; once settled, layers undulate with tiny amplitude and the bead breathes. In Onboarding the same current draws itself behind the wordmark. This is the only orchestrated entrance.
2. **Continuity:** session row → detail uses `.matchedTransitionSource` + `.navigationTransition(.zoom(sourceID:in:))`. Range changes in Análisis crossfade/morph the tide clock and bars, never reload the screen. Live values roll with `.contentTransition(.numericText(value:))`.
3. **Feedback:** chips and glass buttons respond with native glass interaction; scrubbing El Cauce or the tide clock gives selection haptics and updates a glass callout; pull-to-refresh uses a subtle wave; successful connection gives a soft success haptic. Durations 150–300 ms; spring for physical continuity (`.snappy`, `.bouncy` sparingly).
4. **State, not decoration:** loading uses skeleton panels with a slow wave shimmer; empty states use a calm FlowRibbon and one teaching sentence; offline shows a persistent inline strip "Sin conexión · últimos datos de hace X" rather than a modal.
5. **Reduce Motion:** stop the MeshGradient drift, caustic contours, undulation, sweep, breathing and zoom transitions; use opacity crossfades and static final states. Feedback haptics remain. Charts must be fully readable with motion off.

## Shared component vocabulary

- `OceanBackdrop` — full-screen mesh + canvas contours behind every tab and onboarding.
- `FlowRibbon` — luminous current lines with a coral bead; used in onboarding and empty states.
- `DeltaPill` — arrow + signed percent; `invertGood` for cost/latency. Nil shows "—".
- `ModelOrb` — deterministic liquid-gradient orb per model family; 28–36 pt.
- `CauceSkeleton` — rounded subdued shimmer placeholder.
- `PulseDot` — 8 pt dot with ring pulse for live state.
- Data-colour legend keys: cache = teal, input = aqua, output = coral, reasoning = amber, cache write = sky.

## Screen blueprints

### Onboarding (persuasion surface)
Full-bleed dark or light ocean, no tab bar. Top: icon mark + "Cauce" wordmark. Middle: large two-line headline "Mira correr tu OpenCode." with FlowRibbon behind/below, one paragraph: "Un observatorio en vivo de cada token, caché y sesión. Directo desde tu base de datos local, sin salir de tu red." Bottom: primary glass-prominent button "Conectar mi OpenCode" (coral), secondary glass button "Explorar con datos de ejemplo", privacy caption with lock icon. Connection sheet: title "Conectar OpenCode", server URL field (keyboard `.URL`, no autocapitalization, default `http://192.168.1.42:8787`), optional token SecureField, inline error, primary "Probar y entrar" with progress, "Volver" dismiss.

### Ahora (home)
Native large title "Ahora"; toolbar glass refresh button. Scroll content order:
1. **El Cauce** glass panel (`.impeccable-surface` height 330–360): small caption with today's date; hero figure total tokens today; delta pill vs yesterday; legend dots for Caché / Entrada / Salida / Razonamiento; full-width layered streamgraph (hourly points) with smooth curves, faint hour gridlines, a coral "ahora" bead and vertical hairline; drag scrubbing shows a floating glass chip with hour + token breakdown and selected point marker. Accessibility label summarizes the day.
2. **Signos vitales** horizontal scroll of compact glass capsules (each ~140–160 wide, 76–88 tall): Caché (hit %), TTFT (median ms), Salida (median tok/s), Coste (today $), Herramientas (success %). Asymmetric, no equal card grid. Values use rounded semibold 20–22 pt.
3. **Ahora mismo** panel: if an active session exists, show model orb, title, project, elapsed time, live token count, and a small animated current bar; otherwise calm state "Marea en calma" + "Sin sesiones activas. Última actividad hace X." with FlowRibbon faint.
4. **Corrientes** panel: top 3–4 models as horizontal "strands": name, share %, stacked layered bar (cache/input/output/reasoning), tokens and cost below. Tappable? Not required.
5. **Últimas sesiones**: section title with "Ver todas" button switching to Sesiones tab; 3 compact session rows inside one glass panel. Use `store.selectedTab = .sessions`.
6. Footer line: "Actualizado hace X · cada 15 s" or demo note.

### Sesiones
Native large title "Sesiones", `.searchable` prompt "Título, modelo o proyecto". Sticky range/filter chips: "Todas", "Principales", "Subagentes" (and model filter via horizontal chip row of top models). Grouped by day ("Hoy", "Ayer", "Esta semana", "Anteriores") in one glass panel per group, rows separated by hairlines. Row: `ModelOrb`, title (2 lines max), project + model + time, right-aligned compact tokens + cache %. Active rows show `PulseDot`. NavigationLink value → `SessionDetailView`; zoom transition via shared namespace in SessionsView. Empty search state teaches and offers "Limpiar búsqueda". Pull to refresh.

### Session detail (inline title, back swipe intact)
Scroll: header glass panel (model orb, title, project, model name, status badge, date/time), hero token total + cost + cache pill; "Composición" horizontal stacked bar + key rows with amounts; "Pulso de la sesión" per-step vertical bars stacked by kind with the tallest/most relevant step selectable to show a callout (step #, time, tokens, finish, tools); quick facts row (TTFT, velocidad, pasos, herramientas, éxito); "Herramientas" rows; "Cronología" list of steps (numbered, time, tokens, finish reason, tool chips). Works for a 2-step and a 200-step session.

### Análisis
Native large title "Análisis", toolbar or top content range chips: Hoy · 7 días · 30 días · Todo (44 pt). Content:
1. **Reloj de marea** panel: 24 radial spokes (00–23) sized by tokens, colour gradient teal→aqua→coral for the peak; centre shows either peak summary ("Tu hora pico · 22:00", share) or the dragged/selected hour. Drag around clock selects an hour; haptic tick on change. Below: "Hora pico", "Día pico", "Franja activa".
2. **Lecturas** panel: 3–4 insight rows from `snapshot.insights` (tone dot, title, detail).
3. **Mapa de calor** panel: 7 rows (Lun–Dom) × 24 columns, cells are 8–10 pt rounded squares, sequential teal→aqua→amber→coral scale, hour labels 00/06/12/18. One subtle entrance sweep on range change only.
4. **Eficiencia** instrument ledger (glass panel, rows): Caché hit rate + leverage; Ahorro estimado por caché (if non-null) or "Tokens desde caché"; TTFT mediano; Velocidad de salida; Razonamiento; each row: label + micro-caption, hairline, right value + delta/inline bar.
5. **Actividad** instrument ledger: Tokens por prompt, Tokens por paso, Tiempo activo + tokens/min, Días activos + racha, Éxito de herramientas.
6. **Marea del mes** budget panel: monthly token goal (store.monthlyGoalMillions; default 600 M), progress vs current calendar month (sum from `all` snapshot series for the current month — approximate from daily points; if unavailable use last 30 days labelled clearly), liquid tube fill (animated wave surface), percent, "Vas X % por encima/debajo del ritmo" or "Te queda X", "Ajustar objetivo" switches to Ajustes tab. If goal is 0, show a prompt.
7. **Cartera de modelos** panel: model rows with `ModelOrb`, name, provider, share bar (stacked data colours), share %, tokens, steps, caché %, cost.
8. **Herramientas** panel: top 5 tools: name, calls, success rate, share bar (aqua; coral for failures).
9. **Proyectos** panel: top 5 projects: name, sessions, tokens, share, last activity.
Loading: skeleton panels in same order. Error + no cache: inline error panel with "Reintentar". Empty data: FlowRibbon + explanation. Multi-range: `.task(id: store.insightsRange)` ensures data loaded.

### Ajustes
Native `List` inset-grouped with `.scrollContentBackground(.hidden)` over `OceanBackdrop`. Sections:
- **Conexión**: status row (PulseDot/colour + "En vivo · 32 ms" / "Datos de ejemplo" / "Sin conexión"); "Servidor" value; "Editar conexión" button opens ConnectionSheet prefilled (reconnect); "Usar datos de ejemplo" Toggle (switching to demo enters demo instantly; switching off only allowed if live is configured, else opens ConnectionSheet); "Actualizar cada" Picker (5 s, 15 s, 30 s, Manual); "Comprobar ahora" button → ping.
- **Objetivo**: "Objetivo mensual" Stepper 100…3000 M step 100 with current value.
- **Apariencia**: Picker Sistema / Marea (oscuro) / Amanecer (claro), segmented.
- **Interacción**: "Respuesta háptica" Toggle.
- **Privacidad**: body text: "Cauce lee tu base de datos de OpenCode en modo solo lectura. Los prompts y el contenido de los mensajes nunca salen de tu equipo." + "Los datos viajan solo por tu red local."
- **Acerca de**: "Cauce 1.0", "Requiere iOS 26 o posterior", link "Repositorio en GitHub" (https://github.com/arroyo4646-ux/cauce), "Volver a la introducción" destructive-ish button (resets onboarding; shows confirmation dialog, not modal-first).

## Web preview (design proof)

`web/index.html` is an exhibition-grade stage, not a marketing template: deep ocean ground with animated contour map; left column carries the Cauce manifest (wordmark, large headline "Mira correr tu OpenCode.", concise proof points, screen dock and controls); right column holds an interactive iPhone frame rendering the real app screens with live Canvas charts and CSS glass. On narrow viewports (≤520 px) the device becomes the page full-bleed; the stage manifest is hidden to protect the app's first viewport, and Inicio (onboarding) stays reachable without any destructive reset through Ajustes → «Ver la introducción». Demo data is labelled inside the first viewport («Datos de ejemplo» pill and example copy) and the simulator/captures remain clearly marked as a web design proof. The device must be keyboard-operable and all controls must work: tab switching, session list → detail (back works), ranges, chart scrubbing, theme toggle, motion toggle. No fake metrics; only data from `web/data/*.json` or a connected local bridge.
The preview must pass Impeccable's detector (no gradient text, no eyebrow-on-every-section, no nested glass, no overflow at 390×844, body text ≥ 4.5:1, touch targets ≥ 44 px).

## Provenance & honesty

- App icon and SVG artwork are authored vector drawings in this repo.
- All screenshots in `docs/screenshots/` are captures of the web design proof (`web/`), not iOS Simulator captures. They are labelled as such. Native rendering on device/simulator requires Xcode 26 and has not been executed in this Linux environment.
- Demo data is synthetic; generated by `bridge/scripts/build-demo.mjs` with a fixed seed.
