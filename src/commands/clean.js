/**
 * simpleapk clean - Clean build artifacts
 */

import { existsSync, rmSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { logger } from '../utils/logger.js';
import { readConfig } from '../utils/config.js';
import { exec } from '../utils/process.js';

export function cleanCommand(program) {
  program
    .command('clean')
    .description('Clean build artifacts')
    .option('--gradle', 'Also run Gradle clean')
    .option('--all', 'Remove all generated files')
    .action(async (options) => {
      try {
        await cleanProject(options);
      } catch (err) {
        logger.error(err.message);
        process.exit(1);
      }
    });
}

async function cleanProject(options) {
  logger.banner();

  const projectDir = process.cwd();
  const config = readConfig(projectDir);

  logger.info('Cleaning build artifacts...');

  let cleaned = 0;

  // Clean SimpleAPK output directory
  const outputDir = join(projectDir, config?.build?.outputDir || 'build/output');
  if (existsSync(outputDir)) {
    rmSync(outputDir, { recursive: true, force: true });
    logger.step(`Removed: ${outputDir}`);
    cleaned++;
  }

  // Clean build/intermediates (raw build)
  const intermediates = join(projectDir, 'build', 'intermediates');
  if (existsSync(intermediates)) {
    rmSync(intermediates, { recursive: true, force: true });
    logger.step('Removed: build/intermediates/');
    cleaned++;
  }

  // Clean Gradle build directories
  if (options.gradle || options.all) {
    // Check for gradlew
    const gradlew = join(projectDir, process.platform === 'win32' ? 'gradlew.bat' : 'gradlew');
    if (existsSync(gradlew)) {
      logger.step('Running Gradle clean...');
      try {
        await exec(`"${gradlew}" clean`, { cwd: projectDir });
        logger.step('Gradle clean completed');
        cleaned++;
      } catch {
        logger.warn('Gradle clean failed (non-fatal)');
      }
    }

    // Also clean app/build
    const appBuild = join(projectDir, 'app', 'build');
    if (existsSync(appBuild)) {
      rmSync(appBuild, { recursive: true, force: true });
      logger.step('Removed: app/build/');
      cleaned++;
    }
  }

  if (options.all) {
    // Clean .gradle cache
    const gradleCache = join(projectDir, '.gradle');
    if (existsSync(gradleCache)) {
      rmSync(gradleCache, { recursive: true, force: true });
      logger.step('Removed: .gradle/');
      cleaned++;
    }

    // Clean root build dir
    const rootBuild = join(projectDir, 'build');
    if (existsSync(rootBuild)) {
      rmSync(rootBuild, { recursive: true, force: true });
      logger.step('Removed: build/');
      cleaned++;
    }
  }

  logger.blank();
  if (cleaned > 0) {
    logger.success(`Cleaned ${cleaned} item${cleaned > 1 ? 's' : ''}.`);
  } else {
    logger.info('Nothing to clean.');
  }
}
