import SwiftUI

struct ContentView: View {
    @State private var state = MarketState()
    @State private var showingQuickActions = false

    var body: some View {
        NavigationStack {
            GeometryReader { geometry in
                if geometry.size.width > 900 {
                    // iPad landscape
                    HStack(spacing: 0) {
                        ControlsView(state: state)
                            .frame(width: 280)
                            .background(Color(uiColor: .systemGroupedBackground))

                        Divider()

                        DiagramView(state: state)
                            .frame(maxWidth: .infinity)

                        Divider()

                        ResultsView(state: state)
                            .frame(width: 320)
                            .background(Color(uiColor: .systemGroupedBackground))
                    }
                } else {
                    // iPhone / iPad portrait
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
                ToolbarItem(placement: .topBarLeading) {
                    HStack(spacing: 12) {
                        Button {
                            state.undo()
                        } label: {
                            Image(systemName: "arrow.uturn.backward")
                        }
                        .disabled(!state.canUndo)

                        Button {
                            state.redo()
                        } label: {
                            Image(systemName: "arrow.uturn.forward")
                        }
                        .disabled(!state.canRedo)
                    }
                }

                ToolbarItem(placement: .topBarTrailing) {
                    Menu {
                        Button("Quick actions", systemImage: "bolt.fill") {
                            showingQuickActions = true
                        }

                        Divider()

                        Button("Reset market", systemImage: "arrow.counterclockwise") {
                            state.reset()
                        }

                        Button(state.comparisonMode ? "Exit comparison" : "Compare before/after", systemImage: "rectangle.split.2x1") {
                            state.toggleComparisonMode()
                        }

                        Button("Export diagram", systemImage: "square.and.arrow.up") {
                            // TODO: Implement export
                        }
                    } label: {
                        Image(systemName: "ellipsis.circle")
                    }
                }
            }
            .sheet(isPresented: $showingQuickActions) {
                QuickActionsView(state: state)
            }
        }
    }
}

struct ModePickerView: View {
    @Bindable var state: MarketState

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            Picker("Mode", selection: $state.examMode) {
                Text("Exam diagram").tag(true)
                Text("Numerical model").tag(false)
            }
            .pickerStyle(.segmented)

            Text(state.examMode ? "Symbolic prices and quantities" : "Illustrative numerical values")
                .font(.caption)
                .foregroundStyle(.secondary)
        }
    }
}

struct DiagramView: View {
    @Bindable var state: MarketState

    var body: some View {
        VStack(spacing: 16) {
            if state.comparisonMode, let snapshotModel = state.getSnapshotModel() {
                // Comparison mode: side-by-side
                HStack(spacing: 12) {
                    VStack {
                        Text("Before")
                            .font(.caption.weight(.semibold))
                            .foregroundStyle(.secondary)
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .padding(.horizontal, 8)

                        MarketChartView(
                            model: snapshotModel,
                            baseline: state.baseline,
                            showSurplus: state.showSurplus,
                            showGrid: state.showGrid,
                            examMode: state.examMode,
                            areaView: state.areaView,
                            allDemands: state.snapshotState?.demands ?? [],
                            allSupplies: state.snapshotState?.supplies ?? [],
                            activeDemandId: state.snapshotState?.activeDemandId ?? 1,
                            activeSupplyId: state.snapshotState?.activeSupplyId ?? 1
                        )
                        .padding(8)
                        .background(Color(uiColor: .systemBackground))
                        .clipShape(RoundedRectangle(cornerRadius: 12))
                    }

                    VStack {
                        Text("After")
                            .font(.caption.weight(.semibold))
                            .foregroundStyle(.secondary)
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .padding(.horizontal, 8)

                        MarketChartView(
                            model: state.getModel(),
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
                        .padding(8)
                        .background(Color(uiColor: .systemBackground))
                        .clipShape(RoundedRectangle(cornerRadius: 12))
                    }
                }
            } else {
                // Normal mode: single chart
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
                .background(Color(uiColor: .systemBackground))
                .clipShape(RoundedRectangle(cornerRadius: 12))
            }

            HStack {
                Toggle("Surplus", isOn: $state.showSurplus)
                    .toggleStyle(.button)

                Toggle("Grid", isOn: $state.showGrid)
                    .toggleStyle(.button)

                Spacer()

                Picker("Area", selection: $state.areaView) {
                    ForEach(AreaView.allCases) { view in
                        Text(view.rawValue).tag(view)
                    }
                }
                .pickerStyle(.menu)
            }
            .padding(.horizontal)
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

            MetricCard(label: "Buyer price", value: formatPrice(model.buyerPrice, examMode: state.examMode))
            MetricCard(label: "Seller price", value: formatPrice(model.sellerPrice, examMode: state.examMode))
            MetricCard(label: "Traded quantity", value: state.examMode ? direction(model.q, state.baseline.q) : String(format: "%.1f", model.q))

            Divider()

            Text("Surplus")
                .font(.headline)

            MetricCard(label: "Consumer surplus", value: formatMoney(model.cs, examMode: state.examMode))
            MetricCard(label: "Producer surplus", value: formatMoney(model.ps, examMode: state.examMode))
            MetricCard(label: "Total social surplus", value: formatMoney(model.totalSurplus, examMode: state.examMode))
            MetricCard(label: "Deadweight loss", value: formatMoney(model.dwl, examMode: state.examMode))
        }
        .padding()
    }

    private func formatPrice(_ value: Double, examMode: Bool) -> String {
        examMode ? direction(value, state.baseline.buyerPrice) : "$\(String(format: "%.2f", value))"
    }

    private func formatMoney(_ value: Double, examMode: Bool) -> String {
        examMode ? (value < 1e-7 ? "None" : "Positive") : "$\(String(format: "%.0f", value))"
    }

    private func direction(_ value: Double, _ baseline: Double) -> String {
        abs(value - baseline) < 1e-7 ? "Unchanged" : (value > baseline ? "Increases" : "Decreases")
    }
}

struct MetricCard: View {
    let label: String
    let value: String

    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(label).font(.caption).foregroundStyle(.secondary)
            Text(value).font(.title3.bold())
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding()
        .background(Color(uiColor: .systemBackground))
        .clipShape(RoundedRectangle(cornerRadius: 8))
    }
}

struct ControlsView: View {
    @Bindable var state: MarketState

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 24) {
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
                        set: { newValue in state.updateActiveDemand { $0.elasticity = newValue } }
                    ),
                    shift: Binding(
                        get: { state.activeDemand.shift },
                        set: { newValue in state.updateActiveDemand { $0.shift = newValue } }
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
                        set: { newValue in state.updateActiveSupply { $0.elasticity = newValue } }
                    ),
                    shift: Binding(
                        get: { state.activeSupply.shift },
                        set: { newValue in state.updateActiveSupply { $0.shift = newValue } }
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
            Text(title).font(.headline)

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
                                        Image(systemName: "xmark.circle.fill").font(.caption)
                                    }
                                    .buttonStyle(.borderless)
                                }
                            }
                            .padding(.horizontal, 12)
                            .padding(.vertical, 6)
                            .background(curve.id == activeId ? Color.accentColor : Color(uiColor: .systemGray5))
                            .foregroundStyle(curve.id == activeId ? .white : .primary)
                            .clipShape(Capsule())
                        }
                        .buttonStyle(.plain)
                    }

                    Button { onAdd() } label: {
                        Image(systemName: "plus")
                            .padding(.horizontal, 12)
                            .padding(.vertical, 6)
                            .background(Color(uiColor: .systemGray6))
                            .clipShape(Capsule())
                    }
                }
            }

            VStack(alignment: .leading, spacing: 8) {
                HStack {
                    Text(examMode ? "Responsiveness" : "Elasticity")
                        .font(.subheadline)
                    Spacer()
                    Text(examMode ? "" : String(format: "%.1f", elasticity))
                        .font(.subheadline.monospacedDigit())
                        .foregroundStyle(.secondary)
                }

                Slider(value: $elasticity, in: 0.2...2.4, step: 0.1)
            }

            VStack(alignment: .leading, spacing: 8) {
                HStack {
                    Text("Shift")
                        .font(.subheadline)
                    Spacer()
                    Text(shift > 0 ? "+\(Int(shift))" : "\(Int(shift))")
                        .font(.subheadline.monospacedDigit())
                        .foregroundStyle(.secondary)
                }

                Slider(value: $shift, in: -60...60, step: 1)
            }
        }
    }
}

struct PolicyEditorView: View {
    @Bindable var state: MarketState

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("Tax & Subsidy").font(.headline)

            Picker("Policy", selection: $state.policy) {
                ForEach(PolicyType.allCases, id: \.self) { policy in
                    Text(policy.rawValue).tag(policy)
                }
            }
            .pickerStyle(.segmented)
            .onChange(of: state.policy) { _, newValue in
                state.pushHistory()
                if newValue == .none { state.policyAmount = 0 }
            }

            VStack(alignment: .leading, spacing: 8) {
                HStack {
                    Text(state.policy == .tax ? "Tax per unit" : state.policy == .subsidy ? "Subsidy per unit" : "Amount")
                        .font(.subheadline)
                    Spacer()
                    Text("$\(Int(state.policyAmount))")
                        .font(.subheadline.monospacedDigit())
                        .foregroundStyle(.secondary)
                }

                Slider(value: $state.policyAmount, in: 0...30, step: 1)
                    .disabled(state.policy == .none)
            }
        }
    }
}

struct QuickActionsView: View {
    @Bindable var state: MarketState
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationStack {
            List {
                Section("Common scenarios") {
                    Button {
                        state.imposeTax()
                        dismiss()
                    } label: {
                        Label("Impose tax", systemImage: "arrow.up.circle.fill")
                    }

                    Button {
                        state.imposeSubsidy()
                        dismiss()
                    } label: {
                        Label("Impose subsidy", systemImage: "arrow.down.circle.fill")
                    }

                    Button {
                        state.increaseDemand()
                        dismiss()
                    } label: {
                        Label("Increase demand", systemImage: "chart.line.uptrend.xyaxis")
                    }

                    Button {
                        state.reduceCost()
                        dismiss()
                    } label: {
                        Label("Reduce production cost", systemImage: "arrow.down.forward.circle")
                    }
                }
            }
            .navigationTitle("Quick actions")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    Button("Done") { dismiss() }
                }
            }
        }
    }
}
