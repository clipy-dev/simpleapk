#!/usr/bin/env node

/**
 * SimpleAPK - A lightweight CLI tool for building Android APKs
 * https://github.com/clipy-dev/simpleapk
 */

import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { Command } from 'commander';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const require = createRequire(import.meta.url);
const pkg = require(join(__dirname, '..', 'package.json'));

const program = new Command();

program
  .name('simpleapk')
  .description('A lightweight CLI tool to build, sign, and analyze Android APKs without Android Studio')
  .version(pkg.version, '-v, --version');

// Import commands
const { initCommand } = await import('../src/commands/init.js');
const { buildCommand } = await import('../src/commands/build.js');
const { runCommand } = await import('../src/commands/run.js');
const { signCommand } = await import('../src/commands/sign.js');
const { infoCommand } = await import('../src/commands/info.js');
const { doctorCommand } = await import('../src/commands/doctor.js');
const { cleanCommand } = await import('../src/commands/clean.js');
const { configCommand } = await import('../src/commands/config.js');
const { keystoreCommand } = await import('../src/commands/keystore.js');
const { installSdkCommand } = await import('../src/commands/install-sdk.js');

// Register commands
initCommand(program);
buildCommand(program);
runCommand(program);
signCommand(program);
infoCommand(program);
doctorCommand(program);
cleanCommand(program);
configCommand(program);
keystoreCommand(program);
installSdkCommand(program);

// Default action: show help
if (process.argv.length <= 2) {
  program.outputHelp();
}

program.parse(process.argv);
