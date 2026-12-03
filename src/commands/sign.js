/**
 * simpleapk sign - Sign an APK
 */

import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { logger } from '../utils/logger.js';
import { readConfig } from '../utils/config.js';
import { getEnvironment } from '../utils/environment.js';
import { signApk, verifySignature } from '../core/signer.js';

export function signCommand(program) {
  program
    .command('sign <apk>')
    .description('Sign an APK file')
    .option('-k, --keystore <path>', 'Keystore file path')
    .option('--ks-pass <password>', 'Keystore password')
    .option('--key-alias <alias>', 'Key alias')
    .option('--key-pass <password>', 'Key password')
    .option('--v1', 'Enable v1 (JAR) signing', true)
    .option('--v2', 'Enable v2 signing', true)
    .option('--v3', 'Enable v3 signing', false)
    .option('--verify', 'Verify signature after signing')
    .option('--verbose', 'Show detailed output')
    .action(async (apk, options) => {
      try {
        await signApkCommand(apk, options);
      } catch (err) {
        logger.error(err.message);
        process.exit(1);
      }
    });
}

async function signApkCommand(apkFile, options) {
  logger.banner();

  const apkPath = resolve(apkFile);

  if (!existsSync(apkPath)) {
    throw new Error(`APK file not found: ${apkPath}`);
  }

  const config = readConfig(process.cwd());
  const env = getEnvironment();

  if (!env.androidSdk.found) {
    throw new Error('Android SDK not found. Needed for apksigner/zipalign.');
  }

  const signingConfig = {
    keystore: options.keystore || config?.signing?.keystore,
    storePass: options.ksPass || config?.signing?.storePassword,
    keyAlias: options.keyAlias || config?.signing?.keyAlias,
    keyPass: options.keyPass || config?.signing?.keyPassword,
    v1: options.v1,
    v2: options.v2,
    v3: options.v3,
  };

  if (!signingConfig.keystore) {
    throw new Error(
      'No keystore specified. Use --keystore <path> or set it in simpleapk.yaml.'
    );
  }

  if (!existsSync(signingConfig.keystore)) {
    throw new Error(
      `Keystore not found: ${signingConfig.keystore}\n` +
      'Run "simpleapk keystore create" to generate one.'
    );
  }

  logger.info(`Signing: ${apkPath}`);
  logger.dim(`Keystore: ${signingConfig.keystore}`);

  const signedPath = await signApk({
    apkPath,
    ...signingConfig,
    env,
    verbose: options.verbose,
  });

  logger.success(`APK signed: ${signedPath}`);

  if (options.verify) {
    logger.step('Verifying signature...');
    const result = await verifySignature(signedPath, env);
    if (result.valid) {
      logger.success('Signature verified successfully!');
    } else {
      logger.error('Signature verification failed!');
      process.exit(1);
    }
  }
}
