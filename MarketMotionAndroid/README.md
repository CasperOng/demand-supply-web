# Market Motion Android

Native Android app for the Market Motion economics simulator.

## Requirements

- Android Studio Hedgehog (2023.1.1) or newer
- JDK 17
- Android SDK 34
- Minimum Android version: 8.0 Oreo (API 26)

## Building Locally

### With Android Studio
1. Open Android Studio
2. File → Open → Select `MarketMotionAndroid` directory
3. Wait for Gradle sync to complete
4. Run → Run 'app' (or press Shift+F10)

### Command Line
```bash
cd MarketMotionAndroid
./gradlew assembleDebug          # Build debug APK
./gradlew assembleRelease        # Build release APK (unsigned)
./gradlew installDebug           # Install on connected device
```

## CI/CD

GitHub Actions automatically builds APKs on every push to `main`:
- **Debug APK** - Ready to install for testing
- **Release APK** - Unsigned, ready to be signed with your keystore

Download from: Actions → Latest run → Artifacts

## Architecture

- **Jetpack Compose** - Modern declarative UI
- **Material Design 3** - Google's latest design system
- **Kotlin** - 100% Kotlin codebase
- **ViewModel** - State management with lifecycle awareness

### Project Structure
```
app/src/main/java/com/marketmotion/app/
├── EconomicsModel.kt      # Kotlin port of economics calculations
├── MarketViewModel.kt     # State management
├── MainActivity.kt        # App entry point
├── Theme.kt              # Material Design 3 theming
└── (UI components to be added)
```

## Features

✓ Exact same economic model as web and iOS versions
✓ Material Design 3 with dynamic color support
✓ Dark mode support
✓ Adaptive layouts for phones and tablets
✓ No external dependencies beyond AndroidX and Compose

## Installing APKs

**Debug APK:**
- Download from GitHub Actions
- Enable "Install from unknown sources" in Android settings
- Install via file manager or ADB: `adb install app-debug.apk`

**Release APK (signing required):**
```bash
# Generate keystore (one time)
keytool -genkey -v -keystore my-key.keystore -alias my-alias \
  -keyalg RSA -keysize 2048 -validity 10000

# Sign APK
jarsigner -verbose -sigalg SHA256withRSA -digestalg SHA-256 \
  -keystore my-key.keystore app-release-unsigned.apk my-alias

# Optimize
zipalign -v 4 app-release-unsigned.apk market-motion-release.apk
```

## Development Status

🚧 **In Progress** - Basic structure created, UI components being added

## License

Educational tool for HKDSE Economics. Not affiliated with EDB or HKEAA.
