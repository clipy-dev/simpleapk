/**
 * simpleapk doctor - Check environment setup
 */

import { logger } from '../utils/logger.js';
import { getEnvironment } from '../utils/environment.js';

export function doctorCommand(program) {
  program
    .command('doctor')
    .description('Check your development environment')
    .action(async () => {
      try {
        await checkEnvironment();
      } catch (err) {
        logger.error(err.message);
        process.exit(1);
      }
    });
}

async function checkEnvironment() {
  logger.banner();
  logger.info('Checking development environment...\n');

  const env = getEnvironment();
  let issues = 0;

  // OS
  logger.title('System');
  logger.info(`  OS: ${env.os.platform} ${env.os.arch}`);

  // Java
  logger.blank();
  logger.title('Java / JDK');
  if (env.java.found) {
    logger.success(`  ✓ Java found: ${env.java.path}`);
    logger.dim(`    Version: ${env.java.version}`);
    if (env.java.home) {
      logger.dim(`    JAVA_HOME: ${env.java.home}`);
    }
  } else {
    logger.error('  ✗ Java/JDK not found');
    logger.dim('    Install JDK 17+: https://adoptium.net/');
    logger.dim('    Set JAVA_HOME environment variable');
    issues++;
  }

  // Android SDK
  logger.blank();
  logger.title('Android SDK');
  if (env.androidSdk.found) {
    logger.success(`  ✓ Android SDK found: ${env.androidSdk.path}`);

    if (env.androidSdk.buildToolsVersion) {
      logger.dim(`    Build Tools: ${env.androidSdk.buildToolsVersion}`);
    }
    if (env.androidSdk.platformVersion) {
      logger.dim(`    Platform: android-${env.androidSdk.platformVersion}`);
    }

    // Check individual tools
    const tools = [
      ['aapt2', 'Resource compiler'],
      ['d8', 'DEX compiler'],
      ['zipalign', 'APK alignment'],
      ['apksigner', 'APK signing'],
      ['adb', 'Android Debug Bridge'],
    ];

    logger.blank();
    logger.title('SDK Tools');
    for (const [tool, desc] of tools) {
      if (env.androidSdk.tools[tool]) {
        logger.success(`  ✓ ${tool} (${desc})`);
      } else {
        logger.warn(`  ✗ ${tool} not found (${desc})`);
        issues++;
      }
    }
  } else {
    logger.error('  ✗ Android SDK not found');
    logger.dim('    Set ANDROID_HOME or ANDROID_SDK_ROOT');
    logger.dim('    Or run: simpleapk install-sdk');
    issues++;
  }

  // Gradle
  logger.blank();
  logger.title('Gradle');
  if (env.gradle.found) {
    logger.success(`  ✓ Gradle found: ${env.gradle.path}`);
    if (env.gradle.version) {
      logger.dim(`    Version: ${env.gradle.version}`);
    }
  } else {
    logger.warn('  △ Gradle not found (optional - project wrapper will be used)');
  }

  // Summary
  logger.blank();
  logger.title('Summary');
  if (issues === 0) {
    logger.success('  All checks passed! You are ready to build APKs.');
  } else {
    logger.warn(`  ${issues} issue${issues > 1 ? 's' : ''} found. Fix them above to proceed.`);
  }
  logger.blank();
}
