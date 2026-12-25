import SwiftUI

// MARK: - Hero: uptime + host identity

/// Hero glass panel: uptime in oversized display type, boot timestamp in the host time zone,
/// reboot-pending notice and the machine's identity.
struct SystemHeroPanel: View {
    let info: SystemInfo
    let isDemo: Bool
    let isStale: Bool

    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    private var headline: String {
        SystemFormat.uptimeHeadline(seconds: info.uptime.seconds)
    }

    private var secondary: String {
        SystemFormat.uptimeSecondary(seconds: info.uptime.seconds)
    }

    private var glassTint: Color? {
        isDemo ? Color.cauceAmber.opacity(0.10) : nil
    }

    private var identitySubtitle: String {
        let distro = SystemFormat.trimmed(info.host.distro)
        let platform = SystemFormat.trimmed(info.host.platform)
        let base: String
        if let distro {
            base = distro
        } else if let platform {
            base = platform.lowercased() == "linux" ? "Linux" : platform.capitalized
        } else {
            base = "Sistema desconocido"
        }
        if let arch = SystemFormat.trimmed(info.host.arch) {
            return "\(base) · \(arch)"
        }
        return base
    }

    private var hostname: String {
        SystemFormat.trimmed(info.host.hostname) ?? "Host desconocido"
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            eyebrow
            heroFigure
            bootLine
            if info.host.rebootRequired {
                SystemRebootBanner()
            }
            SystemHairline()
            identityBlock
        }
        .padding(18)
        .frame(maxWidth: .infinity, alignment: .leading)
        .cauceGlassPanel(cornerRadius: 28, tint: glassTint)
    }

    // MARK: Eyebrow

    private var eyebrow: some View {
        HStack(spacing: 8) {
            PulseDot(color: isStale ? .cauceAmber : .cauceAqua, active: !isStale, size: 8)
            Text("Tiempo encendido")
                .font(.cauceBody(.footnote, weight: .semibold))
                .foregroundStyle(Color.cauceMuted)
                .fixedSize(horizontal: false, vertical: true)
            Spacer(minLength: 8)
            if isDemo {
                SystemDemoPill()
            } else {
                Text(info.source.label)
                    .font(.cauceBody(.caption, weight: .medium))
                    .foregroundStyle(Color.cauceMuted)
                    .lineLimit(1)
            }
        }
    }

    // MARK: Uptime figure

    private var heroFigure: some View {
        ViewThatFits(in: .horizontal) {
            HStack(alignment: .lastTextBaseline, spacing: 10) {
                headlineText
                secondaryText
            }
            .fixedSize(horizontal: true, vertical: false)
            VStack(alignment: .leading, spacing: 0) {
                headlineText
                secondaryText
            }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text("Tiempo encendido: \(headline), \(secondary)"))
    }

    private var headlineText: some View {
        Text(headline)
            .font(.cauceDisplay(46, relativeTo: .largeTitle, weight: .heavy))
            .tracking(-0.8)
            .monospacedDigit()
            .foregroundStyle(Color.cauceInk)
            .lineLimit(1)
            .minimumScaleFactor(0.55)
            .contentTransition(.numericText())
            .animation(reduceMotion ? nil : .cauceSoft, value: headline)
    }

    private var secondaryText: some View {
        Text(secondary)
            .font(.cauceRounded(.title3, weight: .semibold))
            .monospacedDigit()
            .foregroundStyle(Color.cauceMuted)
            .lineLimit(1)
            .minimumScaleFactor(0.75)
    }

    private var bootLine: some View {
        HStack(alignment: .top, spacing: 7) {
            Image(systemName: "power")
                .font(.system(size: 11, weight: .semibold))
                .foregroundStyle(Color.cauceMuted)
                .padding(.top, 2)
                .accessibilityHidden(true)
            Text("Arrancado el \(SystemFormat.dateTime(info.uptime.bootedAt, timezone: info.host.timezone))")
                .font(.cauceBody(.footnote))
                .foregroundStyle(Color.cauceMuted)
                .fixedSize(horizontal: false, vertical: true)
            Spacer(minLength: 0)
        }
        .accessibilityElement(children: .combine)
    }

    // MARK: Identity

    private var identityBlock: some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack(alignment: .top, spacing: 10) {
                ZStack {
                    RoundedRectangle(cornerRadius: 10, style: .continuous)
                        .fill(Color.cauceAquaSoft)
                        .frame(width: 34, height: 34)
                    Image(systemName: "server.rack")
                        .font(.system(size: 14, weight: .semibold))
                        .foregroundStyle(Color.cauceAqua)
                }
                .accessibilityHidden(true)

                VStack(alignment: .leading, spacing: 2) {
                    Text(hostname)
                        .font(.cauceRounded(.headline, weight: .bold))
                        .foregroundStyle(Color.cauceInk)
                        .fixedSize(horizontal: false, vertical: true)
                    Text(identitySubtitle)
                        .font(.cauceBody(.footnote))
                        .foregroundStyle(Color.cauceMuted)
                        .fixedSize(horizontal: false, vertical: true)
                }
                Spacer(minLength: 0)
            }

            VStack(alignment: .leading, spacing: 8) {
                identityRow(
                    label: "Kernel",
                    value: SystemFormat.trimmed(info.host.kernel) ?? "No disponible"
                )
                identityRow(
                    label: "Hardware",
                    value: SystemFormat.hardwareSummary(
                        vendor: info.host.hardwareVendor,
                        model: info.host.hardwareModel
                    ) ?? "No disponible"
                )
                identityRow(
                    label: "Zona horaria",
                    value: SystemFormat.trimmed(info.host.timezone) ?? "—"
                )
            }
        }
        .accessibilityElement(children: .combine)
    }

    private func identityRow(label: String, value: String) -> some View {
        VStack(alignment: .leading, spacing: 1) {
            Text(label)
                .font(.cauceBody(.caption2, weight: .semibold))
                .foregroundStyle(Color.cauceMuted)
            Text(value)
                .font(.cauceBody(.footnote, weight: .medium))
                .foregroundStyle(Color.cauceInk)
                .fixedSize(horizontal: false, vertical: true)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}

// MARK: - CPU

struct SystemCpuPanel: View {
    let cpu: SystemCpuInfo

    private var subtitle: String {
        guard cpu.available else { return "Lectura de CPU no disponible" }
        return SystemFormat.trimmed(cpu.model) ?? "Procesador del host"
    }

    var body: some View {
        SystemPanel("CPU", subtitle: subtitle, symbol: "cpu", tint: .cauceAqua) {
            if !cpu.available {
                SystemUnavailableNote(text: "El bridge no pudo leer el uso de la CPU en este equipo.")
            } else {
                usageRow
                if !cpu.perCore.isEmpty {
                    perCoreSection
                }
                loadSection
                statsGrid
            }
        }
    }

    private var usageRow: some View {
        let usage: Double? = {
            guard let raw = cpu.usage, raw.isFinite else { return nil }
            return SystemFormat.fraction(raw)
        }()
        let valueText = usage.map { CauceFormat.percent($0) } ?? "—"
        let caption = usage == nil ? "uso no disponible" : "de uso medio"
        let accessibilityText = usage.map { "Uso medio de CPU: \(CauceFormat.percent($0))" }
            ?? "Uso de CPU no disponible"
        return VStack(alignment: .leading, spacing: 8) {
            SystemBigFigure(value: valueText, caption: caption, numericValue: usage)
            if let usage {
                SystemMeterBar(fraction: usage, color: SystemTone.loadColor(usage), height: 8)
            }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text(accessibilityText))
    }

    private var perCoreSection: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text("Por núcleo")
                .font(.cauceBody(.caption, weight: .semibold))
                .foregroundStyle(Color.cauceMuted)
                .accessibilityAddTraits(.isHeader)
            LazyVGrid(
                columns: [GridItem(.adaptive(minimum: 54, maximum: 96), spacing: 10, alignment: .bottom)],
                alignment: .leading,
                spacing: 12
            ) {
                ForEach(cpu.perCore.indices, id: \.self) { index in
                    SystemCoreBar(index: index, value: cpu.perCore[index])
                }
            }
        }
    }

    private var loadSection: some View {
        let loads = SystemFormat.loadAverages(cpu.loadAverage)
        return VStack(alignment: .leading, spacing: 8) {
            Text("Carga media")
                .font(.cauceBody(.caption, weight: .semibold))
                .foregroundStyle(Color.cauceMuted)
                .accessibilityAddTraits(.isHeader)
            if let loads {
                HStack(alignment: .top, spacing: 8) {
                    SystemLoadTile(label: "1 min", value: loads[0])
                    SystemLoadTile(label: "5 min", value: loads[1])
                    SystemLoadTile(label: "15 min", value: loads[2])
                }
            } else {
                SystemUnavailableNote(text: "La carga media no está disponible.")
            }
        }
    }

    private var statsGrid: some View {
        SystemStatGrid {
            SystemStatTile(
                label: "Núcleos",
                value: cpu.cores > 0 ? "\(cpu.cores)" : "—",
                caption: cpu.cores == 1 ? "lógico" : "lógicos"
            )
            SystemStatTile(
                label: "Frecuencia",
                value: SystemFormat.speedMHz(cpu.speedMHz)
            )
            SystemStatTile(
                label: "Temperatura",
                value: SystemFormat.temperature(cpu.temperatureC),
                valueColor: SystemTone.temperatureColor(cpu.temperatureC)
            )
        }
    }
}

private struct SystemCoreBar: View {
    let index: Int
    let value: Double

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    private var trackHeight: CGFloat { 52 }

    var body: some View {
        let clamped = SystemFormat.fraction(value)
        let color = SystemTone.loadColor(clamped)
        VStack(spacing: 4) {
            ZStack(alignment: .bottom) {
                Capsule()
                    .fill(Color.cauceInk.opacity(0.08))
                if clamped > 0 {
                    Capsule()
                        .fill(color)
                        .frame(height: max(3, trackHeight * CGFloat(clamped)))
                }
            }
            .frame(maxWidth: .infinity, minHeight: trackHeight, maxHeight: trackHeight, alignment: .bottom)
            .animation(reduceMotion ? nil : .cauceSoft, value: clamped)

            Text("N\(index + 1)")
                .font(.cauceBody(.caption2, weight: .medium))
                .foregroundStyle(Color.cauceMuted)
                .lineLimit(1)
            Text(CauceFormat.percent(clamped, decimals: 0))
                .font(.cauceBody(.caption2, weight: .semibold))
                .monospacedDigit()
                .foregroundStyle(Color.cauceInk)
                .lineLimit(1)
        }
        .frame(maxWidth: .infinity)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text("Núcleo \(index + 1)"))
        .accessibilityValue(Text(CauceFormat.percent(clamped)))
    }
}

private struct SystemLoadTile: View {
    let label: String
    let value: Double

    var body: some View {
        let text = CauceFormat.decimal(value, decimals: 2)
        VStack(alignment: .leading, spacing: 2) {
            Text(text)
                .font(.cauceRounded(.headline, weight: .semibold))
                .monospacedDigit()
                .foregroundStyle(Color.cauceInk)
                .lineLimit(1)
                .minimumScaleFactor(0.7)
            Text(label)
                .font(.cauceBody(.caption2, weight: .medium))
                .foregroundStyle(Color.cauceMuted)
                .lineLimit(1)
        }
        .padding(.horizontal, 10)
        .padding(.vertical, 8)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(
            RoundedRectangle(cornerRadius: 14, style: .continuous)
                .fill(Color.caucePanelFill)
        )
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text("Carga media \(label): \(text)"))
    }
}

// MARK: - Memory

struct SystemMemoryPanel: View {
    let memory: SystemMemoryInfo

    private var usedFraction: Double {
        SystemFormat.fraction(memory.usedPct)
    }

    var body: some View {
        SystemPanel("Memoria", subtitle: "RAM y swap del host", symbol: "memorychip", tint: .cauceTeal) {
            if !memory.available {
                SystemUnavailableNote(text: "El bridge no pudo leer la memoria del host.")
            } else {
                memorySummary
                breakdown
                swapSection
            }
        }
    }

    private var memorySummary: some View {
        let pct = CauceFormat.percent(usedFraction)
        let used = SystemFormat.bytes(memory.usedBytes)
        let total = SystemFormat.bytes(memory.totalBytes)
        let available = SystemFormat.bytes(memory.availableBytes)
        return VStack(alignment: .leading, spacing: 8) {
            SystemBigFigure(value: pct, caption: "usada", numericValue: usedFraction)
            SystemMeterBar(fraction: usedFraction, color: SystemTone.loadColor(usedFraction), height: 10)
            Text("\(used) de \(total) · \(available) disponibles")
                .font(.cauceBody(.footnote))
                .foregroundStyle(Color.cauceMuted)
                .fixedSize(horizontal: false, vertical: true)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text("Memoria usada: \(pct). \(used) de \(total). \(available) disponibles."))
    }

    private var breakdown: some View {
        SystemStatGrid {
            SystemStatTile(label: "Disponible", value: SystemFormat.bytes(memory.availableBytes), caption: "MemAvailable")
            SystemStatTile(label: "Caché", value: SystemFormat.bytes(memory.cachedBytes))
            SystemStatTile(label: "Buffers", value: SystemFormat.bytes(memory.buffersBytes))
            SystemStatTile(label: "Libre", value: SystemFormat.bytes(memory.freeBytes))
        }
    }

    private var swapSection: some View {
        VStack(alignment: .leading, spacing: 8) {
            SystemHairline()
            swapContent
        }
    }

    @ViewBuilder
    private var swapContent: some View {
        if memory.swapTotalBytes > 0 {
            let swapFraction = SystemFormat.fraction(memory.swapUsedPct)
            let pct = CauceFormat.percent(swapFraction)
            let used = SystemFormat.bytes(memory.swapUsedBytes)
            let total = SystemFormat.bytes(memory.swapTotalBytes)
            VStack(alignment: .leading, spacing: 8) {
                HStack(alignment: .firstTextBaseline, spacing: 8) {
                    Text("Swap")
                        .font(.cauceRounded(.subheadline, weight: .semibold))
                        .foregroundStyle(Color.cauceInk)
                    Spacer(minLength: 8)
                    Text(pct)
                        .font(.cauceRounded(.subheadline, weight: .semibold))
                        .monospacedDigit()
                        .foregroundStyle(Color.cauceInk)
                }
                SystemMeterBar(
                    fraction: swapFraction,
                    color: swapFraction > 0 ? SystemTone.loadColor(swapFraction) : .cauceMuted,
                    height: 6
                )
                Text("\(used) usados de \(total)")
                    .font(.cauceBody(.footnote))
                    .foregroundStyle(Color.cauceMuted)
                    .fixedSize(horizontal: false, vertical: true)
            }
            .accessibilityElement(children: .ignore)
            .accessibilityLabel(Text("Swap: \(pct), \(used) usados de \(total)."))
        } else {
            HStack(alignment: .firstTextBaseline, spacing: 8) {
                Text("Swap")
                    .font(.cauceRounded(.subheadline, weight: .semibold))
                    .foregroundStyle(Color.cauceInk)
                Spacer(minLength: 8)
                Text("Sin swap")
                    .font(.cauceBody(.footnote, weight: .medium))
                    .foregroundStyle(Color.cauceMuted)
            }
            .accessibilityElement(children: .combine)
        }
    }
}

// MARK: - Storage

struct SystemStoragePanel: View {
    let storage: SystemStorageInfo

    private var orderedItems: [SystemStorageItem] {
        storage.items.sorted { lhs, rhs in
            if lhs.mount == "/" { return rhs.mount != "/" }
            if rhs.mount == "/" { return false }
            let order = lhs.mount.localizedCaseInsensitiveCompare(rhs.mount)
            if order == .orderedSame { return (lhs.device ?? "") < (rhs.device ?? "") }
            return order == .orderedAscending
        }
    }

    var body: some View {
        SystemPanel("Almacenamiento", subtitle: "Discos y puntos de montaje", symbol: "internaldrive", tint: .cauceSky) {
            if !storage.available {
                SystemUnavailableNote(text: "El bridge no pudo leer los sistemas de archivos.")
            } else if orderedItems.isEmpty {
                SystemUnavailableNote(text: "No se encontraron sistemas de archivos para mostrar.")
            } else {
                VStack(alignment: .leading, spacing: 0) {
                    ForEach(orderedItems.indices, id: \.self) { index in
                        if index > 0 {
                            SystemHairline().padding(.vertical, 12)
                        }
                        SystemStorageRow(item: orderedItems[index])
                    }
                }
            }
        }
    }
}

private struct SystemStorageRow: View {
    let item: SystemStorageItem

    private var detailLine: String {
        let parts = [SystemFormat.trimmed(item.device), SystemFormat.trimmed(item.filesystem)].compactMap { $0 }
        return parts.joined(separator: " · ")
    }

    var body: some View {
        let fraction = SystemFormat.fraction(item.usedPct)
        let percentText = CauceFormat.percent(fraction)
        let used = SystemFormat.bytes(item.usedBytes)
        let total = SystemFormat.bytes(item.totalBytes)
        let available = SystemFormat.bytes(item.availableBytes)
        let mount = SystemFormat.trimmed(item.mount) ?? "—"
        let detail = detailLine

        VStack(alignment: .leading, spacing: 8) {
            HStack(alignment: .firstTextBaseline, spacing: 8) {
                VStack(alignment: .leading, spacing: 2) {
                    Text(mount)
                        .font(.cauceRounded(.headline, weight: .semibold))
                        .foregroundStyle(Color.cauceInk)
                        .lineLimit(1)
                        .truncationMode(.middle)
                    if !detail.isEmpty {
                        Text(detail)
                            .font(.cauceBody(.caption))
                            .foregroundStyle(Color.cauceMuted)
                            .lineLimit(1)
                            .truncationMode(.middle)
                    }
                }
                Spacer(minLength: 8)
                Text(percentText)
                    .font(.cauceRounded(.headline, weight: .bold))
                    .monospacedDigit()
                    .foregroundStyle(Color.cauceInk)
                    .lineLimit(1)
            }
            SystemMeterBar(fraction: fraction, color: SystemTone.loadColor(fraction), height: 8)
            Text("\(used) usados de \(total) · \(available) libres")
                .font(.cauceBody(.footnote))
                .foregroundStyle(Color.cauceMuted)
                .fixedSize(horizontal: false, vertical: true)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text(accessibilityText(
            mount: mount,
            percent: percentText,
            used: used,
            total: total,
            available: available,
            detail: detail
        )))
    }

    private func accessibilityText(
        mount: String,
        percent: String,
        used: String,
        total: String,
        available: String,
        detail: String
    ) -> String {
        var text = "Disco \(mount)"
        if !detail.isEmpty { text += ", \(detail)" }
        text += ": \(percent) usado, \(used) de \(total), \(available) libres."
        return text
    }
}

// MARK: - Network

struct SystemNetworkPanel: View {
    let network: SystemNetworkInfo

    var body: some View {
        SystemPanel("Red", subtitle: "Interfaces y puertos en escucha", symbol: "network", tint: .cauceAqua) {
            if !network.available {
                SystemUnavailableNote(text: "El bridge no pudo leer las interfaces de red.")
            } else {
                if network.interfaces.isEmpty {
                    SystemUnavailableNote(text: "No hay interfaces de red sin loopback.")
                } else {
                    VStack(alignment: .leading, spacing: 0) {
                        ForEach(network.interfaces.indices, id: \.self) { index in
                            if index > 0 {
                                SystemHairline().padding(.vertical, 12)
                            }
                            SystemInterfaceRow(item: network.interfaces[index])
                        }
                    }
                }
                SystemHairline().padding(.vertical, 12)
                portsSection
            }
        }
    }

    private var portsSection: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text("Puertos en escucha")
                .font(.cauceBody(.caption, weight: .semibold))
                .foregroundStyle(Color.cauceMuted)
                .accessibilityAddTraits(.isHeader)
            if network.listeningPorts.isEmpty {
                Text("Sin puertos TCP en escucha.")
                    .font(.cauceBody(.footnote))
                    .foregroundStyle(Color.cauceMuted)
                    .fixedSize(horizontal: false, vertical: true)
            } else {
                SystemFlowLayout(spacing: 6, lineSpacing: 6) {
                    ForEach(network.listeningPorts, id: \.self) { port in
                        SystemPortChip(port: port)
                    }
                }
                .accessibilityElement(children: .ignore)
                .accessibilityLabel(Text(
                    "Puertos en escucha: "
                        + network.listeningPorts.map { String($0) }.joined(separator: ", ")
                ))
            }
        }
    }
}

private struct SystemInterfaceRow: View {
    let item: SystemNetworkInterface

    private var stateInfo: (label: String, color: Color) {
        switch item.state.lowercased() {
        case "up":
            return ("Activa", .caucePositive)
        case "down":
            return ("Inactiva", .cauceCoral)
        case "unknown":
            return ("Desconocido", .cauceMuted)
        default:
            let trimmed = item.state.trimmingCharacters(in: .whitespacesAndNewlines)
            return (trimmed.isEmpty ? "Desconocido" : trimmed, .cauceMuted)
        }
    }

    var body: some View {
        let state = stateInfo
        let addresses = item.addresses.map { $0.trimmingCharacters(in: .whitespacesAndNewlines) }
            .filter { !$0.isEmpty }
        let rx = SystemFormat.bytes(item.rxBytes)
        let tx = SystemFormat.bytes(item.txBytes)

        VStack(alignment: .leading, spacing: 7) {
            HStack(alignment: .center, spacing: 8) {
                Text(item.name)
                    .font(.cauceRounded(.subheadline, weight: .semibold))
                    .foregroundStyle(Color.cauceInk)
                    .lineLimit(1)
                    .truncationMode(.middle)
                Spacer(minLength: 8)
                HStack(spacing: 5) {
                    Circle()
                        .fill(state.color)
                        .frame(width: 6, height: 6)
                    Text(state.label)
                        .font(.cauceBody(.caption, weight: .medium))
                        .foregroundStyle(state.color)
                        .lineLimit(1)
                }
            }

            if addresses.isEmpty {
                Text("Sin dirección asignada")
                    .font(.cauceBody(.footnote))
                    .foregroundStyle(Color.cauceMuted)
            } else {
                Text(addresses.joined(separator: " · "))
                    .font(.cauceBody(.footnote, weight: .medium))
                    .monospacedDigit()
                    .foregroundStyle(Color.cauceInk)
                    .fixedSize(horizontal: false, vertical: true)
            }

            ViewThatFits(in: .horizontal) {
                HStack(alignment: .firstTextBaseline, spacing: 14) {
                    trafficLabel(symbol: "arrow.down", title: "RX", value: rx)
                    trafficLabel(symbol: "arrow.up", title: "TX", value: tx)
                }
                .fixedSize(horizontal: true, vertical: false)
                VStack(alignment: .leading, spacing: 4) {
                    trafficLabel(symbol: "arrow.down", title: "RX", value: rx)
                    trafficLabel(symbol: "arrow.up", title: "TX", value: tx)
                }
            }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text(accessibilityText(
            state: state.label,
            addresses: addresses,
            rx: rx,
            tx: tx
        )))
    }

    private func trafficLabel(symbol: String, title: String, value: String) -> some View {
        HStack(spacing: 4) {
            Image(systemName: symbol)
                .font(.system(size: 10, weight: .semibold))
                .foregroundStyle(Color.cauceMuted)
            Text(title)
                .font(.cauceBody(.caption2, weight: .semibold))
                .foregroundStyle(Color.cauceMuted)
            Text(value)
                .font(.cauceBody(.footnote, weight: .semibold))
                .monospacedDigit()
                .foregroundStyle(Color.cauceInk)
                .lineLimit(1)
        }
    }

    private func accessibilityText(state: String, addresses: [String], rx: String, tx: String) -> String {
        let addressText = addresses.isEmpty ? "sin dirección" : "direcciones \(addresses.joined(separator: ", "))"
        return "Interfaz \(item.name), \(state), \(addressText), recibe \(rx), envía \(tx)."
    }
}

// MARK: - Services

struct SystemServicesPanel: View {
    let services: SystemServicesInfo

    private var orderedItems: [SystemServiceItem] {
        services.items.sorted { lhs, rhs in
            let lhsFailed = SystemFormat.isServiceFailed(lhs)
            let rhsFailed = SystemFormat.isServiceFailed(rhs)
            if lhsFailed != rhsFailed { return lhsFailed }
            return lhs.name.localizedCaseInsensitiveCompare(rhs.name) == .orderedAscending
        }
    }

    var body: some View {
        SystemPanel("Servicios", subtitle: "systemd del host", symbol: "gearshape.2", tint: .cauceAmber) {
            if !services.available {
                SystemUnavailableNote(text: "No disponible: el bridge no pudo consultar systemd en este equipo.")
            } else {
                summaries
                serviceList
            }
        }
    }

    private var summaries: some View {
        SystemStatGrid {
            SystemStatTile(
                label: "En marcha",
                value: CauceFormat.int(services.running),
                valueColor: services.running > 0 ? .caucePositive : .cauceMuted
            )
            SystemStatTile(
                label: "Fallidos",
                value: CauceFormat.int(services.failed),
                valueColor: services.failed > 0 ? .cauceCoral : .cauceMuted
            )
        }
    }

    @ViewBuilder
    private var serviceList: some View {
        let items = orderedItems
        if items.isEmpty {
            SystemUnavailableNote(text: "No hay servicios para mostrar.")
        } else {
            VStack(alignment: .leading, spacing: 0) {
                ForEach(items.indices, id: \.self) { index in
                    if index > 0 {
                        SystemHairline().padding(.vertical, 8)
                    }
                    SystemServiceRow(item: items[index])
                }
            }
        }
    }
}

private struct SystemServiceRow: View {
    let item: SystemServiceItem

    private var statusText: String {
        let active = SystemFormat.trimmed(item.active)
        let sub = SystemFormat.trimmed(item.sub)
        return [active, sub].compactMap { $0 }.joined(separator: " · ")
    }

    var body: some View {
        let failed = SystemFormat.isServiceFailed(item)
        let running = SystemFormat.isServiceRunning(item)
        let dotColor: Color = failed ? .cauceCoral : (running ? .caucePositive : .cauceAmber)
        let statusColor: Color = failed ? .cauceCoral : .cauceMuted
        let status = statusText
        let a11yStatus = failed ? "fallido" : (running ? "en marcha" : (status.isEmpty ? "estado desconocido" : status))

        HStack(alignment: .top, spacing: 9) {
            Circle()
                .fill(dotColor)
                .frame(width: 8, height: 8)
                .padding(.top, 5)
                .accessibilityHidden(true)
            VStack(alignment: .leading, spacing: 2) {
                Text(item.name)
                    .font(.cauceBody(.footnote, weight: .semibold))
                    .foregroundStyle(Color.cauceInk)
                    .fixedSize(horizontal: false, vertical: true)
                if !status.isEmpty {
                    Text(status)
                        .font(.cauceBody(.caption, weight: failed ? .semibold : .regular))
                        .foregroundStyle(statusColor)
                        .fixedSize(horizontal: false, vertical: true)
                }
            }
            Spacer(minLength: 0)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text("Servicio \(item.name): \(a11yStatus)"))
    }
}

// MARK: - Processes

struct SystemProcessesPanel: View {
    let processes: SystemProcessesInfo

    private var topItems: [SystemProcessItem] {
        Array(processes.top.sorted { $0.rssBytes > $1.rssBytes }.prefix(5))
    }

    var body: some View {
        SystemPanel("Procesos", subtitle: "Top 5 por memoria residente", symbol: "list.bullet.rectangle", tint: .cauceSky) {
            if !processes.available {
                SystemUnavailableNote(text: "El bridge no pudo leer la lista de procesos.")
            } else {
                SystemBigFigure(
                    value: CauceFormat.int(processes.total),
                    caption: processes.total == 1 ? "proceso visible" : "procesos visibles",
                    numericValue: Double(processes.total)
                )
                .accessibilityElement(children: .ignore)
                .accessibilityLabel(Text("\(CauceFormat.int(processes.total)) \(processes.total == 1 ? "proceso visible" : "procesos visibles")"))
                processList
            }
        }
    }

    @ViewBuilder
    private var processList: some View {
        let items = topItems
        if items.isEmpty {
            SystemUnavailableNote(text: "No hay procesos para mostrar.")
        } else {
            VStack(alignment: .leading, spacing: 0) {
                ForEach(items.indices, id: \.self) { index in
                    if index > 0 {
                        SystemHairline().padding(.vertical, 8)
                    }
                    SystemProcessRow(item: items[index])
                }
            }
        }
    }
}

private struct SystemProcessRow: View {
    let item: SystemProcessItem

    var body: some View {
        let name = SystemFormat.trimmed(item.name) ?? "—"
        let rss = SystemFormat.bytes(item.rssBytes)
        HStack(alignment: .firstTextBaseline, spacing: 10) {
            VStack(alignment: .leading, spacing: 1) {
                Text(name)
                    .font(.cauceBody(.subheadline, weight: .semibold))
                    .foregroundStyle(Color.cauceInk)
                    .lineLimit(2)
                    .truncationMode(.middle)
                    .fixedSize(horizontal: false, vertical: true)
                Text("PID \(CauceFormat.int(item.pid))")
                    .font(.cauceBody(.caption))
                    .monospacedDigit()
                    .foregroundStyle(Color.cauceMuted)
            }
            Spacer(minLength: 8)
            Text(rss)
                .font(.cauceRounded(.subheadline, weight: .semibold))
                .monospacedDigit()
                .foregroundStyle(Color.cauceInk)
                .lineLimit(1)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text("\(name), PID \(item.pid), \(rss) de memoria residente"))
    }
}

// MARK: - Bridge

struct SystemBridgePanel: View {
    let bridge: SystemBridgeInfo
    let source: SourceInfo

    private var subtitle: String {
        let label = SystemFormat.trimmed(source.label) ?? "Bridge local"
        return "\(label) · proceso Node"
    }

    var body: some View {
        SystemPanel("Bridge", subtitle: subtitle, symbol: "point.3.connected.trianglepath.dotted", tint: .cauceCoral) {
            ViewThatFits(in: .horizontal) {
                HStack(alignment: .center, spacing: 10) {
                    versionLabel
                    Spacer(minLength: 8)
                    tokenBadge
                }
                .fixedSize(horizontal: true, vertical: false)
                VStack(alignment: .leading, spacing: 8) {
                    versionLabel
                    tokenBadge
                }
            }
            SystemStatGrid {
                SystemStatTile(label: "Node", value: bridge.nodeVersion)
                SystemStatTile(label: "Uptime", value: SystemFormat.bridgeUptime(seconds: bridge.uptimeSeconds))
                SystemStatTile(label: "Memoria RSS", value: SystemFormat.bytes(bridge.rssBytes))
            }
            Text("Solo métricas del host. El bridge nunca envía variables de entorno, argumentos ni credenciales.")
                .font(.cauceBody(.caption))
                .foregroundStyle(Color.cauceMuted)
                .fixedSize(horizontal: false, vertical: true)
        }
    }

    private var versionLabel: some View {
        VStack(alignment: .leading, spacing: 1) {
            Text("Versión \(bridge.version)")
                .font(.cauceRounded(.headline, weight: .bold))
                .foregroundStyle(Color.cauceInk)
                .fixedSize(horizontal: false, vertical: true)
            Text("PID \(CauceFormat.int(bridge.pid))")
                .font(.cauceBody(.caption))
                .monospacedDigit()
                .foregroundStyle(Color.cauceMuted)
        }
    }

    private var tokenBadge: some View {
        let protected = bridge.tokenProtected
        let color: Color = protected ? .caucePositive : .cauceAmber
        return HStack(spacing: 5) {
            Image(systemName: protected ? "lock.shield.fill" : "lock.open")
                .font(.system(size: 11, weight: .semibold))
            Text(protected ? "Token protegido" : "Sin token")
                .font(.cauceBody(.caption, weight: .semibold))
                .lineLimit(1)
        }
        .foregroundStyle(color)
        .padding(.horizontal, 9)
        .padding(.vertical, 5)
        .background(Capsule(style: .continuous).fill(color.opacity(0.12)))
        .overlay(
            Capsule(style: .continuous)
                .strokeBorder(color.opacity(0.25), lineWidth: 0.75)
        )
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text(protected ? "Token protegido" : "Sin token de acceso configurado"))
    }
}
