/**
 * Process execution utilities
 * Wraps child_process with better DX
 */

import { spawn, execSync } from 'node:child_process';

/**
 * Execute a command with real-time output streaming
 */
export function exec(command, args = [], options = {}) {
  return new Promise((resolve, reject) => {
    const {
      cwd = process.cwd(),
      env = process.env,
      silent = false,
      onStdout = null,
      onStderr = null,
    } = options;

    const child = spawn(command, args, {
      cwd,
      env,
      stdio: silent ? 'pipe' : ['inherit', 'pipe', 'pipe'],
      shell: process.platform === 'win32',
    });

    let stdout = '';
    let stderr = '';

    if (child.stdout) {
      child.stdout.on('data', (data) => {
        const text = data.toString();
        stdout += text;
        if (!silent) process.stdout.write(text);
        if (onStdout) onStdout(text);
      });
    }

    if (child.stderr) {
      child.stderr.on('data', (data) => {
        const text = data.toString();
        stderr += text;
        if (!silent) process.stderr.write(text);
        if (onStderr) onStderr(text);
      });
    }

    child.on('close', (code) => {
      if (code === 0) {
        resolve({ stdout, stderr, code });
      } else {
        const err = new Error(`Command failed with exit code ${code}: ${command} ${args.join(' ')}`);
        err.code = code;
        err.stdout = stdout;
        err.stderr = stderr;
        reject(err);
      }
    });

    child.on('error', (err) => {
      reject(err);
    });
  });
}

/**
 * Execute a command synchronously and return output
 */
export function execQuiet(command, options = {}) {
  try {
    return execSync(command, {
      encoding: 'utf8',
      stdio: ['pipe', 'pipe', 'pipe'],
      ...options,
    }).trim();
  } catch {
    return null;
  }
}

/**
 * Check if a command exists on the system
 */
export function commandExists(cmd) {
  const checkCmd = process.platform === 'win32' ? `where ${cmd}` : `which ${cmd}`;
  return execQuiet(checkCmd) !== null;
}
