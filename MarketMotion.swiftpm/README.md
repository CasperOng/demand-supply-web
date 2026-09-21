# Market Motion iOS App

Native iOS app for Market Motion - an interactive demand and supply simulator for HKDSE Economics students.

## Features

- **Pure SwiftUI** implementation following Apple's Human Interface Guidelines
- **Adaptive layout** for iPhone and iPad (portrait and landscape)
- **Interactive charts** with live welfare region visualization
- **Multiple curve comparison** - add and switch between demand/supply curves
- **Exam and numerical modes** - symbolic or numeric price/quantity display
- **Tax and subsidy analysis** - visualize incidence, deadweight loss, and surplus changes

## Requirements

- iOS 17.0+
- Xcode 15.2+
- Swift 5.9+

## Building Locally

1. Open `MarketMotion.swiftpm` in Xcode
2. Select your target device or simulator
3. Build and run (⌘R)

For unsigned builds:
```bash
cd MarketMotion.swiftpm
xcodebuild archive \
  -scheme MarketMotion \
  -archivePath ./build/MarketMotion.xcarchive \
  -destination 'generic/platform=iOS' \
  CODE_SIGNING_ALLOWED=NO
```

## CI/CD

GitHub Actions automatically builds unsigned IPAs on every push to `main`. Download artifacts from the Actions tab.

### Workflow
- **Trigger**: Push to main, pull requests, or manual dispatch
- **Runner**: macOS 14 with Xcode 15.2
- **Output**: Unsigned IPA + dSYM files
- **Retention**: 30 days for IPAs, 90 days for build info

To install unsigned IPAs:
1. Download from GitHub Actions artifacts
2. Install via AltStore, Sideloadly, or enterprise deployment
3. Or sign with your own developer certificate

## Architecture

- **EconomicsModel.swift** - Core calculation engine (port of economics.js)
- **MarketState.swift** - Observable state management
- **ContentView.swift** - Main UI with adaptive layouts
- **MarketChartView.swift** - Canvas-based chart rendering
- **MarketMotionApp.swift** - App entry point

The economic model matches the web version exactly: linear demand/supply with zero-floor constraints, welfare polygons, and tax/subsidy wedges.

## Design

Follows iOS native design patterns:
- System fonts with SF Symbols
- Adaptive color scheme (light/dark mode)
- Native controls (Slider, Picker, Toggle)
- Three-column layout on iPad landscape
- Scrollable single-column on iPhone
- Accessible labels and semantic colors

## Web Version

The original web app is at: https://demand-supply-web.vercel.app

## License

This is an independent educational tool for HKDSE Economics. Not affiliated with EDB or HKEAA.
