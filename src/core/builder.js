/**
 * APK Builder - Core build engine
 *
 * Supports two build modes:
 * 1. Gradle mode - For standard Android projects with build.gradle
 * 2. Raw mode - Direct AAPT2 + d8 + apksigner pipeline (no Gradle needed)
 */

import { existsSync, mkdirSync, copyFileSync, statSync, readdirSync } from 'node:fs';
import { join, basename } from 'node:path';
import { exec } from '../utils/process.js';
import { findGradle, findAndroidSdk, findJava, detectOS } from '../utils/environment.js';
import { logger } from '../utils/logger.js';

/**
 * Build an APK using Gradle
 */
export async function buildWithGradle(options = {}) {
  const {
    projectDir = process.cwd(),
    config = {},
    buildType = 'debug',
    flavor = null,
    clean = false,
    stacktrace = false,
    parallel = true,
    verbose = false,
  } = options;

  const gradle = findGradle(projectDir);
  if (!gradle.found) {
    throw new Error(
      'Gradle not found. Run "simpleapk init" to create a project with Gradle wrapper, ' +
      'or install Gradle globally: https://gradle.org/install/'
    );
  }

  const java = findJava();
  if (!java.found) {
    throw new Error(
      'Java/JDK not found. Install JDK 17+:\n' +
      '  macOS: brew install openjdk@17\n' +
      '  Linux: sudo apt install openjdk-17-jdk\n' +
      '  Windows: https://adoptium.net/'
    );
  }

  // Determine the Gradle task
  let task;
  if (flavor) {
    const capitalizedFlavor = flavor.charAt(0).toUpperCase() + flavor.slice(1);
    const capitalizedType = buildType.charAt(0).toUpperCase() + buildType.slice(1);
    task = `assemble${capitalizedFlavor}${capitalizedType}`;
  } else {
    task = buildType === 'release' ? 'assembleRelease' : 'assembleDebug';
  }

  const gradleCmd = gradle.path;
  const args = [];

  if (clean) args.push('clean');
  args.push(task);
  if (stacktrace) args.push('--stacktrace');
  if (parallel) args.push('--parallel');

  // Add JVM args
  const env = { ...process.env };
  if (java.home) {
    env.JAVA_HOME = java.home;
  }

  logger.step(`Running: ${basename(gradleCmd)} ${args.join(' ')}`);

  const startTime = Date.now();

  await exec(`"${gradleCmd}" ${args.join(' ')}`, {
    cwd: projectDir,
    env,
    verbose,
  });

  const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);

  // Find the output APK
  const apkPath = findOutputApk(projectDir, buildType, flavor);

  return apkPath;
}

/**
 * Build an APK using raw Android SDK tools (no Gradle)
 * Pipeline: AAPT2 compile → AAPT2 link → javac/kotlinc → d8 → merge → zipalign → apksigner
 */
export async function buildRaw(options = {}) {
  const {
    projectDir = process.cwd(),
    config = {},
    buildType = 'debug',
    env: envInfo,
    verbose = false,
    sourceDir = 'src/main/java',
    resDir = 'src/main/res',
    manifestPath = 'src/main/AndroidManifest.xml',
  } = options;

  const sdk = findAndroidSdk();
  if (!sdk.found) {
    throw new Error('Android SDK not found. Run "simpleapk install-sdk" or set ANDROID_HOME.');
  }

  const java = findJava();
  if (!java.found) {
    throw new Error('Java/JDK not found. Install JDK 17+.');
  }

  if (!sdk.tools.aapt2) throw new Error('aapt2 not found in Android SDK build-tools.');
  if (!sdk.tools.d8) throw new Error('d8 not found in Android SDK build-tools.');

  const buildDir = join(projectDir, 'build', 'simpleapk');
  const compiledResDir = join(buildDir, 'compiled-res');
  const classesDir = join(buildDir, 'classes');
  const dexDir = join(buildDir, 'dex');
  const outputDir = join(projectDir, 'build', 'outputs', 'apk', buildType);

  // Create directories
  for (const dir of [compiledResDir, classesDir, dexDir, outputDir]) {
    mkdirSync(dir, { recursive: true });
  }

  const startTime = Date.now();
  const androidJar = join(sdk.path, 'platforms', sdk.platformVersion, 'android.jar');

  if (!existsSync(androidJar)) {
    throw new Error(`android.jar not found at ${androidJar}. Install platform ${sdk.platformVersion}.`);
  }

  // Step 1: Compile resources with AAPT2
  logger.step('Compiling resources...');
  const fullResDir = join(projectDir, resDir);
  if (existsSync(fullResDir)) {
    await exec(`"${sdk.tools.aapt2}" compile --dir "${fullResDir}" -o "${join(compiledResDir, 'resources.zip')}"`);
  }

  // Step 2: Link resources
  logger.step('Linking resources...');
  const linkedApk = join(buildDir, 'linked.apk');
  const linkCmd = [
    `"${sdk.tools.aapt2}"`, 'link',
    '-o', `"${linkedApk}"`,
    '-I', `"${androidJar}"`,
    '--manifest', `"${join(projectDir, manifestPath)}"`,
    '--auto-add-overlay',
  ];

  const resZip = join(compiledResDir, 'resources.zip');
  if (existsSync(resZip)) {
    linkCmd.push(`"${resZip}"`);
  }

  linkCmd.push('--java', `"${join(buildDir, 'generated')}"`);

  await exec(linkCmd.join(' '));

  // Step 3: Compile Java source code
  logger.step('Compiling source code...');
  const fullSourceDir = join(projectDir, sourceDir);
  const sourceFiles = findFiles(fullSourceDir, '.java');
  const kotlinFiles = findFiles(fullSourceDir, '.kt');

  if (sourceFiles.length > 0) {
    await exec(`javac -source 17 -target 17 -classpath "${androidJar}" -d "${classesDir}" ${sourceFiles.map(f => `"${f}"`).join(' ')}`);
  }

  if (kotlinFiles.length > 0) {
    await exec(`kotlinc -classpath "${androidJar}" -d "${classesDir}" ${kotlinFiles.map(f => `"${f}"`).join(' ')}`);
  }

  // Step 4: Convert to DEX
  logger.step('Converting to DEX bytecode...');
  const classFiles = findFiles(classesDir, '.class');
  if (classFiles.length > 0) {
    await exec(`"${sdk.tools.d8}" --output "${dexDir}" --lib "${androidJar}" ${classFiles.map(f => `"${f}"`).join(' ')}`);
  }

  // Step 5: Build final APK
  logger.step('Packaging APK...');
  const unsignedApk = join(buildDir, 'app-unsigned.apk');
  copyFileSync(linkedApk, unsignedApk);

  // Add DEX files to APK
  const AdmZip = (await import('adm-zip')).default;
  const zip = new AdmZip(unsignedApk);
  const dexFile = join(dexDir, 'classes.dex');
  if (existsSync(dexFile)) {
    zip.addLocalFile(dexFile);
  }
  zip.writeZip(unsignedApk);

  // Step 6: Zipalign
  logger.step('Aligning APK...');
  const alignedApk = join(buildDir, 'app-aligned.apk');
  if (sdk.tools.zipalign) {
    await exec(`"${sdk.tools.zipalign}" -f -p 4 "${unsignedApk}" "${alignedApk}"`);
  } else {
    copyFileSync(unsignedApk, alignedApk);
  }

  // Step 7: Sign
  const finalApk = join(outputDir, `app-${buildType}.apk`);
  if (buildType === 'debug') {
    logger.step('Signing with debug key...');
    await debugSign(alignedApk, finalApk, sdk, java);
  } else {
    // For release, copy unsigned and let the user sign separately
    copyFileSync(alignedApk, finalApk);
    logger.warn('Release APK is unsigned. Run "simpleapk sign" to sign it.');
  }

  return finalApk;
}

/**
 * Sign APK with auto-generated debug keystore
 */
async function debugSign(inputApk, outputApk, sdk, java) {
  const os = detectOS();
  const home = process.env.HOME || process.env.USERPROFILE;
  const debugKeystorePath = join(home, '.android', 'debug.keystore');

  // Create debug keystore if it doesn't exist
  if (!existsSync(debugKeystorePath)) {
    mkdirSync(join(home, '.android'), { recursive: true });
    const keytool = java.home
      ? join(java.home, 'bin', `keytool${os === 'windows' ? '.exe' : ''}`)
      : 'keytool';

    await exec(
      `"${keytool}" -genkeypair -keystore "${debugKeystorePath}" -storepass android -alias androiddebugkey -keypass android -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Android Debug,O=Android,C=US"`
    );
  }

  if (sdk.tools.apksigner) {
    await exec(
      `"${sdk.tools.apksigner}" sign --ks "${debugKeystorePath}" --ks-pass pass:android --ks-key-alias androiddebugkey --key-pass pass:android --out "${outputApk}" "${inputApk}"`
    );
  } else {
    // Fallback to jarsigner
    const jarsigner = java.home
      ? join(java.home, 'bin', `jarsigner${os === 'windows' ? '.exe' : ''}`)
      : 'jarsigner';

    copyFileSync(inputApk, outputApk);
    await exec(
      `"${jarsigner}" -keystore "${debugKeystorePath}" -storepass android -keypass android -signedjar "${outputApk}" "${inputApk}" androiddebugkey`
    );
  }
}

/**
 * Find the output APK after a Gradle build
 */
function findOutputApk(projectDir, buildType, flavor) {
  const possiblePaths = [
    join(projectDir, 'app', 'build', 'outputs', 'apk', buildType, `app-${buildType}.apk`),
    join(projectDir, 'app', 'build', 'outputs', 'apk', buildType, `app-${buildType}-unsigned.apk`),
    join(projectDir, 'build', 'outputs', 'apk', buildType, `app-${buildType}.apk`),
  ];

  if (flavor) {
    possiblePaths.unshift(
      join(projectDir, 'app', 'build', 'outputs', 'apk', flavor, buildType, `app-${flavor}-${buildType}.apk`)
    );
  }

  for (const p of possiblePaths) {
    if (existsSync(p)) return p;
  }

  // Glob search for any APK
  return findFirstFile(join(projectDir, 'app', 'build', 'outputs', 'apk'), '.apk')
    || findFirstFile(join(projectDir, 'build', 'outputs', 'apk'), '.apk')
    || null;
}

/**
 * Recursively find files with a given extension
 */
function findFiles(dir, ext) {
  if (!existsSync(dir)) return [];
  const files = [];
  const entries = readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...findFiles(fullPath, ext));
    } else if (entry.name.endsWith(ext)) {
      files.push(fullPath);
    }
  }
  return files;
}

/**
 * Find the first file with a given extension in a directory tree
 */
function findFirstFile(dir, ext) {
  if (!existsSync(dir)) return null;
  const files = findFiles(dir, ext);
  return files.length > 0 ? files[0] : null;
}

export { findOutputApk };
