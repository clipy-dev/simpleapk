/**
 * APK Signing utilities
 * Handles keystore creation, APK signing (v1/v2/v3), and verification
 */

import { existsSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { exec, execQuiet } from '../utils/process.js';
import { findAndroidSdk, findJava, detectOS } from '../utils/environment.js';
import { logger } from '../utils/logger.js';

/**
 * Create a new keystore
 */
export async function createKeystore(options) {
  const {
    path,
    alias,
    storePassword,
    keyPassword,
    validity = 10000,
    keyAlg = 'RSA',
    keySize = 2048,
    dname = {},
  } = options;

  const java = findJava();
  if (!java.found) {
    throw new Error('Java/JDK not found. Required for keytool.');
  }

  const os = detectOS();
  const keytool = java.home
    ? join(java.home, 'bin', `keytool${os === 'windows' ? '.exe' : ''}`)
    : 'keytool';

  // Build dname string
  const dnameStr = [
    dname.cn ? `CN=${dname.cn}` : null,
    dname.ou ? `OU=${dname.ou}` : null,
    dname.o ? `O=${dname.o}` : null,
    dname.l ? `L=${dname.l}` : null,
    dname.st ? `ST=${dname.st}` : null,
    dname.c ? `C=${dname.c}` : null,
  ]
    .filter(Boolean)
    .join(', ');

  // Ensure directory exists
  mkdirSync(dirname(path), { recursive: true });

  const args = [
    '-genkeypair',
    '-keystore', path,
    '-storepass', storePassword,
    '-alias', alias,
    '-keypass', keyPassword,
    '-keyalg', keyAlg,
    '-keysize', String(keySize),
    '-validity', String(validity),
  ];

  if (dnameStr) {
    args.push('-dname', dnameStr);
  }

  await exec(keytool, args, { silent: true });

  return { path, alias };
}

/**
 * Sign an APK file
 */
export async function signApk(apkPath, options) {
  const {
    keystorePath,
    keystorePassword,
    keyAlias,
    keyPassword,
    outputPath = null,
    v1Enabled = true,
    v2Enabled = true,
    v3Enabled = false,
  } = options;

  if (!existsSync(apkPath)) {
    throw new Error(`APK not found: ${apkPath}`);
  }

  if (!existsSync(keystorePath)) {
    throw new Error(`Keystore not found: ${keystorePath}`);
  }

  const sdk = findAndroidSdk();
  const java = findJava();

  // Zipalign first
  let alignedPath = apkPath;
  if (sdk.found && sdk.tools.zipalign) {
    logger.step('Aligning APK...');
    alignedPath = apkPath.replace('.apk', '-aligned.apk');
    await exec(sdk.tools.zipalign, [
      '-f', '-p', '4',
      apkPath,
      alignedPath,
    ], { silent: true });
  }

  const output = outputPath || apkPath.replace('.apk', '-signed.apk');

  // Prefer apksigner (v2/v3 signing)
  if (sdk.found && sdk.tools.apksigner) {
    logger.step('Signing with apksigner...');
    const args = [
      'sign',
      '--ks', keystorePath,
      '--ks-pass', `pass:${keystorePassword}`,
      '--ks-key-alias', keyAlias,
      '--key-pass', `pass:${keyPassword}`,
      '--v1-signing-enabled', String(v1Enabled),
      '--v2-signing-enabled', String(v2Enabled),
      '--v3-signing-enabled', String(v3Enabled),
      '--out', output,
      alignedPath,
    ];

    await exec(sdk.tools.apksigner, args, { silent: true });
  } else if (java.found) {
    // Fallback to jarsigner (v1 only)
    logger.warn('apksigner not found, falling back to jarsigner (v1 signature only)');
    const os = detectOS();
    const jarsigner = java.home
      ? join(java.home, 'bin', `jarsigner${os === 'windows' ? '.exe' : ''}`)
      : 'jarsigner';

    await exec(jarsigner, [
      '-keystore', keystorePath,
      '-storepass', keystorePassword,
      '-keypass', keyPassword,
      '-signedjar', output,
      alignedPath,
      keyAlias,
    ], { silent: true });
  } else {
    throw new Error('Neither apksigner nor jarsigner found. Install Android SDK or JDK.');
  }

  // Clean up aligned file if we created it
  if (alignedPath !== apkPath) {
    try {
      const { unlinkSync } = await import('node:fs');
      unlinkSync(alignedPath);
    } catch { /* ignore */ }
  }

  return { signedApk: output };
}

/**
 * Verify an APK's signature
 */
export async function verifySignature(apkPath) {
  const sdk = findAndroidSdk();

  if (sdk.found && sdk.tools.apksigner) {
    try {
      const result = await exec(sdk.tools.apksigner, [
        'verify', '--verbose', '--print-certs', apkPath,
      ], { silent: true });
      return { valid: true, output: result.stdout };
    } catch (err) {
      return { valid: false, output: err.stderr || err.message };
    }
  }

  // Fallback: use jarsigner
  const java = findJava();
  if (java.found) {
    try {
      const os = detectOS();
      const jarsigner = java.home
        ? join(java.home, 'bin', `jarsigner${os === 'windows' ? '.exe' : ''}`)
        : 'jarsigner';
      const result = await exec(jarsigner, ['-verify', '-verbose', apkPath], { silent: true });
      return { valid: true, output: result.stdout };
    } catch (err) {
      return { valid: false, output: err.stderr || err.message };
    }
  }

  throw new Error('No signing verification tool found.');
}
