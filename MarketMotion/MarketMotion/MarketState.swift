import SwiftUI

@Observable
class MarketState {
    var demands: [Curve] = [EconomicsCalculator.initialDemand]
    var supplies: [Curve] = [EconomicsCalculator.initialSupply]
    var activeDemandId: Int = 1
    var activeSupplyId: Int = 1
    var policy: PolicyType = .none
    var policyAmount: Double = 0
    var showSurplus: Bool = true
    var showGrid: Bool = true
    var examMode: Bool = true
    var areaView: AreaView = .components
    var nextDemandId: Int = 2
    var nextSupplyId: Int = 2

    // New Phase 3 features
    var comparisonMode: Bool = false
    var snapshotState: StateSnapshot?

    // History for undo/redo
    var history: [StateSnapshot] = []
    var historyIndex: Int = -1

    let baseline: MarketModel

    init() {
        self.baseline = EconomicsCalculator.calculateMarket(
            demand: EconomicsCalculator.initialDemand,
            supply: EconomicsCalculator.initialSupply
        )
    }

    struct StateSnapshot {
        let demands: [Curve]
        let supplies: [Curve]
        let activeDemandId: Int
        let activeSupplyId: Int
        let policy: PolicyType
        let policyAmount: Double
    }

    var activeDemand: Curve {
        demands.first(where: { $0.id == activeDemandId }) ?? demands[0]
    }

    var activeSupply: Curve {
        supplies.first(where: { $0.id == activeSupplyId }) ?? supplies[0]
    }

    func updateActiveDemand(_ updater: (inout Curve) -> Void) {
        if let index = demands.firstIndex(where: { $0.id == activeDemandId }) {
            updater(&demands[index])
        }
    }

    func updateActiveSupply(_ updater: (inout Curve) -> Void) {
        if let index = supplies.firstIndex(where: { $0.id == activeSupplyId }) {
            updater(&supplies[index])
        }
    }

    func getModel() -> MarketModel {
        return EconomicsCalculator.calculateMarket(
            demand: activeDemand,
            supply: activeSupply,
            policy: policy,
            amount: policyAmount
        )
    }

    func addDemand() {
        let previous = activeDemand
        let next = Curve(
            id: nextDemandId,
            elasticity: previous.elasticity,
            shift: min(60, max(-60, previous.shift + 8))
        )
        demands.append(next)
        activeDemandId = next.id
        nextDemandId += 1
    }

    func addSupply() {
        let previous = activeSupply
        let next = Curve(
            id: nextSupplyId,
            elasticity: previous.elasticity,
            shift: min(60, max(-60, previous.shift - 8))
        )
        supplies.append(next)
        activeSupplyId = next.id
        nextSupplyId += 1
    }

    func removeDemand(_ id: Int) {
        guard demands.count > 1 else { return }
        if let index = demands.firstIndex(where: { $0.id == id }) {
            demands.remove(at: index)
            if activeDemandId == id {
                activeDemandId = demands[min(index, demands.count - 1)].id
            }
        }
    }

    func removeSupply(_ id: Int) {
        guard supplies.count > 1 else { return }
        if let index = supplies.firstIndex(where: { $0.id == id }) {
            supplies.remove(at: index)
            if activeSupplyId == id {
                activeSupplyId = supplies[min(index, supplies.count - 1)].id
            }
        }
    }

    func reset() {
        demands = [EconomicsCalculator.initialDemand]
        supplies = [EconomicsCalculator.initialSupply]
        activeDemandId = 1
        activeSupplyId = 1
        policy = .none
        policyAmount = 0
        showSurplus = true
        showGrid = true
        nextDemandId = 2
        nextSupplyId = 2
        areaView = .components
        comparisonMode = false
        snapshotState = nil
        history = []
        historyIndex = -1
    }

    // Comparison mode
    func takeSnapshot() {
        snapshotState = StateSnapshot(
            demands: demands,
            supplies: supplies,
            activeDemandId: activeDemandId,
            activeSupplyId: activeSupplyId,
            policy: policy,
            policyAmount: policyAmount
        )
    }

    func toggleComparisonMode() {
        if !comparisonMode {
            takeSnapshot()
            comparisonMode = true
        } else {
            comparisonMode = false
            snapshotState = nil
        }
    }

    func getSnapshotModel() -> MarketModel? {
        guard let snapshot = snapshotState else { return nil }
        let demand = snapshot.demands.first(where: { $0.id == snapshot.activeDemandId }) ?? snapshot.demands[0]
        let supply = snapshot.supplies.first(where: { $0.id == snapshot.activeSupplyId }) ?? snapshot.supplies[0]
        return EconomicsCalculator.calculateMarket(demand: demand, supply: supply, policy: snapshot.policy, amount: snapshot.policyAmount)
    }

    // Undo/Redo
    func pushHistory() {
        let snapshot = StateSnapshot(
            demands: demands,
            supplies: supplies,
            activeDemandId: activeDemandId,
            activeSupplyId: activeSupplyId,
            policy: policy,
            policyAmount: policyAmount
        )
        history = Array(history.prefix(historyIndex + 1))
        history.append(snapshot)
        historyIndex = history.count - 1
    }

    func undo() {
        guard historyIndex > 0 else { return }
        historyIndex -= 1
        restoreSnapshot(history[historyIndex])
    }

    func redo() {
        guard historyIndex < history.count - 1 else { return }
        historyIndex += 1
        restoreSnapshot(history[historyIndex])
    }

    var canUndo: Bool { historyIndex > 0 }
    var canRedo: Bool { historyIndex < history.count - 1 }

    private func restoreSnapshot(_ snapshot: StateSnapshot) {
        demands = snapshot.demands
        supplies = snapshot.supplies
        activeDemandId = snapshot.activeDemandId
        activeSupplyId = snapshot.activeSupplyId
        policy = snapshot.policy
        policyAmount = snapshot.policyAmount
    }

    // Quick actions
    func imposeTax() {
        pushHistory()
        policy = .tax
        policyAmount = 10
    }

    func imposeSubsidy() {
        pushHistory()
        policy = .subsidy
        policyAmount = 8
    }

    func increaseDemand() {
        pushHistory()
        updateActiveDemand { $0.shift = min(60, $0.shift + 15) }
    }

    func reduceCost() {
        pushHistory()
        addSupply()
        updateActiveSupply { $0.shift = -12 }
    }
}

enum AreaView: String, CaseIterable, Identifiable {
    case components = "CS + PS"
    case cs = "Consumer surplus (CS)"
    case ps = "Producer surplus (PS)"
    case tss = "Total social surplus (TSS)"
    case government = "Tax / subsidy shares"
    case dwl = "Deadweight loss (DWL)"

    var id: String { rawValue }
}
