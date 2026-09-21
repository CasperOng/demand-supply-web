import Foundation

struct Curve: Identifiable, Codable, Equatable {
    let id: Int
    var elasticity: Double
    var shift: Double
}

struct CurveParameters {
    let slope: Double
    let intercept: Double
}

struct MarketModel {
    let demand: Curve
    let supply: Curve
    let policy: PolicyType
    let wedge: Double

    let da: Double
    let db: Double
    let sa: Double
    let sb: Double
    let supplyZero: Double

    let qBase: Double
    let pBase: Double
    let q: Double
    let buyerPrice: Double
    let sellerPrice: Double

    let cs: Double
    let ps: Double
    let transfer: Double
    let totalSurplus: Double
    let baseTotal: Double
    let dwl: Double

    let buyerBurden: Double
    let sellerBurden: Double
    let buyerBenefit: Double
    let sellerBenefit: Double
    let buyerSubsidyShare: Double
    let sellerSubsidyShare: Double
}

enum PolicyType: String, CaseIterable, Codable {
    case none = "None"
    case tax = "Tax"
    case subsidy = "Subsidy"
}

struct Point: Equatable {
    let q: Double
    let p: Double
}

struct WelfareRegions {
    let cs: [Point]
    let ps: [Point]
    let transfer: [Point]
    let buyerIncidence: [Point]
    let sellerIncidence: [Point]
    let tssPositive: [Point]
    let tssNegative: [Point]
    let dwl: [Point]
}

class EconomicsCalculator {
    static let initialDemand = Curve(id: 1, elasticity: 1.1, shift: 0)
    static let initialSupply = Curve(id: 1, elasticity: 0.8, shift: 0)

    static func curveParameters(_ curve: Curve, kind: String) -> CurveParameters {
        let slope = 72.0 / (curve.elasticity * 50.0)
        let intercept = 72.0 + (kind == "demand" ? slope : -slope) * 50.0 + curve.shift
        return CurveParameters(slope: slope, intercept: intercept)
    }

    static func calculateMarket(demand: Curve, supply: Curve, policy: PolicyType = .none, amount: Double = 0) -> MarketModel {
        let demandParams = curveParameters(demand, kind: "demand")
        let supplyParams = curveParameters(supply, kind: "supply")

        let db = demandParams.slope
        let da = demandParams.intercept
        let sb = supplyParams.slope
        let sa = supplyParams.intercept

        let wedge: Double
        switch policy {
        case .tax:
            wedge = amount
        case .subsidy:
            wedge = -amount
        case .none:
            wedge = 0
        }

        func quantityFor(_ gap: Double) -> Double {
            let linearQ = (da - sa - gap) / (db + sb)
            return max(0, sa + sb * linearQ < 0 ? (da - gap) / db : linearQ)
        }

        let qBase = quantityFor(0)
        let pBase = da - db * qBase
        let q = quantityFor(wedge)
        let buyerPrice = da - db * q
        let sellerPrice = max(0, sa + sb * q)
        let supplyZero = max(0, -sa / sb)

        func productionCost(_ quantity: Double) -> Double {
            if sa < 0 {
                return 0.5 * sb * pow(max(0, quantity - supplyZero), 2)
            } else {
                return sa * quantity + 0.5 * sb * quantity * quantity
            }
        }

        let cs = 0.5 * db * q * q
        let ps = sellerPrice * q - productionCost(q)
        let transfer = wedge * q
        let totalSurplus = cs + ps + transfer
        let baseCs = 0.5 * db * qBase * qBase
        let basePs = pBase * qBase - productionCost(qBase)
        let baseTotal = baseCs + basePs
        let dwl = max(0, baseTotal - totalSurplus)

        let buyerBurden = policy == .tax ? (buyerPrice - pBase) * q : 0
        let sellerBurden = policy == .tax ? (pBase - sellerPrice) * q : 0
        let buyerBenefit = policy == .subsidy ? cs - baseCs : 0
        let sellerBenefit = policy == .subsidy ? ps - basePs : 0
        let buyerSubsidyShare = policy == .subsidy ? (pBase - buyerPrice) * q : 0
        let sellerSubsidyShare = policy == .subsidy ? (sellerPrice - pBase) * q : 0

        return MarketModel(
            demand: demand,
            supply: supply,
            policy: policy,
            wedge: wedge,
            da: da, db: db,
            sa: sa, sb: sb,
            supplyZero: supplyZero,
            qBase: qBase,
            pBase: pBase,
            q: q,
            buyerPrice: buyerPrice,
            sellerPrice: sellerPrice,
            cs: cs, ps: ps,
            transfer: transfer,
            totalSurplus: totalSurplus,
            baseTotal: baseTotal,
            dwl: dwl,
            buyerBurden: buyerBurden,
            sellerBurden: sellerBurden,
            buyerBenefit: buyerBenefit,
            sellerBenefit: sellerBenefit,
            buyerSubsidyShare: buyerSubsidyShare,
            sellerSubsidyShare: sellerSubsidyShare
        )
    }

    static func welfareRegions(_ model: MarketModel) -> WelfareRegions {
        func demandAt(_ q: Double) -> Double {
            return model.da - model.db * q
        }

        func supplyAt(_ q: Double) -> Double {
            return max(0, model.sa + model.sb * q)
        }

        func supplyPoints(from: Double, to: Double) -> [Point] {
            var points = [Point(q: from, p: supplyAt(from))]
            if model.supplyZero > from && model.supplyZero < to {
                points.append(Point(q: model.supplyZero, p: 0))
            }
            points.append(Point(q: to, p: supplyAt(to)))
            return points
        }

        func betweenCurves(from: Double, to: Double) -> [Point] {
            guard to > from else { return [] }
            var points = [
                Point(q: from, p: demandAt(from)),
                Point(q: to, p: demandAt(to))
            ]
            points.append(contentsOf: supplyPoints(from: from, to: to).reversed())
            return points
        }

        func rectangle(bottom: Double, top: Double) -> [Point] {
            guard model.q > 0 && abs(top - bottom) > 1e-8 else { return [] }
            return [
                Point(q: 0, p: bottom),
                Point(q: model.q, p: bottom),
                Point(q: model.q, p: top),
                Point(q: 0, p: top)
            ]
        }

        let cs = model.q > 0 ? [
            Point(q: 0, p: model.da),
            Point(q: model.q, p: model.buyerPrice),
            Point(q: 0, p: model.buyerPrice)
        ] : []

        let ps = model.q > 0 ? [Point(q: 0, p: model.sellerPrice), Point(q: model.q, p: model.sellerPrice)] + supplyPoints(from: 0, to: model.q).reversed() : []

        return WelfareRegions(
            cs: cs,
            ps: ps,
            transfer: rectangle(bottom: min(model.buyerPrice, model.sellerPrice), top: max(model.buyerPrice, model.sellerPrice)),
            buyerIncidence: rectangle(bottom: min(model.buyerPrice, model.pBase), top: max(model.buyerPrice, model.pBase)),
            sellerIncidence: rectangle(bottom: min(model.sellerPrice, model.pBase), top: max(model.sellerPrice, model.pBase)),
            tssPositive: betweenCurves(from: 0, to: min(model.q, model.qBase)),
            tssNegative: model.q > model.qBase ? betweenCurves(from: model.qBase, to: model.q) : [],
            dwl: betweenCurves(from: min(model.q, model.qBase), to: max(model.q, model.qBase))
        )
    }
}
