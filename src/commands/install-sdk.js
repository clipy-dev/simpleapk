/**
 * simpleapk install-sdk - Install/setup Android SDK
 */

import { existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';
import { logger } from '../utils/logger.js';
import { detectOS } from '../utils/environment.js';
import { exec, commandExists } from '../utils/process.js';

export function installSdkCommand(program) {
  program
    .command('install-sdk')
    .description('Download and set up Android SDK command-line tools')
    .option('--path <dir>', 'Installation directory')
    .option('--accept-licenses', 'Auto-accept SDK licenses')
    .action(async (options) => {
      try {
        await installSdk(options);
      } catch (err) {
        logger.error(err.message);
        process.exit(1);
      }
    });
}

async function installSdk(options) {
  logger.banner();
  logger.info('Setting up Android SDK...\n');

  const os = detectOS();
  const home = homedir();

  // Determine install path
  let sdkRoot = options.path;
  if (!sdkRoot) {
    if (process.env.ANDROID_HOME) {
      sdkRoot = process.env.ANDROID_HOME;
    } else if (process.env.ANDROID_SDK_ROOT) {
      sdkRoot = process.env.ANDROID_SDK_ROOT;
    } else {
      sdkRoot = join(home, 'Android', 'Sdk');
      if (os.platform === 'darwin') {
        sdkRoot = join(home, 'Library', 'Android', 'sdk');
      }
    }
  }

  logger.info(`SDK location: ${sdkRoot}`);

  // Check if sdkmanager exists
  const cmdlineToolsDir = join(sdkRoot, 'cmdline-tools', 'latest', 'bin');
  const sdkmanager = join(cmdlineToolsDir, 'sdkmanager');

  if (existsSync(sdkmanager)) {
    logger.success('Android SDK command-line tools already installed.');
  } else {
    logger.step('Android SDK command-line tools not found.');
    logger.blank();
    logger.info('To install the Android SDK:');
    logger.blank();

    console.log('  Option 1: Android Studio (Recommended)');
    console.log('    Download from: https://developer.android.com/studio');
    console.log('    The SDK is installed automatically with Android Studio.\n');

    console.log('  Option 2: Command-line tools only');
    console.log('    Download from: https://developer.android.com/studio#command-line-tools-only');

    if (os.platform === 'linux') {
      console.log(`
    # Linux setup:
    mkdir -p ${sdkRoot}/cmdline-tools
    cd ${sdkRoot}/cmdline-tools
    # Download and unzip commandlinetools-linux
    unzip commandlinetools-linux-*.zip
    mv cmdline-tools latest
      `);
    } else if (os.platform === 'darwin') {
      console.log(`
    # macOS setup:
    mkdir -p ${sdkRoot}/cmdline-tools
    cd ${sdkRoot}/cmdline-tools
    # Download and unzip commandlinetools-mac
    unzip commandlinetools-mac-*.zip
    mv cmdline-tools latest
      `);

      if (commandExists('brew')) {
        console.log('    # Or via Homebrew:');
        console.log('    brew install --cask android-commandlinetools\n');
      }
    } else {
      console.log(`
    # Windows setup:
    # Download commandlinetools-win zip
    # Extract to ${sdkRoot}\\cmdline-tools\\latest
      `);
    }

    console.log(`  Then set environment variable:`);
    if (os.platform === 'win32') {
      console.log(`    set ANDROID_HOME=${sdkRoot}`);
    } else {
      console.log(`    export ANDROID_HOME="${sdkRoot}"`);
      console.log(`    export PATH="$ANDROID_HOME/cmdline-tools/latest/bin:$ANDROID_HOME/platform-tools:$PATH"`);
    }

    logger.blank();
    return;
  }

  // Install required SDK packages
  logger.step('Installing required SDK packages...');

  const packages = [
    'platform-tools',
    'build-tools;34.0.0',
    'platforms;android-34',
  ];

  for (const pkg of packages) {
    logger.step(`Installing ${pkg}...`);
    try {
      const licenseFlag = options.acceptLicenses ? '--yes' : '';
      await exec(`"${sdkmanager}" ${licenseFlag} "${pkg}"`, {
        env: { ...process.env, ANDROID_HOME: sdkRoot, ANDROID_SDK_ROOT: sdkRoot },
        verbose: true,
      });
      logger.success(`  Installed ${pkg}`);
    } catch (err) {
      logger.warn(`  Failed to install ${pkg}: ${err.message}`);
      if (!options.acceptLicenses) {
        logger.dim('  Try: simpleapk install-sdk --accept-licenses');
      }
    }
  }

  logger.blank();
  logger.success('Android SDK setup complete!');
  logger.info('Run "simpleapk doctor" to verify everything is working.');
}
