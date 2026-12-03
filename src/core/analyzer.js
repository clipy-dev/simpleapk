/**
 * APK Analyzer
 * Extract and display info about APK files
 */

import { existsSync, statSync, readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { exec } from '../utils/process.js';
import { findAndroidSdk } from '../utils/environment.js';
import { logger } from '../utils/logger.js';

/**
 * Analyze an APK file and return structured info
 */
export async function analyzeApk(apkPath) {
  if (!existsSync(apkPath)) {
    throw new Error(`APK not found: ${apkPath}`);
  }

  const stats = statSync(apkPath);
  const AdmZip = (await import('adm-zip')).default;
  const zip = new AdmZip(apkPath);

  const result = {
    fileName: basename(apkPath),
    filePath: apkPath,
    fileSize: stats.size,
    fileSizeHuman: formatSize(stats.size),
    manifest: null,
    permissions: [],
    components: { activities: [], services: [], receivers: [], providers: [] },
    signatures: null,
    dexInfo: null,
    resources: null,
  };

  // Parse AndroidManifest using aapt2 if available
  const sdk = findAndroidSdk();
  if (sdk.found && sdk.tools.aapt2) {
    try {
      const dumpResult = await exec(sdk.tools.aapt2, ['dump', 'badging', apkPath], { silent: true });
      result.manifest = parseAaptOutput(dumpResult.stdout);
    } catch {
      // Try aapt (v1) format
    }
  }

  // Analyze APK contents
  const entries = zip.getEntries();
  const sizeBreakdown = {
    dex: 0,
    resources: 0,
    assets: 0,
    nativeLibs: 0,
    other: 0,
  };

  let dexCount = 0;

  for (const entry of entries) {
    const name = entry.entryName;
    const size = entry.header.compressedSize || entry.header.size;

    if (name.endsWith('.dex')) {
      sizeBreakdown.dex += size;
      dexCount++;
    } else if (name.startsWith('res/') || name === 'resources.arsc') {
      sizeBreakdown.resources += size;
    } else if (name.startsWith('assets/')) {
      sizeBreakdown.assets += size;
    } else if (name.startsWith('lib/')) {
      sizeBreakdown.nativeLibs += size;
    } else {
      sizeBreakdown.other += size;
    }
  }

  result.dexInfo = { count: dexCount };
  result.sizeBreakdown = {
    dex: { bytes: sizeBreakdown.dex, human: formatSize(sizeBreakdown.dex) },
    resources: { bytes: sizeBreakdown.resources, human: formatSize(sizeBreakdown.resources) },
    assets: { bytes: sizeBreakdown.assets, human: formatSize(sizeBreakdown.assets) },
    nativeLibs: { bytes: sizeBreakdown.nativeLibs, human: formatSize(sizeBreakdown.nativeLibs) },
    other: { bytes: sizeBreakdown.other, human: formatSize(sizeBreakdown.other) },
  };

  // Check architectures (native libs)
  const architectures = new Set();
  for (const entry of entries) {
    if (entry.entryName.startsWith('lib/')) {
      const parts = entry.entryName.split('/');
      if (parts.length >= 2) {
        architectures.add(parts[1]);
      }
    }
  }
  result.architectures = [...architectures];

  // Count total entries
  result.totalEntries = entries.length;

  // Verify signature
  if (sdk.found && sdk.tools.apksigner) {
    try {
      const verifyResult = await exec(sdk.tools.apksigner, ['verify', '--print-certs', apkPath], { silent: true });
      result.signatures = { valid: true, details: verifyResult.stdout.trim() };
    } catch {
      result.signatures = { valid: false, details: 'APK is not signed or signature is invalid' };
    }
  }

  return result;
}

/**
 * Parse aapt2 dump badging output
 */
function parseAaptOutput(output) {
  const info = {
    packageName: null,
    versionCode: null,
    versionName: null,
    minSdk: null,
    targetSdk: null,
    compileSdk: null,
    appName: null,
    permissions: [],
    activities: [],
    launchActivity: null,
  };

  for (const line of output.split('\n')) {
    // Package info
    if (line.startsWith('package:')) {
      const nameMatch = line.match(/name='([^']+)'/);
      const vcMatch = line.match(/versionCode='([^']+)'/);
      const vnMatch = line.match(/versionName='([^']+)'/);
      if (nameMatch) info.packageName = nameMatch[1];
      if (vcMatch) info.versionCode = vcMatch[1];
      if (vnMatch) info.versionName = vnMatch[1];
    }

    // SDK versions
    if (line.startsWith('sdkVersion:')) {
      info.minSdk = line.match(/'(\d+)'/)?.[1];
    }
    if (line.startsWith('targetSdkVersion:')) {
      info.targetSdk = line.match(/'(\d+)'/)?.[1];
    }

    // App name
    if (line.startsWith('application-label:')) {
      info.appName = line.match(/'([^']+)'/)?.[1];
    }

    // Permissions
    if (line.startsWith('uses-permission:')) {
      const perm = line.match(/name='([^']+)'/)?.[1];
      if (perm) info.permissions.push(perm);
    }

    // Launchable activity
    if (line.startsWith('launchable-activity:')) {
      info.launchActivity = line.match(/name='([^']+)'/)?.[1];
    }
  }

  return info;
}

/**
 * Format bytes into human-readable size
 */
function formatSize(bytes) {
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / Math.pow(1024, i)).toFixed(1)} ${units[i]}`;
}

/**
 * Print a formatted analysis report
 */
export function printAnalysis(analysis) {
  logger.title(`APK Analysis: ${analysis.fileName}`);

  console.log(`  File size:      ${analysis.fileSizeHuman}`);
  console.log(`  Total entries:  ${analysis.totalEntries}`);
  console.log(`  DEX files:      ${analysis.dexInfo?.count || 0}`);

  if (analysis.architectures.length > 0) {
    console.log(`  Architectures:  ${analysis.architectures.join(', ')}`);
  }

  if (analysis.manifest) {
    const m = analysis.manifest;
    logger.title('App Info');
    if (m.appName) console.log(`  App name:       ${m.appName}`);
    if (m.packageName) console.log(`  Package:        ${m.packageName}`);
    if (m.versionName) console.log(`  Version:        ${m.versionName} (${m.versionCode})`);
    if (m.minSdk) console.log(`  Min SDK:        ${m.minSdk}`);
    if (m.targetSdk) console.log(`  Target SDK:     ${m.targetSdk}`);
    if (m.launchActivity) console.log(`  Launch:         ${m.launchActivity}`);

    if (m.permissions.length > 0) {
      logger.title('Permissions');
      for (const perm of m.permissions) {
        const short = perm.replace('android.permission.', '');
        console.log(`  - ${short}`);
      }
    }
  }

  logger.title('Size Breakdown');
  const breakdown = analysis.sizeBreakdown;
  const bar = (bytes, total) => {
    const pct = total > 0 ? (bytes / total * 100) : 0;
    const filled = Math.round(pct / 5);
    return `${'█'.repeat(filled)}${'░'.repeat(20 - filled)} ${pct.toFixed(1)}%`;
  };

  const total = analysis.fileSize;
  console.log(`  DEX code:    ${bar(breakdown.dex.bytes, total)}  ${breakdown.dex.human}`);
  console.log(`  Resources:   ${bar(breakdown.resources.bytes, total)}  ${breakdown.resources.human}`);
  console.log(`  Assets:      ${bar(breakdown.assets.bytes, total)}  ${breakdown.assets.human}`);
  console.log(`  Native libs: ${bar(breakdown.nativeLibs.bytes, total)}  ${breakdown.nativeLibs.human}`);
  console.log(`  Other:       ${bar(breakdown.other.bytes, total)}  ${breakdown.other.human}`);

  if (analysis.signatures) {
    logger.title('Signature');
    console.log(`  Valid: ${analysis.signatures.valid ? '✔ Yes' : '✖ No'}`);
    if (analysis.signatures.details) {
      for (const line of analysis.signatures.details.split('\n').slice(0, 5)) {
        logger.dim(line.trim());
      }
    }
  }

  logger.blank();
}
