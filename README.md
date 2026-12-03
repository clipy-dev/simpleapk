# SimpleAPK

> An open-source, lightweight CLI tool for building Android APKs — like Expo, but for native Android.

[![License: GPL-3.0](https://img.shields.io/badge/License-GPL--3.0-blue.svg)](LICENSE)
[![Node.js](https://img.shields.io/badge/node-%3E%3D18-brightgreen.svg)](https://nodejs.org/)

## What is SimpleAPK?

SimpleAPK streamlines Android APK building with a single CLI tool. No Android Studio required — just your JDK, Android SDK, and one command.

**Key features:**
- 🚀 **One-command project creation** — `simpleapk init MyApp`
- 🔨 **Gradle & raw SDK builds** — works with standard projects or standalone source files
- 📱 **Build + install** — `simpleapk run` builds and deploys to your device
- 🔑 **Keystore management** — create, sign, and verify APKs
- 🔍 **APK analysis** — inspect size, permissions, signatures
- 🩺 **Environment diagnostics** — `simpleapk doctor` checks your setup
- 🌐 **Cross-platform** — Windows, macOS, Linux

## Quick Start

```bash
# Install globally
npm install -g simpleapk

# Create a new project
simpleapk init MyApp --language kotlin

# Check your environment
cd MyApp
simpleapk doctor

# Build debug APK
simpleapk build

# Build and run on device
simpleapk run
```

## Requirements

- **Node.js** 18+
- **JDK** 17+ ([Adoptium](https://adoptium.net/))
- **Android SDK** (via [Android Studio](https://developer.android.com/studio) or [command-line tools](https://developer.android.com/studio#command-line-tools-only))

## Commands

| Command | Description |
|---------|-------------|
| `simpleapk init [name]` | Create a new Android project |
| `simpleapk build` | Build APK (debug or release) |
| `simpleapk run` | Build and install on device |
| `simpleapk sign <apk>` | Sign an APK file |
| `simpleapk info <apk>` | Analyze an APK |
| `simpleapk doctor` | Check environment setup |
| `simpleapk clean` | Clean build artifacts |
| `simpleapk config` | View/edit project config |
| `simpleapk keystore create` | Create a signing keystore |
| `simpleapk install-sdk` | Set up Android SDK |

## Configuration

SimpleAPK uses `simpleapk.yaml` in your project root:

```yaml
app:
  name: MyApp
  package: com.example.myapp
  versionCode: 1
  versionName: "1.0.0"
  minSdk: 24
  targetSdk: 34
  compileSdk: 34

build:
  type: gradle        # 'gradle' or 'raw'
  language: kotlin     # 'kotlin' or 'java'
  outputDir: build/output

signing:
  keystore: ./my-release-key.jks
  storePassword: ""
  keyAlias: my-key
  keyPassword: ""
```

## Build Modes

### Gradle Build (default)

Uses your project's Gradle wrapper or system Gradle:

```bash
simpleapk build              # debug
simpleapk build --release    # release
simpleapk build --flavor dev # specific flavor
```

### Raw SDK Build

Direct AAPT2 → javac/kotlinc → d8 → zipalign → apksigner pipeline:

```bash
simpleapk build --raw
```

Useful for simple apps or CI environments without Gradle.

## APK Signing

```bash
# Create a keystore
simpleapk keystore create -o release.jks --alias myapp

# Sign an APK
simpleapk sign app-release.apk -k release.jks --ks-pass mypassword --key-alias myapp

# Verify signature
simpleapk sign app-release.apk --verify
```

Debug builds are automatically signed with a debug keystore.

## Contributing

Contributions are welcome! See [CONTRIBUTING.md](CONTRIBUTING.md) for guidelines.

## License

GPL-3.0 — see [LICENSE](LICENSE) for details.
