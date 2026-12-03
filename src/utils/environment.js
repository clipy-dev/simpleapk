/**
 * Environment detection utilities
 * Finds JDK, Android SDK, Gradle, and other tools
 */

import { execSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { homedir, platform } from 'node:os';

/**
 * Run a command and return trimmed stdout, or null on failure
 */
function tryExec(cmd) {
  try {
    return execSync(cmd, { encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] }).trim();
  } catch {
    return null;
  }
}

/**
 * Detect the operating system
 */
export function detectOS() {
  const p = platform();
  if (p === 'win32') return 'windows';
  if (p === 'darwin') return 'macos';
  return 'linux';
}

/**
 * Find Java / JDK installation
 */
export function findJava() {
  const result = { found: false, version: null, home: null, path: null };

  // Check JAVA_HOME first
  if (process.env.JAVA_HOME) {
    const javaHome = process.env.JAVA_HOME;
    const os = detectOS();
    const javaBin = os === 'windows'
      ? join(javaHome, 'bin', 'java.exe')
      : join(javaHome, 'bin', 'java');

    if (existsSync(javaBin)) {
      result.found = true;
      result.home = javaHome;
      result.path = javaBin;
    }
  }

  // Try `java` on PATH
  if (!result.found) {
    const javaPath = tryExec(detectOS() === 'windows' ? 'where java' : 'which java');
    if (javaPath) {
      result.found = true;
      result.path = javaPath.split('\n')[0];
    }
  }

  // Get version
  if (result.found) {
    const versionOutput = tryExec(`"${result.path || 'java'}" -version 2>&1`);
    if (versionOutput) {
      const match = versionOutput.match(/version "([^"]+)"/);
      if (match) {
        result.version = match[1];
      }
    }
  }

  // Try to find JAVA_HOME from java path
  if (result.found && !result.home && result.path) {
    // java binary is typically at JAVA_HOME/bin/java
    const binDir = resolve(result.path, '..');
    const possibleHome = resolve(binDir, '..');
    if (existsSync(join(possibleHome, 'lib'))) {
      result.home = possibleHome;
    }
  }

  return result;
}

/**
 * Find Android SDK installation
 */
export function findAndroidSdk() {
  const result = {
    found: false,
    path: null,
    buildToolsVersion: null,
    platformVersion: null,
    tools: {
      aapt2: null,
      d8: null,
      zipalign: null,
      apksigner: null,
      adb: null,
      sdkmanager: null,
    },
  };

  // Check ANDROID_HOME / ANDROID_SDK_ROOT
  const sdkPath = process.env.ANDROID_HOME
    || process.env.ANDROID_SDK_ROOT
    || process.env.ANDROID_SDK;

  if (sdkPath && existsSync(sdkPath)) {
    result.found = true;
    result.path = sdkPath;
  }

  // Try default locations
  if (!result.found) {
    const os = detectOS();
    const home = homedir();
    const defaultPaths = {
      windows: [
        join(home, 'AppData', 'Local', 'Android', 'Sdk'),
        'C:\\Android\\sdk',
      ],
      macos: [
        join(home, 'Library', 'Android', 'sdk'),
      ],
      linux: [
        join(home, 'Android', 'Sdk'),
        join(home, 'android-sdk'),
        '/usr/local/android-sdk',
        '/opt/android-sdk',
      ],
    };

    for (const p of defaultPaths[os] || []) {
      if (existsSync(p)) {
        result.found = true;
        result.path = p;
        break;
      }
    }
  }

  if (!result.found) return result;

  // Find build-tools version
  const buildToolsDir = join(result.path, 'build-tools');
  if (existsSync(buildToolsDir)) {
    const versions = readdirSync(buildToolsDir)
      .filter(v => /^\d+\.\d+\.\d+/.test(v))
      .sort((a, b) => {
        const pa = a.split('.').map(Number);
        const pb = b.split('.').map(Number);
        for (let i = 0; i < 3; i++) {
          if ((pa[i] || 0) !== (pb[i] || 0)) return (pb[i] || 0) - (pa[i] || 0);
        }
        return 0;
      });
    if (versions.length > 0) {
      result.buildToolsVersion = versions[0];
      const btPath = join(buildToolsDir, versions[0]);

      // Map tools
      const os = detectOS();
      const ext = os === 'windows' ? '.exe' : '';
      const batExt = os === 'windows' ? '.bat' : '';

      const toolMap = {
        aapt2: join(btPath, `aapt2${ext}`),
        d8: join(btPath, `d8${batExt}`),
        zipalign: join(btPath, `zipalign${ext}`),
        apksigner: join(btPath, `apksigner${batExt}`),
      };

      for (const [name, toolPath] of Object.entries(toolMap)) {
        if (existsSync(toolPath)) {
          result.tools[name] = toolPath;
        }
      }
    }
  }

  // Find platform version
  const platformsDir = join(result.path, 'platforms');
  if (existsSync(platformsDir)) {
    const platforms = readdirSync(platformsDir)
      .filter(v => /^android-\d+/.test(v))
      .sort((a, b) => {
        const na = parseInt(a.replace('android-', ''));
        const nb = parseInt(b.replace('android-', ''));
        return nb - na;
      });
    if (platforms.length > 0) {
      result.platformVersion = platforms[0];
    }
  }

  // Find platform-tools (adb)
  const os = detectOS();
  const adbPath = join(result.path, 'platform-tools', `adb${os === 'windows' ? '.exe' : ''}`);
  if (existsSync(adbPath)) {
    result.tools.adb = adbPath;
  }

  // Find cmdline-tools (sdkmanager)
  const cmdlineToolsDir = join(result.path, 'cmdline-tools');
  if (existsSync(cmdlineToolsDir)) {
    const versions = readdirSync(cmdlineToolsDir).sort().reverse();
    for (const v of versions) {
      const smPath = join(cmdlineToolsDir, v, 'bin', `sdkmanager${os === 'windows' ? '.bat' : ''}`);
      if (existsSync(smPath)) {
        result.tools.sdkmanager = smPath;
        break;
      }
    }
  }

  return result;
}

/**
 * Find Gradle installation or wrapper
 */
export function findGradle(projectDir) {
  const result = { found: false, path: null, isWrapper: false, version: null };

  // Check for Gradle wrapper in project
  if (projectDir) {
    const os = detectOS();
    const wrapperName = os === 'windows' ? 'gradlew.bat' : 'gradlew';
    const wrapperPath = join(projectDir, wrapperName);
    if (existsSync(wrapperPath)) {
      result.found = true;
      result.path = wrapperPath;
      result.isWrapper = true;
      return result;
    }
  }

  // Check GRADLE_HOME
  if (process.env.GRADLE_HOME) {
    const os = detectOS();
    const gradleBin = join(process.env.GRADLE_HOME, 'bin', `gradle${os === 'windows' ? '.bat' : ''}`);
    if (existsSync(gradleBin)) {
      result.found = true;
      result.path = gradleBin;
    }
  }

  // Check PATH
  if (!result.found) {
    const gradlePath = tryExec(detectOS() === 'windows' ? 'where gradle' : 'which gradle');
    if (gradlePath) {
      result.found = true;
      result.path = gradlePath.split('\n')[0];
    }
  }

  // Get version
  if (result.found) {
    const versionOutput = tryExec(`"${result.path}" --version 2>&1`);
    if (versionOutput) {
      const match = versionOutput.match(/Gradle (\d+\.\d+(?:\.\d+)?)/);
      if (match) result.version = match[1];
    }
  }

  return result;
}

/**
 * Get a summary of the full environment
 */
export function getEnvironment(projectDir = null) {
  return {
    os: detectOS(),
    java: findJava(),
    androidSdk: findAndroidSdk(),
    gradle: findGradle(projectDir),
  };
}
