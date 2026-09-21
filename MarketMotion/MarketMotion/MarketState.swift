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

    let baseline: MarketModel

    init() {
        self.baseline = EconomicsCalculator.calculateMarket(
            demand: EconomicsCalculator.initialDemand,
            supply: EconomicsCalculator.initialSupply
        )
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
            shift: min(20, max(-20, previous.shift + 8))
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
            shift: min(20, max(-20, previous.shift - 8))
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
