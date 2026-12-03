/**
 * simpleapk build - Build APK from project
 */

import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { logger } from '../utils/logger.js';
import { readConfig } from '../utils/config.js';
import { getEnvironment } from '../utils/environment.js';
import { buildWithGradle, buildRaw } from '../core/builder.js';

export function buildCommand(program) {
  program
    .command('build')
    .description('Build APK from current project')
    .option('-r, --release', 'Build release APK')
    .option('--flavor <flavor>', 'Build specific flavor')
    .option('--raw', 'Use raw SDK tools instead of Gradle')
    .option('--verbose', 'Show detailed build output')
    .option('-o, --output <dir>', 'Output directory')
    .action(async (options) => {
      try {
        await runBuild(options);
      } catch (err) {
        logger.error(err.message);
        if (options.verbose) {
          console.error(err.stack);
        }
        process.exit(1);
      }
    });
}

async function runBuild(options) {
  logger.banner();

  const projectDir = process.cwd();
  const config = readConfig(projectDir);

  if (!config) {
    throw new Error(
      'No simpleapk.yaml found. Run "simpleapk init" to create a project, or create simpleapk.yaml manually.'
    );
  }

  logger.info(`Building ${config.app.name}...`);
  logger.dim(`Package: ${config.app.package}`);
  logger.dim(`Build type: ${options.release ? 'release' : 'debug'}`);

  // Check environment
  const env = getEnvironment();

  if (!env.java.found) {
    throw new Error(
      'Java/JDK not found. Install JDK 17+ and set JAVA_HOME, or run "simpleapk doctor" for help.'
    );
  }

  if (!env.androidSdk.found) {
    throw new Error(
      'Android SDK not found. Set ANDROID_HOME or run "simpleapk install-sdk" to set up.'
    );
  }

  const buildType = options.release ? 'release' : 'debug';
  const useRaw = options.raw || config.build?.type === 'raw';

  const startTime = Date.now();

  let apkPath;

  if (useRaw) {
    logger.step('Using raw SDK build pipeline...');
    apkPath = await buildRaw({
      projectDir,
      config,
      buildType,
      env,
      verbose: options.verbose,
    });
  } else {
    logger.step('Using Gradle build...');
    apkPath = await buildWithGradle({
      projectDir,
      config,
      buildType,
      flavor: options.flavor,
      env,
      verbose: options.verbose,
    });
  }

  const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);

  if (apkPath && existsSync(apkPath)) {
    const { statSync } = await import('node:fs');
    const size = statSync(apkPath).size;
    const sizeMB = (size / (1024 * 1024)).toFixed(2);

    logger.blank();
    logger.success(`Build completed in ${elapsed}s`);
    logger.info(`APK: ${resolve(apkPath)}`);
    logger.dim(`Size: ${sizeMB} MB`);
  } else {
    throw new Error('Build completed but APK file not found.');
  }
}
