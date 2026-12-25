import SwiftUI

/// Ajustes: inset-grouped glass sections over the ocean ground.
/// Native controls (Toggle, segmented Picker, Stepper, confirmationDialog) with coral tint.
@MainActor
struct SettingsView: View {
    @Environment(CauceStore.self) private var store

    @State private var showConnectionSheet = false
    @State private var showResetDialog = false

    private let githubURL = URL(string: "https://github.com/arroyo4646-ux/cauce")

    var body: some View {
        NavigationStack {
            ZStack {
                OceanBackdrop()

                ScrollView(showsIndicators: false) {
                    VStack(alignment: .leading, spacing: 22) {
                        connectionSection
                        goalSection
                        appearanceSection
                        interactionSection
                        privacySection
                        aboutSection
                    }
                    .padding(.horizontal, 20)
                    .padding(.top, 6)
                    .padding(.bottom, 36)
                    .frame(maxWidth: 620)
                    .frame(maxWidth: .infinity)
                }
            }
            .navigationTitle("Ajustes")
            .sheet(isPresented: $showConnectionSheet) {
                ConnectionSheet(mode: .edit)
            }
            .confirmationDialog(
                "¿Volver a la introducción?",
                isPresented: $showResetDialog,
                titleVisibility: .visible
            ) {
                Button("Volver a la introducción", role: .destructive) {
                    store.logoutToOnboarding()
                }
                Button("Cancelar", role: .cancel) { }
            } message: {
                Text("Volverás a la pantalla de bienvenida. Los datos en caché dejarán de mostrarse hasta que vuelvas a conectar.")
            }
        }
    }

    // MARK: - Conexión

    private var connectionSection: some View {
        sectionGroup("Conexión") {
            statusRow
            hairline
            serverRow
            hairline
            editConnectionButton
            hairline
            demoRow
            hairline
            refreshPicker
            hairline
            checkNowButton
        }
    }

    private var statusTitle: String {
        if store.isDemo { return "Datos de ejemplo" }
        return store.connectionStatus.label
    }

    private var statusDetail: String? {
        if store.isDemo { return "Los datos de ejemplo no necesitan conexión." }
        if case .unknown = store.connectionStatus {
            return store.isLive ? "Pulsa «Comprobar ahora» para medir la latencia." : nil
        }
        return store.connectionStatus.detail
    }

    private var statusColor: Color {
        if store.isDemo { return .cauceAmber }
        return store.connectionStatus.color
    }

    private var statusRow: some View {
        row {
            HStack(alignment: .center, spacing: 10) {
                PulseDot(
                    color: store.connectionStatus.color,
                    active: store.connectionStatus.isPulsing && !store.isDemo,
                    size: 8
                )
                VStack(alignment: .leading, spacing: 2) {
                    Text(statusTitle)
                        .font(.cauceRounded(.subheadline, weight: .semibold))
                        .foregroundStyle(statusColor)
                        .fixedSize(horizontal: false, vertical: true)
                    if let detail = statusDetail {
                        Text(detail)
                            .font(.cauceBody(.caption))
                            .foregroundStyle(Color.cauceMuted)
                            .fixedSize(horizontal: false, vertical: true)
                    }
                }
                Spacer(minLength: 8)
                if store.connectionStatus.isChecking && !store.isDemo {
                    ProgressView()
                        .controlSize(.small)
                        .tint(Color.cauceCoral)
                }
            }
            .accessibilityElement(children: .combine)
        }
    }

    private var serverRow: some View {
        let value = store.serverURLString.isEmpty ? "Sin configurar" : store.serverURLString
        return row {
            HStack(spacing: 12) {
                Text("Servidor")
                    .font(.cauceBody(.subheadline))
                    .foregroundStyle(Color.cauceInk)
                Spacer(minLength: 8)
                Text(value)
                    .font(.cauceBody(.footnote))
                    .foregroundStyle(Color.cauceMuted)
                    .lineLimit(1)
                    .truncationMode(.middle)
                    .multilineTextAlignment(.trailing)
            }
            .accessibilityElement(children: .combine)
            .accessibilityLabel(Text("Servidor: \(value)"))
        }
    }

    private var editConnectionButton: some View {
        Button {
            showConnectionSheet = true
        } label: {
            row {
                HStack(spacing: 10) {
                    Image(systemName: "network")
                        .font(.system(size: 14, weight: .semibold))
                        .foregroundStyle(Color.cauceCoral)
                    Text("Editar conexión")
                        .font(.cauceBody(.subheadline, weight: .semibold))
                        .foregroundStyle(Color.cauceCoral)
                    Spacer(minLength: 8)
                    Image(systemName: "chevron.right")
                        .font(.system(size: 12, weight: .semibold))
                        .foregroundStyle(Color.cauceFaint)
                }
                .contentShape(Rectangle())
            }
        }
        .buttonStyle(.plain)
        .accessibilityLabel(Text("Editar conexión"))
        .accessibilityHint(Text("Abre el formulario para cambiar la dirección o el token del bridge"))
    }

    private var demoRow: some View {
        row {
            Toggle(isOn: Binding(
                get: { store.isDemo },
                set: { newValue in
                    if newValue {
                        Task { @MainActor in
                            await store.switchToDemoFromSettings()
                        }
                    } else {
                        // Turning demo off requires a live bridge; reconnect through the sheet.
                        showConnectionSheet = true
                    }
                }
            )) {
                VStack(alignment: .leading, spacing: 2) {
                    Text("Usar datos de ejemplo")
                        .font(.cauceBody(.subheadline))
                        .foregroundStyle(Color.cauceInk)
                    Text("Métricas sintéticas, sin conexión")
                        .font(.cauceBody(.caption))
                        .foregroundStyle(Color.cauceMuted)
                }
            }
            .tint(.cauceCoral)
            .accessibilityLabel(Text("Usar datos de ejemplo"))
            .accessibilityHint(Text("Al desactivarlo se abre la conexión con tu bridge"))
        }
    }

    private var refreshPicker: some View {
        row {
            VStack(alignment: .leading, spacing: 8) {
                Text("Actualizar cada")
                    .font(.cauceBody(.subheadline))
                    .foregroundStyle(Color.cauceInk)
                Picker(
                    "Actualizar cada",
                    selection: Binding(
                        get: { store.refreshSeconds },
                        set: { store.setRefreshSeconds($0) }
                    )
                ) {
                    Text("5 s").tag(5)
                    Text("15 s").tag(15)
                    Text("30 s").tag(30)
                    Text("Manual").tag(0)
                }
                .pickerStyle(.segmented)
                .tint(.cauceCoral)
                .accessibilityLabel(Text("Actualizar cada"))
                Text("En modo en vivo refresca Ahora, Análisis y Sistema. Manual desactiva el auto-refresco.")
                    .font(.cauceBody(.caption))
                    .foregroundStyle(Color.cauceMuted)
                    .fixedSize(horizontal: false, vertical: true)
            }
        }
    }

    private var isCheckingLive: Bool {
        store.connectionStatus.isChecking && !store.isDemo
    }

    private var canPing: Bool {
        !store.isDemo && store.normalizedServerURL != nil && !isCheckingLive
    }

    private var checkNowButton: some View {
        Button {
            Task { @MainActor in
                await store.pingLive()
            }
        } label: {
            row {
                HStack(spacing: 10) {
                    if isCheckingLive {
                        ProgressView()
                            .controlSize(.small)
                            .tint(Color.cauceCoral)
                    } else {
                        Image(systemName: "arrow.clockwise")
                            .font(.system(size: 14, weight: .semibold))
                            .foregroundStyle(store.isDemo ? Color.cauceFaint : Color.cauceCoral)
                    }
                    Text("Comprobar ahora")
                        .font(.cauceBody(.subheadline, weight: .semibold))
                        .foregroundStyle(store.isDemo ? Color.cauceFaint : Color.cauceCoral)
                    Spacer(minLength: 8)
                    if store.isDemo {
                        Text("No hace falta en modo demo")
                            .font(.cauceBody(.caption))
                            .foregroundStyle(Color.cauceMuted)
                            .lineLimit(1)
                            .minimumScaleFactor(0.8)
                    }
                }
                .contentShape(Rectangle())
            }
        }
        .buttonStyle(.plain)
        .disabled(store.isDemo || store.normalizedServerURL == nil || isCheckingLive)
        .accessibilityLabel(Text("Comprobar ahora"))
        .accessibilityHint(Text(store.isDemo
            ? "Los datos de ejemplo no necesitan conexión"
            : "Comprueba la conexión con el bridge y mide la latencia"))
    }

    // MARK: - Objetivo

    private var goalSection: some View {
        sectionGroup("Objetivo") {
            row {
                Stepper(
                    value: Binding(
                        get: { store.monthlyGoalMillions },
                        set: { store.setMonthlyGoal($0) }
                    ),
                    in: 100...3000,
                    step: 100
                ) {
                    HStack(spacing: 12) {
                        VStack(alignment: .leading, spacing: 2) {
                            Text("Objetivo mensual")
                                .font(.cauceBody(.subheadline))
                                .foregroundStyle(Color.cauceInk)
                            Text("Referencia para la Marea del mes")
                                .font(.cauceBody(.caption))
                                .foregroundStyle(Color.cauceMuted)
                        }
                        Spacer(minLength: 8)
                        Text("\(store.monthlyGoalMillions) M tokens")
                            .font(.cauceRounded(.subheadline, weight: .semibold))
                            .foregroundStyle(Color.cauceInk)
                            .monospacedDigit()
                            .contentTransition(.numericText(value: Double(store.monthlyGoalMillions)))
                            .animation(.cauceSoft, value: store.monthlyGoalMillions)
                    }
                }
                .tint(.cauceCoral)
                .accessibilityLabel(Text("Objetivo mensual"))
                .accessibilityValue(Text("\(store.monthlyGoalMillions) millones de tokens"))
            }
        }
    }

    // MARK: - Apariencia

    private var appearanceSection: some View {
        sectionGroup("Apariencia") {
            row {
                VStack(alignment: .leading, spacing: 8) {
                    Picker(
                        "Apariencia",
                        selection: Binding(
                            get: { store.appearance },
                            set: { store.setAppearance($0) }
                        )
                    ) {
                        ForEach(AppearanceMode.allCases) { mode in
                            Text(mode.label).tag(mode)
                        }
                    }
                    .pickerStyle(.segmented)
                    .tint(.cauceCoral)
                    .accessibilityLabel(Text("Apariencia"))
                    Text("Marea es el tema oscuro de noche; Amanecer, el claro de mañana.")
                        .font(.cauceBody(.caption))
                        .foregroundStyle(Color.cauceMuted)
                        .fixedSize(horizontal: false, vertical: true)
                }
            }
        }
    }

    // MARK: - Interacción

    private var interactionSection: some View {
        sectionGroup("Interacción") {
            row {
                Toggle(isOn: Binding(
                    get: { store.hapticsEnabled },
                    set: { store.setHapticsEnabled($0) }
                )) {
                    VStack(alignment: .leading, spacing: 2) {
                        Text("Respuesta háptica")
                            .font(.cauceBody(.subheadline))
                            .foregroundStyle(Color.cauceInk)
                        Text("Vibración suave al elegir rangos y al conectar")
                            .font(.cauceBody(.caption))
                            .foregroundStyle(Color.cauceMuted)
                    }
                }
                .tint(.cauceCoral)
                .accessibilityLabel(Text("Respuesta háptica"))
            }
        }
    }

    // MARK: - Privacidad

    private var privacySection: some View {
        sectionGroup("Privacidad") {
            VStack(alignment: .leading, spacing: 10) {
                Text("Cauce lee tu base de datos de OpenCode en modo solo lectura. Los prompts y el contenido de los mensajes nunca salen de tu equipo.")
                    .font(.cauceBody(.footnote))
                    .foregroundStyle(Color.cauceMuted)
                    .fixedSize(horizontal: false, vertical: true)
                Text("Los datos viajan solo por tu red local.")
                    .font(.cauceBody(.footnote, weight: .medium))
                    .foregroundStyle(Color.cauceInk)
                    .fixedSize(horizontal: false, vertical: true)
            }
            .padding(.vertical, 14)
            .frame(maxWidth: .infinity, alignment: .leading)
            .accessibilityElement(children: .combine)
        }
    }

    // MARK: - Acerca de

    private var aboutSection: some View {
        sectionGroup("Acerca de") {
            row {
                HStack(spacing: 8) {
                    Text("Cauce")
                        .font(.cauceBody(.subheadline))
                        .foregroundStyle(Color.cauceInk)
                    Spacer(minLength: 8)
                    Text("Versión 1.0")
                        .font(.cauceBody(.footnote))
                        .foregroundStyle(Color.cauceMuted)
                }
                .accessibilityElement(children: .combine)
                .accessibilityLabel(Text("Cauce, versión 1.0"))
            }
            hairline
            row {
                Text("Requiere iOS 26 o posterior")
                    .font(.cauceBody(.footnote))
                    .foregroundStyle(Color.cauceMuted)
            }
            hairline
            if let githubURL {
                Link(destination: githubURL) {
                    row {
                        HStack(spacing: 10) {
                            Image(systemName: "chevron.left.forwardslash.chevron.right")
                                .font(.system(size: 13, weight: .semibold))
                                .foregroundStyle(Color.cauceAqua)
                            Text("Repositorio en GitHub")
                                .font(.cauceBody(.subheadline, weight: .semibold))
                                .foregroundStyle(Color.cauceInk)
                            Spacer(minLength: 8)
                            Image(systemName: "arrow.up.right.square")
                                .font(.system(size: 14, weight: .semibold))
                                .foregroundStyle(Color.cauceFaint)
                        }
                        .contentShape(Rectangle())
                    }
                }
                .accessibilityLabel(Text("Repositorio en GitHub"))
                .accessibilityHint(Text("Abre el repositorio del proyecto en el navegador"))
                hairline
            }
            Button {
                showResetDialog = true
            } label: {
                row {
                    HStack(spacing: 10) {
                        Image(systemName: "arrow.uturn.backward")
                            .font(.system(size: 13, weight: .semibold))
                            .foregroundStyle(Color.cauceCoral)
                        Text("Volver a la introducción")
                            .font(.cauceBody(.subheadline, weight: .semibold))
                            .foregroundStyle(Color.cauceCoral)
                        Spacer(minLength: 8)
                    }
                    .contentShape(Rectangle())
                }
            }
            .buttonStyle(.plain)
            .accessibilityLabel(Text("Volver a la introducción"))
            .accessibilityHint(Text("Borra los datos en pantalla y vuelve a la pantalla de bienvenida"))
        }
    }

    // MARK: - Building blocks

    private func sectionHeader(_ title: String) -> some View {
        Text(title)
            .font(.cauceRounded(.subheadline, weight: .semibold))
            .foregroundStyle(Color.cauceMuted)
            .padding(.horizontal, 6)
            .frame(maxWidth: .infinity, alignment: .leading)
            .accessibilityAddTraits(.isHeader)
    }

    private func sectionGroup<Content: View>(_ title: String, @ViewBuilder content: () -> Content) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            sectionHeader(title)
            VStack(alignment: .leading, spacing: 0) {
                content()
            }
            .padding(.horizontal, 16)
            .padding(.vertical, 4)
            .frame(maxWidth: .infinity, alignment: .leading)
            .cauceGlassPanel(cornerRadius: 24)
        }
    }

    private func row<Content: View>(@ViewBuilder content: () -> Content) -> some View {
        content()
            .padding(.vertical, 10)
            .frame(minHeight: 48)
            .frame(maxWidth: .infinity, alignment: .leading)
    }

    private var hairline: some View {
        Rectangle()
            .fill(Color.cauceLine)
            .frame(height: 0.75)
            .accessibilityHidden(true)
    }
}
