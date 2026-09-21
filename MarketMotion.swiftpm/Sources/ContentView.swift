import SwiftUI

struct ContentView: View {
    @State private var state = MarketState()

    var body: some View {
        NavigationStack {
            GeometryReader { geometry in
                if geometry.size.width > 900 {
                    // iPad landscape: three-column layout
                    HStack(spacing: 0) {
                        ControlsView(state: state)
                            .frame(width: 280)
                            .background(Color(.systemGroupedBackground))

                        Divider()

                        DiagramView(state: state)
                            .frame(maxWidth: .infinity)

                        Divider()

                        ResultsView(state: state)
                            .frame(width: 320)
                            .background(Color(.systemGroupedBackground))
                    }
                } else {
                    // iPhone / iPad portrait: scrollable
                    ScrollView {
                        VStack(spacing: 20) {
                            ModePickerView(state: state)
                                .padding(.horizontal)

                            DiagramView(state: state)

                            ResultsView(state: state)
                                .padding(.horizontal)

                            ControlsView(state: state)
                                .padding(.horizontal)
                        }
                        .padding(.vertical)
                    }
                }
            }
            .navigationTitle("Market Motion")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    Button("Reset", systemImage: "arrow.counterclockwise") {
                        state.reset()
                    }
                }
            }
        }
    }
}

struct ModePickerView: View {
    @Bindable var state: MarketState

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text("Diagram Mode")
                .font(.subheadline)
                .foregroundStyle(.secondary)

            Picker("Mode", selection: $state.examMode) {
                Text("Exam diagram").tag(true)
                Text("Numerical model").tag(false)
            }
            .pickerStyle(.segmented)

            Text(state.examMode
                ? "Symbolic prices and quantities. Focus on shifts, areas, and economic reasoning."
                : "Illustrative values, not market data. Numerical work is also part of HKDSE."
            )
            .font(.caption)
            .foregroundStyle(.secondary)
        }
    }
}

struct DiagramView: View {
    @Bindable var state: MarketState

    var body: some View {
        VStack(spacing: 16) {
            let model = state.getModel()

            MarketChartView(
                model: model,
                baseline: state.baseline,
                showSurplus: state.showSurplus,
                showGrid: state.showGrid,
                examMode: state.examMode,
                areaView: state.areaView,
                allDemands: state.demands,
                allSupplies: state.supplies,
                activeDemandId: state.activeDemandId,
                activeSupplyId: state.activeSupplyId
            )
            .padding()
            .background(Color(.systemBackground))
            .clipShape(RoundedRectangle(cornerRadius: 12))

            HStack {
                Toggle("Surplus areas", isOn: $state.showSurplus)
                    .toggleStyle(.button)

                Toggle("Grid", isOn: $state.showGrid)
                    .toggleStyle(.button)

                Spacer()

                Picker("Show area", selection: $state.areaView) {
                    ForEach(AreaView.allCases) { view in
                        Text(view.rawValue).tag(view)
                    }
                }
                .pickerStyle(.menu)
            }
            .padding(.horizontal)

            // Legend
            HStack(spacing: 20) {
                LegendItem(color: .blue, label: "Consumer surplus")
                LegendItem(color: .brown, label: "Producer surplus")
                LegendItem(color: .yellow, label: "Deadweight loss")
            }
            .font(.caption)
            .padding(.horizontal)
        }
    }
}

struct LegendItem: View {
    let color: Color
    let label: String

    var body: some View {
        HStack(spacing: 4) {
            RoundedRectangle(cornerRadius: 2)
                .fill(color.opacity(0.5))
                .frame(width: 16, height: 16)
            Text(label)
        }
    }
}

struct ResultsView: View {
    @Bindable var state: MarketState

    var body: some View {
        let model = state.getModel()

        VStack(alignment: .leading, spacing: 16) {
            Text("Market Outcome")
                .font(.headline)

            MetricCard(
                label: "Buyer price",
                value: formatPrice(model.buyerPrice, examMode: state.examMode),
                detail: "Change from start"
            )

            MetricCard(
                label: "Seller price",
                value: formatPrice(model.sellerPrice, examMode: state.examMode),
                detail: "Change from start"
            )

            MetricCard(
                label: "Traded quantity",
                value: state.examMode ? directionText(model.q, state.baseline.q) : formatNumber(model.q),
                detail: "Compared with start"
            )

            Divider()

            Text("Surplus")
                .font(.headline)

            MetricCard(
                label: "Consumer surplus",
                value: formatMoney(model.cs, examMode: state.examMode),
                detail: deltaText(model.cs, state.baseline.cs, examMode: state.examMode)
            )

            MetricCard(
                label: "Producer surplus",
                value: formatMoney(model.ps, examMode: state.examMode),
                detail: deltaText(model.ps, state.baseline.ps, examMode: state.examMode)
            )

            MetricCard(
                label: "Total social surplus",
                value: formatMoney(model.totalSurplus, examMode: state.examMode),
                detail: deltaText(model.totalSurplus, state.baseline.totalSurplus, examMode: state.examMode)
            )

            MetricCard(
                label: "Deadweight loss",
                value: formatMoney(model.dwl, examMode: state.examMode),
                detail: "Compared with these curves without policy"
            )
        }
        .padding()
    }

    private func formatPrice(_ value: Double, examMode: Bool) -> String {
        if examMode {
            return directionText(value, state.baseline.buyerPrice)
        }
        return "$\(formatNumber(value, decimals: 2))"
    }

    private func formatMoney(_ value: Double, examMode: Bool) -> String {
        if examMode {
            return value < 1e-7 ? "None" : "Positive"
        }
        return "$\(formatNumber(value))"
    }

    private func directionText(_ value: Double, _ baseline: Double) -> String {
        if abs(value - baseline) < 1e-7 {
            return "Unchanged"
        }
        return value > baseline ? "Increases" : "Decreases"
    }

    private func deltaText(_ value: Double, _ baseline: Double, examMode: Bool) -> String {
        if examMode {
            return "Compared with the starting market"
        }
        let change = value - baseline
        let sign = change >= 0 ? "+" : ""
        return "\(sign)$\(formatNumber(abs(change)))"
    }

    private func formatNumber(_ value: Double, decimals: Int = 0) -> String {
        String(format: "%.\(decimals)f", value)
    }
}

struct MetricCard: View {
    let label: String
    let value: String
    let detail: String

    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(label)
                .font(.caption)
                .foregroundStyle(.secondary)
            Text(value)
                .font(.title3.bold())
            Text(detail)
                .font(.caption2)
                .foregroundStyle(.secondary)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding()
        .background(Color(.systemBackground))
        .clipShape(RoundedRectangle(cornerRadius: 8))
    }
}

struct ControlsView: View {
    @Bindable var state: MarketState

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 24) {
                Text("Adjust the Market")
                    .font(.headline)

                CurveEditorView(
                    title: "Demand",
                    symbol: "D",
                    curves: state.demands,
                    activeId: state.activeDemandId,
                    onSelect: { state.activeDemandId = $0 },
                    onAdd: { state.addDemand() },
                    onRemove: { state.removeDemand($0) },
                    elasticity: Binding(
                        get: { state.activeDemand.elasticity },
                        set: { newValue in
                            state.updateActiveDemand { $0.elasticity = newValue }
                        }
                    ),
                    shift: Binding(
                        get: { state.activeDemand.shift },
                        set: { newValue in
                            state.updateActiveDemand { $0.shift = newValue }
                        }
                    ),
                    examMode: state.examMode
                )

                Divider()

                CurveEditorView(
                    title: "Supply",
                    symbol: "S",
                    curves: state.supplies,
                    activeId: state.activeSupplyId,
                    onSelect: { state.activeSupplyId = $0 },
                    onAdd: { state.addSupply() },
                    onRemove: { state.removeSupply($0) },
                    elasticity: Binding(
                        get: { state.activeSupply.elasticity },
                        set: { newValue in
                            state.updateActiveSupply { $0.elasticity = newValue }
                        }
                    ),
                    shift: Binding(
                        get: { state.activeSupply.shift },
                        set: { newValue in
                            state.updateActiveSupply { $0.shift = newValue }
                        }
                    ),
                    examMode: state.examMode
                )

                Divider()

                PolicyEditorView(state: state)
            }
            .padding()
        }
    }
}

struct CurveEditorView: View {
    let title: String
    let symbol: String
    let curves: [Curve]
    let activeId: Int
    let onSelect: (Int) -> Void
    let onAdd: () -> Void
    let onRemove: (Int) -> Void
    @Binding var elasticity: Double
    @Binding var shift: Double
    let examMode: Bool

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text(title)
                .font(.headline)

            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 8) {
                    ForEach(curves) { curve in
                        Button {
                            onSelect(curve.id)
                        } label: {
                            HStack(spacing: 4) {
                                Text("\(symbol)\(curve.id)")
                                    .font(.subheadline.weight(curve.id == activeId ? .semibold : .regular))

                                if curves.count > 1 {
                                    Button {
                                        onRemove(curve.id)
                                    } label: {
                                        Image(systemName: "xmark.circle.fill")
                                            .font(.caption)
                                    }
                                    .buttonStyle(.borderless)
                                }
                            }
                            .padding(.horizontal, 12)
                            .padding(.vertical, 6)
                            .background(curve.id == activeId ? Color.accentColor : Color(.systemGray5))
                            .foregroundStyle(curve.id == activeId ? .white : .primary)
                            .clipShape(Capsule())
                        }
                        .buttonStyle(.plain)
                    }

                    Button {
                        onAdd()
                    } label: {
                        Image(systemName: "plus")
                            .font(.subheadline)
                            .padding(.horizontal, 12)
                            .padding(.vertical, 6)
                            .background(Color(.systemGray6))
                            .clipShape(Capsule())
                    }
                }
            }

            VStack(alignment: .leading, spacing: 8) {
                HStack {
                    Text(examMode ? "Responsiveness" : "Elasticity at anchor")
                        .font(.subheadline)
                    Spacer()
                    Text(examMode ? "" : String(format: "%.1f", elasticity))
                        .font(.subheadline.monospacedDigit())
                        .foregroundStyle(.secondary)
                }

                Slider(value: $elasticity, in: 0.2...2.4, step: 0.1)

                HStack {
                    Text("Less responsive")
                        .font(.caption2)
                        .foregroundStyle(.secondary)
                    Spacer()
                    Text("More responsive")
                        .font(.caption2)
                        .foregroundStyle(.secondary)
                }
            }

            VStack(alignment: .leading, spacing: 8) {
                HStack {
                    Text("Shift")
                        .font(.subheadline)
                    Spacer()
                    Text(shiftText(shift))
                        .font(.subheadline.monospacedDigit())
                        .foregroundStyle(.secondary)
                }

                Slider(value: $shift, in: -20...20, step: 1)

                HStack {
                    Text(title == "Demand" ? "Less demand" : "More supply")
                        .font(.caption2)
                        .foregroundStyle(.secondary)
                    Spacer()
                    Text(title == "Demand" ? "More demand" : "Less supply")
                        .font(.caption2)
                        .foregroundStyle(.secondary)
                }
            }
        }
    }

    private func shiftText(_ value: Double) -> String {
        if examMode {
            if abs(value) < 0.5 {
                return "Original"
            }
            return abs(value) < 10 ? "Small shift" : "Large shift"
        }
        return value > 0 ? "+\(Int(value))" : "\(Int(value))"
    }
}

struct PolicyEditorView: View {
    @Bindable var state: MarketState

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("Tax & Subsidy")
                .font(.headline)

            Picker("Policy", selection: $state.policy) {
                ForEach(PolicyType.allCases, id: \.self) { policy in
                    Text(policy.rawValue).tag(policy)
                }
            }
            .pickerStyle(.segmented)
            .onChange(of: state.policy) { oldValue, newValue in
                if newValue == .none {
                    state.policyAmount = 0
                }
            }

            VStack(alignment: .leading, spacing: 8) {
                HStack {
                    Text(state.policy == .tax ? "Tax per unit" : state.policy == .subsidy ? "Subsidy per unit" : "Amount per unit")
                        .font(.subheadline)
                    Spacer()
                    Text(policyAmountText(state.policyAmount))
                        .font(.subheadline.monospacedDigit())
                        .foregroundStyle(.secondary)
                }

                Slider(value: $state.policyAmount, in: 0...30, step: 1)
                    .disabled(state.policy == .none)

                HStack {
                    Text(state.examMode ? "None" : "$0")
                        .font(.caption2)
                        .foregroundStyle(.secondary)
                    Spacer()
                    Text(state.examMode ? "Larger" : "$30")
                        .font(.caption2)
                        .foregroundStyle(.secondary)
                }
            }
        }
    }

    private func policyAmountText(_ value: Double) -> String {
        if state.examMode {
            if value == 0 {
                return "None"
            }
            return value < 15 ? "Small" : "Large"
        }
        return "$\(Int(value))"
    }
}
