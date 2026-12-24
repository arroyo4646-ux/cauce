import SwiftUI

/// The single authored persuasion surface of Cauce.
///
/// It sits on the shared `OceanBackdrop` drawn by `RootView` (full-bleed, already ignoring
/// safe areas), so no second mesh is rendered here. Small screens and large Dynamic Type
/// scroll instead of clipping.
@MainActor
struct OnboardingView: View {
    @Environment(CauceStore.self) private var store
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @ScaledMetric(relativeTo: .largeTitle) private var headlineSize: CGFloat = 38

    @State private var showConnectionSheet = false
    @State private var isEnteringDemo = false
    @State private var hasAppeared = false

    var body: some View {
        ScrollView(showsIndicators: false) {
            VStack(spacing: 0) {
                brandLockup
                    .padding(.top, 10)

                Spacer(minLength: 18)

                hero

                Spacer(minLength: 22)

                actions
            }
            .padding(.horizontal, 24)
            .padding(.top, 4)
            .padding(.bottom, 10)
            .frame(maxWidth: 520)
            .frame(maxWidth: .infinity)
            .containerRelativeFrame(.vertical)
            .opacity(hasAppeared ? 1 : 0)
            .offset(y: hasAppeared || reduceMotion ? 0 : 14)
        }
        .scrollBounceBehavior(.basedOnSize)
        .sheet(isPresented: $showConnectionSheet) {
            ConnectionSheet(mode: .onboarding)
        }
        .onAppear {
            guard !hasAppeared else { return }
            if reduceMotion {
                hasAppeared = true
            } else {
                withAnimation(.cauceSpring) {
                    hasAppeared = true
                }
            }
        }
    }

    // MARK: - Pieces

    private var brandLockup: some View {
        HStack(spacing: 10) {
            BrandMark(size: 42)
            Text("Cauce")
                .font(.cauceDisplay(30, relativeTo: .title, weight: .heavy))
                .foregroundStyle(Color.cauceInk)
                .tracking(-0.4)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text("Cauce"))
        .accessibilityAddTraits(.isHeader)
    }

    private var hero: some View {
        VStack(spacing: 0) {
            FlowRibbon(lines: 4, showsBead: true, intensity: 0.95, animated: true)
                .frame(maxWidth: 320)
                .frame(height: 132)
                .padding(.bottom, 2)

            Text("Mira correr\ntu OpenCode.")
                .font(.system(size: headlineSize, weight: .heavy, design: .rounded))
                .foregroundStyle(Color.cauceInk)
                .multilineTextAlignment(.center)
                .tracking(-0.8)
                .lineSpacing(1)
                .minimumScaleFactor(0.85)
                .fixedSize(horizontal: false, vertical: true)
                .accessibilityLabel(Text("Mira correr tu OpenCode."))
                .accessibilityAddTraits(.isHeader)

            Text("Un observatorio en vivo de cada token, caché y sesión. Directo desde tu base de datos local, sin salir de tu red.")
                .font(.cauceBody(.body))
                .foregroundStyle(Color.cauceMuted)
                .multilineTextAlignment(.center)
                .lineSpacing(3)
                .fixedSize(horizontal: false, vertical: true)
                .frame(maxWidth: 340)
                .padding(.top, 14)
        }
    }

    private var actions: some View {
        VStack(spacing: 12) {
            Button {
                showConnectionSheet = true
            } label: {
                Text("Conectar mi OpenCode")
                    .font(.cauceRounded(.body, weight: .semibold))
                    .foregroundStyle(Color.cauceOnAccent)
                    .frame(maxWidth: .infinity, minHeight: 54)
            }
            .buttonStyle(.glassProminent)
            .tint(.cauceCoral)
            .accessibilityLabel(Text("Conectar mi OpenCode"))
            .accessibilityHint(Text("Abre el formulario para introducir la dirección del bridge local"))

            Button {
                enterDemo()
            } label: {
                HStack(spacing: 8) {
                    if isEnteringDemo {
                        ProgressView()
                            .controlSize(.small)
                            .tint(Color.cauceInk)
                    }
                    Text("Explorar con datos de ejemplo")
                        .font(.cauceRounded(.body, weight: .semibold))
                        .foregroundStyle(Color.cauceInk)
                }
                .frame(maxWidth: .infinity, minHeight: 50)
            }
            .buttonStyle(.glass)
            .disabled(isEnteringDemo)
            .accessibilityLabel(Text("Explorar con datos de ejemplo"))
            .accessibilityHint(Text("Entra en la app con métricas sintéticas, sin conexión"))

            HStack(spacing: 6) {
                Image(systemName: "lock.fill")
                    .font(.system(size: 12, weight: .semibold))
                Text("Tus datos nunca salen de tu red.")
                    .font(.cauceBody(.footnote, weight: .medium))
            }
            .foregroundStyle(Color.cauceMuted)
            .padding(.top, 4)
            .accessibilityElement(children: .combine)
        }
    }

    // MARK: - Actions

    private func enterDemo() {
        guard !isEnteringDemo else { return }
        isEnteringDemo = true
        CauceHaptics.impact(enabled: store.hapticsEnabled, style: .light)
        Task { @MainActor in
            await store.enterDemo()
            isEnteringDemo = false
        }
    }
}
