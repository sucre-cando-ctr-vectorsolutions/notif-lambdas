#!/usr/bin/env node
'use strict';

/**
 * Builds the Lambda Layer artifact for support-common.
 *
 * Output structure (required by AWS Lambda Node.js layers):
 *   packages/support-common/layer/
 *     nodejs/
 *       node_modules/
 *         support-common/      <- package files (src/, taxonomy/, package.json)
 *           node_modules/      <- production dependencies only
 *
 * Usage:
 *   node scripts/build-layer.js
 *   npm run build:layer
 */

const { execSync } = require('child_process');
const fs   = require('fs');
const path = require('path');

const ROOT  = path.resolve(__dirname, '..');
const LAYER = path.join(ROOT, 'layer', 'nodejs', 'node_modules', 'support-common');

console.log('Building Lambda Layer for support-common...');

// 1. Clean previous build
if (fs.existsSync(path.join(ROOT, 'layer'))) {
  fs.rmSync(path.join(ROOT, 'layer'), { recursive: true, force: true });
}

// 2. Create target directory
fs.mkdirSync(LAYER, { recursive: true });

// 3. Copy source files (exclude layer/, test/, scripts/, node_modules/)
const EXCLUDE = new Set(['layer', 'test', 'scripts', 'node_modules', '.git']);

function copyDir(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    if (EXCLUDE.has(entry.name)) continue;
    const srcPath  = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDir(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

copyDir(ROOT, LAYER);

// 4. Install production dependencies inside the layer copy
console.log('Installing production dependencies...');
execSync('npm install --production --ignore-scripts', {
  cwd:   LAYER,
  stdio: 'inherit',
});

const layerZipDir = path.join(ROOT, 'layer');
console.log(`\nLayer built successfully at: ${layerZipDir}`);
console.log('Run `sam build` or zip the layer/ directory to deploy.\n');
