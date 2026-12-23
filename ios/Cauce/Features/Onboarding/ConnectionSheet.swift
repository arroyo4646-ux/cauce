import SwiftUI

enum ConnectionSheetMode: Equatable {
    case onboarding
    case edit
}

/// Focused sub-task: enter the bridge URL and optional token, test the connection and enter.
///
/// Callers only present it: `.sheet(isPresented: $flag) { ConnectionSheet(mode: .onboarding) }`.
/// Presentation modifiers live on this view so onboarding and settings share the same chrome.
struct ConnectionSheet: View {
    let mode: ConnectionSheetMode

    @Environment(CauceStore.self) private var store
    @Environment(\.dismiss) private var dismiss

    @State private var serverURL: String = ""
    @State private var token: String = ""
    @State private var errorMessage: String?
    @State private var isConnecting = false
    @State private var didPrefill = false
    @FocusState private var focusedField: Field?

    private enum Field: Hashable {
        case url
        case token
    }

    init(mode: ConnectionSheetMode) {
        self.mode = mode
    }

    private var trimmedURL: String {
        serverURL.trimmingCharacters(in: .whitespacesAndNewlines)
    }

    private var primaryTitle: String {
        mode == .onboarding ? "Probar y entrar" : "Guardar y reconectar"
    }

    private var secondaryTitle: String {
        mode == .onboarding ? "Volver" : "Cancelar"
    }

    private var tokenHelper: String {
        mode == .edit
            ? "Déjalo vacío si tu bridge no usa CAUCE_TOKEN. Se guarda en el llavero de este dispositivo."
            : "Solo si tu bridge usa CAUCE_TOKEN. Se guarda en el llavero de este dispositivo."
    }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 20) {
                header
                urlSection
                tokenSection
                if let errorMessage {
                    errorBanner(errorMessage)
                }
                actionSection
                privacyNote
            }
            .padding(.horizontal, 24)
            .padding(.top, 30)
            .padding(.bottom, 28)
            .frame(maxWidth: 520)
            .frame(maxWidth: .infinity)
        }
        .scrollDismissesKeyboard(.interactively)
        .scrollBounceBehavior(.basedOnSize)
        .presentationDetents([.large])
        .presentationDragIndicator(.visible)
        .presentationBackground { OceanBackdrop() }
        .interactiveDismissDisabled(isConnecting)
        .onAppear { prefillIfNeeded() }
    }

    // MARK: - Header

    private var header: some View {
        VStack(alignment: .leading, spacing: 10) {
            BrandMark(size: 46)
            Text("Conectar OpenCode")
                .font(.cauceRounded(.title, weight: .bold))
                .foregroundStyle(Color.cauceInk)
                .accessibilityAddTraits(.isHeader)
            Text("Introduce la dirección del bridge que corre junto a OpenCode.")
                .font(.cauceBody(.subheadline))
                .foregroundStyle(Color.cauceMuted)
                .fixedSize(horizontal: false, vertical: true)
        }
    }

    // MARK: - Fields

    private var urlSection: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text("Dirección del bridge")
                .font(.cauceRounded(.subheadline, weight: .semibold))
                .foregroundStyle(Color.cauceInk)
            HStack(spacing: 10) {
                Image(systemName: "network")
                    .font(.system(size: 15, weight: .semibold))
                    .foregroundStyle(Color.cauceAqua)
                    .frame(width: 20)
                TextField(
                    "Dirección del bridge",
                    text: $serverURL,
                    prompt: Text("http://192.168.1.42:8787").foregroundStyle(Color.cauceFaint)
                )
                .font(.cauceBody(.body, weight: .medium))
                .foregroundStyle(Color.cauceInk)
                .tint(Color.cauceCoral)
                .textInputAutocapitalization(.never)
                .autocorrectionDisabled(true)
                .keyboardType(.URL)
                .textContentType(.URL)
                .submitLabel(.go)
                .focused($focusedField, equals: .url)
                .onSubmit { startConnect() }
                .accessibilityLabel(Text("Dirección del bridge"))
            }
            .padding(.horizontal, 14)
            .frame(minHeight: 52)
            .background(
                RoundedRectangle(cornerRadius: 16, style: .continuous)
                    .fill(Color.caucePanelFill)
            )
            .overlay(
                RoundedRectangle(cornerRadius: 16, style: .continuous)
                    .strokeBorder(
                        focusedField == .url ? Color.cauceCoral.opacity(0.75) : Color.cauceLine,
                        lineWidth: 1
                    )
            )
            Text("Incluye el puerto, por ejemplo http://192.168.1.42:8787. Si omites http://, se añade por ti.")
                .font(.cauceBody(.caption))
                .foregroundStyle(Color.cauceMuted)
                .fixedSize(horizontal: false, vertical: true)
        }
    }

    private var tokenSection: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text("Token (opcional)")
                .font(.cauceRounded(.subheadline, weight: .semibold))
                .foregroundStyle(Color.cauceInk)
            HStack(spacing: 10) {
                Image(systemName: "key.fill")
                    .font(.system(size: 14, weight: .semibold))
                    .foregroundStyle(Color.cauceAmber)
                    .frame(width: 20)
                SecureField(
                    "Token (opcional)",
                    text: $token,
                    prompt: Text("Token (opcional)").foregroundStyle(Color.cauceFaint)
                )
                .font(.cauceBody(.body, weight: .medium))
                .foregroundStyle(Color.cauceInk)
                .tint(Color.cauceCoral)
                .textInputAutocapitalization(.never)
                .autocorrectionDisabled(true)
                .submitLabel(.go)
                .focused($focusedField, equals: .token)
                .onSubmit { startConnect() }
                .accessibilityLabel(Text("Token de acceso (opcional)"))
            }
            .padding(.horizontal, 14)
            .frame(minHeight: 52)
            .background(
                RoundedRectangle(cornerRadius: 16, style: .continuous)
                    .fill(Color.caucePanelFill)
            )
            .overlay(
                RoundedRectangle(cornerRadius: 16, style: .continuous)
                    .strokeBorder(
                        focusedField == .token ? Color.cauceCoral.opacity(0.75) : Color.cauceLine,
                        lineWidth: 1
                    )
            )
            Text(tokenHelper)
                .font(.cauceBody(.caption))
                .foregroundStyle(Color.cauceMuted)
                .fixedSize(horizontal: false, vertical: true)
        }
    }

    private func errorBanner(_ message: String) -> some View {
        HStack(alignment: .top, spacing: 10) {
            Image(systemName: "exclamationmark.triangle.fill")
                .font(.system(size: 14, weight: .semibold))
                .foregroundStyle(Color.cauceCoral)
                .padding(.top, 1)
            Text(message)
                .font(.cauceBody(.footnote, weight: .medium))
                .foregroundStyle(Color.cauceInk)
                .fixedSize(horizontal: false, vertical: true)
        }
        .padding(14)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(
            RoundedRectangle(cornerRadius: 16, style: .continuous)
                .fill(Color.cauceCoral.opacity(0.14))
        )
        .overlay(
            RoundedRectangle(cornerRadius: 16, style: .continuous)
                .strokeBorder(Color.cauceCoral.opacity(0.36), lineWidth: 1)
        )
        .accessibilityElement(children: .combine)
        .accessibilityLabel(Text("Error: \(message)"))
    }

    // MARK: - Actions

    private var actionSection: some View {
        VStack(spacing: 12) {
            Button(action: startConnect) {
                HStack(spacing: 8) {
                    if isConnecting {
                        ProgressView()
                            .controlSize(.small)
                            .tint(Color.cauceOnAccent)
                    }
                    Text(primaryTitle)
                        .font(.cauceRounded(.body, weight: .semibold))
                        .foregroundStyle(Color.cauceOnAccent)
                }
                .frame(maxWidth: .infinity, minHeight: 54)
            }
            .buttonStyle(.glassProminent)
            .tint(.cauceCoral)
            .disabled(isConnecting || trimmedURL.isEmpty)
            .accessibilityLabel(Text(primaryTitle))

            Button {
                dismiss()
            } label: {
                Text(secondaryTitle)
                    .font(.cauceRounded(.body, weight: .semibold))
                    .foregroundStyle(Color.cauceInk)
                    .frame(maxWidth: .infinity, minHeight: 50)
            }
            .buttonStyle(.glass)
            .disabled(isConnecting)
            .accessibilityLabel(Text(secondaryTitle))
        }
    }

    private var privacyNote: some View {
        HStack(alignment: .top, spacing: 8) {
            Image(systemName: "lock.shield.fill")
                .font(.system(size: 13, weight: .semibold))
                .foregroundStyle(Color.cauceAqua)
                .padding(.top, 1)
            Text("La conexión viaja solo por tu red local; Cauce no envía nada a Internet. Al conectar por primera vez, iOS te pedirá permiso para acceder a la red local.")
                .font(.cauceBody(.footnote))
                .foregroundStyle(Color.cauceMuted)
                .fixedSize(horizontal: false, vertical: true)
        }
        .accessibilityElement(children: .combine)
    }

    // MARK: - Behaviour

    private func prefillIfNeeded() {
        guard !didPrefill else { return }
        didPrefill = true
        if store.serverURLString.isEmpty {
            serverURL = mode == .onboarding ? "http://192.168.1.42:8787" : ""
        } else {
            serverURL = store.serverURLString
        }
        if mode == .edit {
            token = store.currentToken()
        }
    }

    private func startConnect() {
        guard !isConnecting else { return }
        let url = trimmedURL
        guard !url.isEmpty else {
            errorMessage = "Introduce la dirección del bridge."
            return
        }
        focusedField = nil
        errorMessage = nil
        isConnecting = true
        let tokenValue = token
        Task { @MainActor in
            let failure = await store.connect(serverURL: url, token: tokenValue)
            isConnecting = false
            if let failure {
                errorMessage = failure
                CauceHaptics.warning(enabled: store.hapticsEnabled)
            } else {
                dismiss()
            }
        }
    }
}
