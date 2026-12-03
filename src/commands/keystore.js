/**
 * simpleapk keystore - Manage keystores
 */

import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { logger } from '../utils/logger.js';
import { createKeystore } from '../core/signer.js';

export function keystoreCommand(program) {
  const cmd = program
    .command('keystore')
    .description('Manage Android keystores');

  cmd
    .command('create')
    .description('Create a new keystore for APK signing')
    .requiredOption('-o, --output <path>', 'Output keystore file path')
    .requiredOption('--alias <alias>', 'Key alias name')
    .option('--storepass <password>', 'Keystore password', 'android')
    .option('--keypass <password>', 'Key password', 'android')
    .option('--cn <name>', 'Common Name', 'Android Developer')
    .option('--org <org>', 'Organization', 'SimpleAPK')
    .option('--country <country>', 'Country code', 'US')
    .option('--validity <days>', 'Validity in days', '10000')
    .option('--algorithm <alg>', 'Key algorithm', 'RSA')
    .option('--keysize <size>', 'Key size', '2048')
    .action(async (options) => {
      try {
        await createKeystoreCommand(options);
      } catch (err) {
        logger.error(err.message);
        process.exit(1);
      }
    });

  cmd
    .command('info <keystore>')
    .description('Show keystore information')
    .option('--storepass <password>', 'Keystore password', 'android')
    .action(async (keystore, options) => {
      try {
        await showKeystoreInfo(keystore, options);
      } catch (err) {
        logger.error(err.message);
        process.exit(1);
      }
    });
}

async function createKeystoreCommand(options) {
  logger.banner();

  const outputPath = resolve(options.output);

  if (existsSync(outputPath)) {
    throw new Error(`Keystore already exists: ${outputPath}`);
  }

  logger.info('Creating new keystore...');

  const dname = `CN=${options.cn}, O=${options.org}, C=${options.country}`;

  await createKeystore({
    keystorePath: outputPath,
    alias: options.alias,
    storePass: options.storepass,
    keyPass: options.keypass,
    dname,
    algorithm: options.algorithm,
    keySize: parseInt(options.keysize),
    validity: parseInt(options.validity),
  });

  logger.success(`Keystore created: ${outputPath}`);
  logger.blank();
  logger.info('Add to simpleapk.yaml:');
  console.log(`
signing:
  keystore: ${options.output}
  storePassword: ${options.storepass}
  keyAlias: ${options.alias}
  keyPassword: ${options.keypass}
`);

  logger.warn('⚠ Keep your keystore safe! You need the same keystore to update your app.');
}

async function showKeystoreInfo(keystoreFile, options) {
  const keystorePath = resolve(keystoreFile);

  if (!existsSync(keystorePath)) {
    throw new Error(`Keystore not found: ${keystorePath}`);
  }

  const { exec: execAsync } = await import('../utils/process.js');

  logger.info(`Keystore: ${keystorePath}`);
  logger.blank();

  try {
    const { stdout } = await execAsync(
      `keytool -list -v -keystore "${keystorePath}" -storepass "${options.storepass}"`
    );
    console.log(stdout);
  } catch (err) {
    throw new Error(`Failed to read keystore: ${err.message}\nCheck that the password is correct.`);
  }
}
