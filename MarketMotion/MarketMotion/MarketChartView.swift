import SwiftUI

struct MarketChartView: View {
    let model: MarketModel
    let baseline: MarketModel
    let showSurplus: Bool
    let showGrid: Bool
    let examMode: Bool
    let areaView: AreaView
    let allDemands: [Curve]
    let allSupplies: [Curve]
    let activeDemandId: Int
    let activeSupplyId: Int

    private let width: CGFloat = 800
    private let height: CGFloat = 540
    private let padding = EdgeInsets(top: 40, leading: 98, bottom: 85, trailing: 40)

    var body: some View {
        Canvas { context, size in
            let scale = min(size.width / width, size.height / height)
            context.scaleBy(x: scale, y: scale)

            let innerW = width - padding.leading - padding.trailing
            let innerH = height - padding.top - padding.bottom

            let maxP = ceil(max(160, model.da * 1.1, model.sellerPrice * 1.3) / 40) * 40
            let maxQ = ceil(max(100, model.q * 1.25, model.qBase * 1.2) / 20) * 20

            func xScale(_ q: Double) -> CGFloat {
                padding.leading + CGFloat(q / maxQ) * innerW
            }

            func yScale(_ p: Double) -> CGFloat {
                padding.top + innerH - CGFloat(p / maxP) * innerH
            }

            // Background
            let plotRect = CGRect(x: padding.leading, y: padding.top, width: innerW, height: innerH)
            context.fill(Path(plotRect), with: .color(.white))

            // Grid
            if showGrid {
                for i in 0...5 {
                    let p = Double(i) * maxP / 5
                    let y = yScale(p)
                    var path = Path()
                    path.move(to: CGPoint(x: padding.leading, y: y))
                    path.addLine(to: CGPoint(x: width - padding.trailing, y: y))
                    context.stroke(path, with: .color(.gray.opacity(0.2)), lineWidth: 1)
                }

                for i in 0...5 {
                    let q = Double(i) * maxQ / 5
                    let x = xScale(q)
                    var path = Path()
                    path.move(to: CGPoint(x: x, y: padding.top))
                    path.addLine(to: CGPoint(x: x, y: height - padding.bottom))
                    context.stroke(path, with: .color(.gray.opacity(0.2)), lineWidth: 1)
                }
            }

            // Welfare regions
            if showSurplus {
                let regions = EconomicsCalculator.welfareRegions(model)

                func drawPolygon(_ points: [Point], color: Color, opacity: Double = 0.3) {
                    guard !points.isEmpty else { return }
                    var path = Path()
                    path.move(to: CGPoint(x: xScale(points[0].q), y: yScale(points[0].p)))
                    for point in points.dropFirst() {
                        path.addLine(to: CGPoint(x: xScale(point.q), y: yScale(point.p)))
                    }
                    path.closeSubpath()
                    context.fill(path, with: .color(color.opacity(opacity)))
                }

                switch areaView {
                case .components, .cs:
                    drawPolygon(regions.cs, color: .blue, opacity: 0.25)
                case .ps:
                    break
                case .tss, .dwl, .government:
                    break
                }

                if areaView == .components || areaView == .ps {
                    drawPolygon(regions.ps, color: .brown, opacity: 0.25)
                }

                if areaView == .components && model.wedge > 0 {
                    drawPolygon(regions.transfer, color: .purple, opacity: 0.2)
                }

                if areaView == .government {
                    drawPolygon(regions.buyerIncidence, color: .blue, opacity: 0.25)
                    drawPolygon(regions.sellerIncidence, color: .brown, opacity: 0.25)
                }

                if areaView == .tss {
                    drawPolygon(regions.tssPositive, color: .green, opacity: 0.25)
                    drawPolygon(regions.tssNegative, color: .red, opacity: 0.25)
                }

                if areaView == .components || areaView == .dwl || areaView == .tss {
                    drawPolygon(regions.dwl, color: .yellow, opacity: 0.3)
                }
            }

            // Demand curves
            for demand in allDemands {
                let params = EconomicsCalculator.curveParameters(demand, kind: "demand")
                var path = Path()
                let p0 = params.intercept
                let p1 = params.intercept - params.slope * maxQ
                path.move(to: CGPoint(x: xScale(0), y: yScale(p0)))
                path.addLine(to: CGPoint(x: xScale(maxQ), y: yScale(p1)))

                let isActive = demand.id == activeDemandId
                context.stroke(path, with: .color(.blue.opacity(isActive ? 1.0 : 0.4)), lineWidth: isActive ? 2.5 : 2)
            }

            // Supply curves
            for supply in allSupplies {
                let params = EconomicsCalculator.curveParameters(supply, kind: "supply")
                var path = Path()
                let zeroQ = max(0, -params.intercept / params.slope)
                let p0 = max(0, params.intercept)
                let p1 = max(0, params.intercept + params.slope * maxQ)

                path.move(to: CGPoint(x: xScale(0), y: yScale(p0)))
                if zeroQ < maxQ && params.intercept < 0 {
                    path.addLine(to: CGPoint(x: xScale(zeroQ), y: yScale(0)))
                }
                path.addLine(to: CGPoint(x: xScale(maxQ), y: yScale(p1)))

                let isActive = supply.id == activeSupplyId
                context.stroke(path, with: .color(.brown.opacity(isActive ? 1.0 : 0.4)), lineWidth: isActive ? 2.5 : 2)
            }

            // Policy supply curve (dashed)
            if abs(model.wedge) > 1e-8 {
                var path = Path()
                let zeroQ = max(0, -(model.sa + model.wedge) / model.sb)
                let p0 = max(0, model.sa) + model.wedge
                let p1 = max(0, model.sa + model.sb * maxQ) + model.wedge

                path.move(to: CGPoint(x: xScale(0), y: yScale(p0)))
                if zeroQ < maxQ && model.sa + model.wedge < 0 {
                    path.addLine(to: CGPoint(x: xScale(zeroQ), y: yScale(0)))
                }
                path.addLine(to: CGPoint(x: xScale(maxQ), y: yScale(p1)))

                context.stroke(path, with: .color(.brown), style: StrokeStyle(lineWidth: 2, dash: [5, 3]))
            }

            // Equilibrium point
            if model.q > 0 {
                let eqY = yScale(model.buyerPrice)
                let eqX = xScale(model.q)
                context.fill(
                    Path(ellipseIn: CGRect(x: eqX - 5, y: eqY - 5, width: 10, height: 10)),
                    with: .color(.red)
                )
            }

            // Axes
            var xAxis = Path()
            xAxis.move(to: CGPoint(x: padding.leading, y: height - padding.bottom))
            xAxis.addLine(to: CGPoint(x: width - padding.trailing, y: height - padding.bottom))
            context.stroke(xAxis, with: .color(.black), lineWidth: 2)

            var yAxis = Path()
            yAxis.move(to: CGPoint(x: padding.leading, y: padding.top))
            yAxis.addLine(to: CGPoint(x: padding.leading, y: height - padding.bottom))
            context.stroke(yAxis, with: .color(.black), lineWidth: 2)

            // Axis labels
            if !examMode {
                // Y-axis (Price) labels
                for i in 0...5 {
                    let p = Double(i) * maxP / 5
                    let y = yScale(p)
                    let text = Text(String(format: "%.0f", p))
                        .font(.system(size: 12))
                        .foregroundColor(.black)
                    context.draw(text, at: CGPoint(x: padding.leading - 25, y: y))
                }

                // X-axis (Quantity) labels
                for i in 0...5 {
                    let q = Double(i) * maxQ / 5
                    let x = xScale(q)
                    let text = Text(String(format: "%.0f", q))
                        .font(.system(size: 12))
                        .foregroundColor(.black)
                    context.draw(text, at: CGPoint(x: x, y: height - padding.bottom + 20))
                }
            }

            // Axis titles
            let priceLabel = Text(examMode ? "Price" : "Price ($)")
                .font(.system(size: 14, weight: .medium))
                .foregroundColor(.black)
            context.draw(priceLabel, at: CGPoint(x: padding.leading, y: padding.top - 20))

            let quantityLabel = Text("Quantity")
                .font(.system(size: 14, weight: .medium))
                .foregroundColor(.black)
            context.draw(quantityLabel, at: CGPoint(x: width - padding.trailing, y: height - 10))

            // Area labels
            if showSurplus {
                let regions = EconomicsCalculator.welfareRegions(model)

                func drawLabel(_ text: String, points: [Point]) {
                    guard !points.isEmpty else { return }
                    let avgQ = points.reduce(0.0) { $0 + $1.q } / Double(points.count)
                    let avgP = points.reduce(0.0) { $0 + $1.p } / Double(points.count)
                    let label = Text(text)
                        .font(.system(size: 14, weight: .semibold))
                        .foregroundColor(.white)
                    context.draw(label, at: CGPoint(x: xScale(avgQ), y: yScale(avgP)))
                }

                if areaView == .components || areaView == .cs {
                    if model.cs > 50 { drawLabel("CS", points: regions.cs) }
                }
                if areaView == .components || areaView == .ps {
                    if model.ps > 50 { drawLabel("PS", points: regions.ps) }
                }
                if areaView == .dwl || areaView == .components {
                    if model.dwl > 50 { drawLabel("DWL", points: regions.dwl) }
                }
            }
        }
        .aspectRatio(width / height, contentMode: .fit)
        .accessibilityLabel(examMode
            ? "Demand and supply diagram"
            : "Quantity: \(String(format: "%.1f", model.q))"
        )
    }
}
