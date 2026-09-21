package com.marketmotion.app

data class Curve(
    val id: Int,
    var elasticity: Double,
    var shift: Double
)

data class CurveParameters(
    val slope: Double,
    val intercept: Double
)

enum class PolicyType {
    NONE, TAX, SUBSIDY
}

data class MarketModel(
    val demand: Curve,
    val supply: Curve,
    val policy: PolicyType,
    val wedge: Double,
    val da: Double,
    val db: Double,
    val sa: Double,
    val sb: Double,
    val supplyZero: Double,
    val qBase: Double,
    val pBase: Double,
    val q: Double,
    val buyerPrice: Double,
    val sellerPrice: Double,
    val cs: Double,
    val ps: Double,
    val transfer: Double,
    val totalSurplus: Double,
    val baseTotal: Double,
    val dwl: Double,
    val buyerBurden: Double,
    val sellerBurden: Double,
    val buyerBenefit: Double,
    val sellerBenefit: Double,
    val buyerSubsidyShare: Double,
    val sellerSubsidyShare: Double
)

data class Point(val q: Double, val p: Double)

data class WelfareRegions(
    val cs: List<Point>,
    val ps: List<Point>,
    val transfer: List<Point>,
    val buyerIncidence: List<Point>,
    val sellerIncidence: List<Point>,
    val tssPositive: List<Point>,
    val tssNegative: List<Point>,
    val dwl: List<Point>
)

object EconomicsCalculator {
    val initialDemand = Curve(id = 1, elasticity = 1.1, shift = 0.0)
    val initialSupply = Curve(id = 1, elasticity = 0.8, shift = 0.0)

    fun curveParameters(curve: Curve, kind: String): CurveParameters {
        val slope = 72.0 / (curve.elasticity * 50.0)
        val intercept = 72.0 + (if (kind == "demand") slope else -slope) * 50.0 + curve.shift
        return CurveParameters(slope, intercept)
    }

    fun calculateMarket(
        demand: Curve,
        supply: Curve,
        policy: PolicyType = PolicyType.NONE,
        amount: Double = 0.0
    ): MarketModel {
        val demandParams = curveParameters(demand, "demand")
        val supplyParams = curveParameters(supply, "supply")

        val db = demandParams.slope
        val da = demandParams.intercept
        val sb = supplyParams.slope
        val sa = supplyParams.intercept

        val wedge = when (policy) {
            PolicyType.TAX -> amount
            PolicyType.SUBSIDY -> -amount
            PolicyType.NONE -> 0.0
        }

        fun quantityFor(gap: Double): Double {
            val linearQ = (da - sa - gap) / (db + sb)
            return maxOf(0.0, if (sa + sb * linearQ < 0) (da - gap) / db else linearQ)
        }

        val qBase = quantityFor(0.0)
        val pBase = da - db * qBase
        val q = quantityFor(wedge)
        val buyerPrice = da - db * q
        val sellerPrice = maxOf(0.0, sa + sb * q)
        val supplyZero = maxOf(0.0, -sa / sb)

        fun productionCost(quantity: Double): Double {
            return if (sa < 0) {
                0.5 * sb * maxOf(0.0, quantity - supplyZero).let { it * it }
            } else {
                sa * quantity + 0.5 * sb * quantity * quantity
            }
        }

        val cs = 0.5 * db * q * q
        val ps = sellerPrice * q - productionCost(q)
        val transfer = wedge * q
        val totalSurplus = cs + ps + transfer
        val baseCs = 0.5 * db * qBase * qBase
        val basePs = pBase * qBase - productionCost(qBase)
        val baseTotal = baseCs + basePs
        val dwl = maxOf(0.0, baseTotal - totalSurplus)

        val buyerBurden = if (policy == PolicyType.TAX) (buyerPrice - pBase) * q else 0.0
        val sellerBurden = if (policy == PolicyType.TAX) (pBase - sellerPrice) * q else 0.0
        val buyerBenefit = if (policy == PolicyType.SUBSIDY) cs - baseCs else 0.0
        val sellerBenefit = if (policy == PolicyType.SUBSIDY) ps - basePs else 0.0
        val buyerSubsidyShare = if (policy == PolicyType.SUBSIDY) (pBase - buyerPrice) * q else 0.0
        val sellerSubsidyShare = if (policy == PolicyType.SUBSIDY) (sellerPrice - pBase) * q else 0.0

        return MarketModel(
            demand, supply, policy, wedge,
            da, db, sa, sb, supplyZero,
            qBase, pBase, q, buyerPrice, sellerPrice,
            cs, ps, transfer, totalSurplus, baseTotal, dwl,
            buyerBurden, sellerBurden, buyerBenefit, sellerBenefit,
            buyerSubsidyShare, sellerSubsidyShare
        )
    }

    fun welfareRegions(model: MarketModel): WelfareRegions {
        fun demandAt(q: Double) = model.da - model.db * q
        fun supplyAt(q: Double) = maxOf(0.0, model.sa + model.sb * q)

        fun supplyPoints(from: Double, to: Double): List<Point> {
            val points = mutableListOf(Point(from, supplyAt(from)))
            if (model.supplyZero > from && model.supplyZero < to) {
                points.add(Point(model.supplyZero, 0.0))
            }
            points.add(Point(to, supplyAt(to)))
            return points
        }

        fun betweenCurves(from: Double, to: Double): List<Point> {
            if (to <= from) return emptyList()
            return listOf(
                Point(from, demandAt(from)),
                Point(to, demandAt(to))
            ) + supplyPoints(from, to).reversed()
        }

        fun rectangle(bottom: Double, top: Double): List<Point> {
            if (model.q <= 0 || kotlin.math.abs(top - bottom) <= 1e-8) return emptyList()
            return listOf(
                Point(0.0, bottom),
                Point(model.q, bottom),
                Point(model.q, top),
                Point(0.0, top)
            )
        }

        val cs = if (model.q > 0) listOf(
            Point(0.0, model.da),
            Point(model.q, model.buyerPrice),
            Point(0.0, model.buyerPrice)
        ) else emptyList()

        val ps = if (model.q > 0) {
            listOf(Point(0.0, model.sellerPrice), Point(model.q, model.sellerPrice)) +
                    supplyPoints(0.0, model.q).reversed()
        } else emptyList()

        return WelfareRegions(
            cs = cs,
            ps = ps,
            transfer = rectangle(minOf(model.buyerPrice, model.sellerPrice), maxOf(model.buyerPrice, model.sellerPrice)),
            buyerIncidence = rectangle(minOf(model.buyerPrice, model.pBase), maxOf(model.buyerPrice, model.pBase)),
            sellerIncidence = rectangle(minOf(model.sellerPrice, model.pBase), maxOf(model.sellerPrice, model.pBase)),
            tssPositive = betweenCurves(0.0, minOf(model.q, model.qBase)),
            tssNegative = if (model.q > model.qBase) betweenCurves(model.qBase, model.q) else emptyList(),
            dwl = betweenCurves(minOf(model.q, model.qBase), maxOf(model.q, model.qBase))
        )
    }
}
