/**
 * simpleapk config - View/edit simpleapk.yaml
 */

import { logger } from '../utils/logger.js';
import { readConfig, writeConfig, findConfigPath } from '../utils/config.js';

export function configCommand(program) {
  program
    .command('config')
    .description('View or modify project configuration')
    .argument('[action]', 'Action: get, set, list', 'list')
    .argument('[key]', 'Config key (dot notation, e.g., app.name)')
    .argument('[value]', 'Value to set')
    .action(async (action, key, value) => {
      try {
        await manageConfig(action, key, value);
      } catch (err) {
        logger.error(err.message);
        process.exit(1);
      }
    });
}

async function manageConfig(action, key, value) {
  const projectDir = process.cwd();
  const configPath = findConfigPath(projectDir);

  if (!configPath && action !== 'init') {
    throw new Error('No simpleapk.yaml found. Run "simpleapk init" first.');
  }

  switch (action) {
    case 'list': {
      const config = readConfig(projectDir);
      if (!config) {
        throw new Error('Could not read config.');
      }
      console.log(JSON.stringify(config, null, 2));
      break;
    }

    case 'get': {
      if (!key) {
        throw new Error('Usage: simpleapk config get <key>');
      }
      const config = readConfig(projectDir);
      const val = getNestedValue(config, key);
      if (val === undefined) {
        logger.warn(`Key "${key}" not found in config.`);
      } else if (typeof val === 'object') {
        console.log(JSON.stringify(val, null, 2));
      } else {
        console.log(val);
      }
      break;
    }

    case 'set': {
      if (!key || value === undefined) {
        throw new Error('Usage: simpleapk config set <key> <value>');
      }
      const config = readConfig(projectDir);

      // Auto-convert types
      let parsed = value;
      if (value === 'true') parsed = true;
      else if (value === 'false') parsed = false;
      else if (/^\d+$/.test(value)) parsed = parseInt(value, 10);

      setNestedValue(config, key, parsed);
      writeConfig(config, projectDir);
      logger.success(`Set ${key} = ${JSON.stringify(parsed)}`);
      break;
    }

    default:
      throw new Error(`Unknown action: ${action}. Use: list, get, set`);
  }
}

function getNestedValue(obj, path) {
  return path.split('.').reduce((o, k) => (o && o[k] !== undefined ? o[k] : undefined), obj);
}

function setNestedValue(obj, path, value) {
  const keys = path.split('.');
  let current = obj;
  for (let i = 0; i < keys.length - 1; i++) {
    if (!current[keys[i]] || typeof current[keys[i]] !== 'object') {
      current[keys[i]] = {};
    }
    current = current[keys[i]];
  }
  current[keys[keys.length - 1]] = value;
}
