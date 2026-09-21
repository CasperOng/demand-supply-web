// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "MarketMotion",
    platforms: [
        .iOS(.v17)
    ],
    products: [
        .iOSApplication(
            name: "MarketMotion",
            targets: ["MarketMotion"],
            bundleIdentifier: "com.marketmotion.app",
            teamIdentifier: "",
            displayVersion: "1.0",
            bundleVersion: "1",
            appIcon: .placeholder(icon: .house),
            accentColor: .presetColor(.blue),
            supportedDeviceFamilies: [
                .pad,
                .phone
            ],
            supportedInterfaceOrientations: [
                .portrait,
                .landscapeRight,
                .landscapeLeft,
                .portraitUpsideDown
            ]
        )
    ],
    targets: [
        .executableTarget(
            name: "MarketMotion",
            path: "Sources"
        )
    ]
)
