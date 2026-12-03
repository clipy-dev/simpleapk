/**
 * simpleapk run - Build and install APK on device/emulator
 */

import { logger } from '../utils/logger.js';
import { readConfig } from '../utils/config.js';
import { getEnvironment } from '../utils/environment.js';
import { buildWithGradle, buildRaw } from '../core/builder.js';
import { exec } from '../utils/process.js';

export function runCommand(program) {
  program
    .command('run')
    .description('Build and install APK on connected device')
    .option('-r, --release', 'Build and install release APK')
    .option('--raw', 'Use raw SDK build pipeline')
    .option('-d, --device <serial>', 'Target specific device')
    .option('--no-build', 'Skip build, install existing APK')
    .option('--verbose', 'Show detailed output')
    .action(async (options) => {
      try {
        await runOnDevice(options);
      } catch (err) {
        logger.error(err.message);
        process.exit(1);
      }
    });
}

async function runOnDevice(options) {
  logger.banner();

  const projectDir = process.cwd();
  const config = readConfig(projectDir);

  if (!config) {
    throw new Error('No simpleapk.yaml found. Run "simpleapk init" first.');
  }

  const env = getEnvironment();

  if (!env.java.found) {
    throw new Error('Java/JDK not found. Run "simpleapk doctor" for help.');
  }

  if (!env.androidSdk.found) {
    throw new Error('Android SDK not found. Run "simpleapk install-sdk".');
  }

  if (!env.androidSdk.tools.adb) {
    throw new Error('adb not found in Android SDK. Install platform-tools.');
  }

  const adb = env.androidSdk.tools.adb;

  // Check for connected devices
  logger.step('Checking connected devices...');
  const { stdout: devicesOutput } = await exec(`"${adb}" devices -l`);
  const lines = devicesOutput.split('\n').filter(l => l.includes('device') && !l.startsWith('List'));

  if (lines.length === 0) {
    throw new Error(
      'No devices connected. Connect a device via USB or start an emulator.\n' +
      'Tip: Run "adb devices" to check connectivity.'
    );
  }

  const deviceSerial = options.device || lines[0].split(/\s+/)[0];
  logger.info(`Target device: ${deviceSerial}`);

  let apkPath;

  if (options.build !== false) {
    // Build APK
    const buildType = options.release ? 'release' : 'debug';
    const useRaw = options.raw || config.build?.type === 'raw';

    if (useRaw) {
      apkPath = await buildRaw({ projectDir, config, buildType, env, verbose: options.verbose });
    } else {
      apkPath = await buildWithGradle({
        projectDir, config, buildType, env, verbose: options.verbose,
      });
    }
  } else {
    // Find existing APK
    const { readdirSync, existsSync } = await import('node:fs');
    const { join } = await import('node:path');
    const outputDir = config.build?.outputDir || 'build/output';
    const fullOutputDir = join(projectDir, outputDir);

    if (!existsSync(fullOutputDir)) {
      throw new Error('No build output found. Run "simpleapk build" first.');
    }

    const apks = readdirSync(fullOutputDir).filter(f => f.endsWith('.apk'));
    if (apks.length === 0) {
      throw new Error('No APK found in build output. Run "simpleapk build" first.');
    }

    apkPath = join(fullOutputDir, apks[apks.length - 1]);
  }

  // Install APK
  logger.step('Installing APK...');
  const installArgs = ['-s', deviceSerial, 'install', '-r', `"${apkPath}"`];
  await exec(`"${adb}" ${installArgs.join(' ')}`, { verbose: options.verbose });

  logger.success('APK installed successfully!');

  // Launch app
  logger.step('Launching app...');
  const activity = `${config.app.package}/.MainActivity`;
  await exec(
    `"${adb}" -s ${deviceSerial} shell am start -n ${activity}`,
    { verbose: options.verbose }
  );

  logger.success(`App launched on ${deviceSerial}`);
}
