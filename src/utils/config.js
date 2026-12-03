/**
 * Configuration management
 * Reads and manages simpleapk.yaml project config
 */

import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import YAML from 'yaml';

const CONFIG_FILENAME = 'simpleapk.yaml';

const DEFAULT_CONFIG = {
  app: {
    name: 'MyApp',
    package: 'com.example.myapp',
    versionName: '1.0.0',
    versionCode: 1,
    minSdk: 24,
    targetSdk: 34,
    compileSdk: 34,
  },
  build: {
    type: 'debug', // debug | release
    language: 'kotlin', // kotlin | java
    outputDir: './build/outputs',
    gradle: {
      jvmArgs: '-Xmx2048m',
      parallel: true,
      daemon: true,
      caching: true,
    },
  },
  signing: {
    keystore: null,
    keystorePassword: null,
    keyAlias: null,
    keyPassword: null,
    v1SigningEnabled: true,
    v2SigningEnabled: true,
    v3SigningEnabled: false,
  },
  dependencies: [],
};

/**
 * Find the config file path in a project directory
 */
export function findConfigPath(dir = process.cwd()) {
  const configPath = join(dir, CONFIG_FILENAME);
  return existsSync(configPath) ? configPath : null;
}

/**
 * Read and parse the config file
 */
export function readConfig(dir = process.cwd()) {
  const configPath = findConfigPath(dir);
  if (!configPath) {
    return { ...DEFAULT_CONFIG };
  }

  try {
    const raw = readFileSync(configPath, 'utf8');
    const parsed = YAML.parse(raw) || {};
    return deepMerge(DEFAULT_CONFIG, parsed);
  } catch (err) {
    throw new Error(`Failed to parse ${CONFIG_FILENAME}: ${err.message}`);
  }
}

/**
 * Write the config file
 */
export function writeConfig(config, dir = process.cwd()) {
  const configPath = join(dir, CONFIG_FILENAME);
  const content = YAML.stringify(config, { indent: 2 });
  writeFileSync(configPath, content, 'utf8');
  return configPath;
}

/**
 * Deep merge two objects
 */
function deepMerge(target, source) {
  const result = { ...target };
  for (const key of Object.keys(source)) {
    if (
      source[key] &&
      typeof source[key] === 'object' &&
      !Array.isArray(source[key]) &&
      target[key] &&
      typeof target[key] === 'object'
    ) {
      result[key] = deepMerge(target[key], source[key]);
    } else {
      result[key] = source[key];
    }
  }
  return result;
}

export { DEFAULT_CONFIG, CONFIG_FILENAME };
