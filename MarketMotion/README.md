# Market Motion iOS

Native iOS app for the Market Motion economics simulator.

## Building

**With XcodeGen (for CI/CD):**
```bash
cd MarketMotion
brew install xcodegen
xcodegen generate
xcodebuild -project MarketMotion.xcodeproj -scheme MarketMotion
```

**Manual Xcode Setup:**
1. Open Xcode > File > New > Project > iOS App
2. Name: MarketMotion, Bundle ID: com.marketmotion.app, iOS 17.0+
3. Add all `.swift` files from `MarketMotion/` directory
4. Add `Info.plist` to target
5. Build & Run

## Files

- **MarketMotionApp.swift** - @main entry point
- **EconomicsModel.swift** - Swift port of economics.js (218 lines)
- **MarketState.swift** - @Observable state management (124 lines)
- **ContentView.swift** - Adaptive UI layouts (300+ lines)
- **MarketChartView.swift** - Canvas chart rendering (150+ lines)
- **Info.plist** - App configuration
- **project.yml** - XcodeGen configuration

## CI/CD

GitHub Actions builds unsigned IPAs automatically. Download from Actions > Artifacts.

Install via:
- AltStore (free sideloading)
- Sideloadly
- Xcode Devices window
- Re-sign with your certificate

## Features

✓ Pure SwiftUI with iOS 17+ @Observable
✓ Adaptive layouts (iPad 3-column, iPhone scrollable)
✓ Multiple curve comparison
✓ Exam and numerical modes
✓ Tax/subsidy with welfare visualization
✓ Canvas-based interactive charts
✓ Native iOS controls

## Architecture

Same economic model as the web app, ported to Swift. Canvas API for chart rendering. GeometryReader for responsive layouts. No external dependencies.
