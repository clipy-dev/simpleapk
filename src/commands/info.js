/**
 * simpleapk info - Analyze an APK file
 */

import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { logger } from '../utils/logger.js';
import { getEnvironment } from '../utils/environment.js';
import { analyzeApk, printAnalysis } from '../core/analyzer.js';

export function infoCommand(program) {
  program
    .command('info <apk>')
    .description('Analyze an APK file')
    .option('--json', 'Output as JSON')
    .action(async (apk, options) => {
      try {
        await showInfo(apk, options);
      } catch (err) {
        logger.error(err.message);
        process.exit(1);
      }
    });
}

async function showInfo(apkFile, options) {
  const apkPath = resolve(apkFile);

  if (!existsSync(apkPath)) {
    throw new Error(`APK file not found: ${apkPath}`);
  }

  const env = getEnvironment();

  logger.info(`Analyzing: ${apkPath}`);
  logger.blank();

  const analysis = await analyzeApk(apkPath, env);

  if (options.json) {
    console.log(JSON.stringify(analysis, null, 2));
  } else {
    printAnalysis(analysis);
  }
}
