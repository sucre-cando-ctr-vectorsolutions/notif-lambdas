#!/bin/bash

# Script to prepare Lambda bundles (resolves npm workspaces issue)

set -e

PROJECT_ROOT="/Users/macdesarrollo/WebstormProjects/notif-lambdas"
SUPPORT_API_DIR="$PROJECT_ROOT/support-api/services/support-api"
SUPPORT_COMMON_DIR="$PROJECT_ROOT/support-api/packages/support-common"

echo "🔧 Preparing Lambda bundles..."

# ─── Prepare support-api ───────────────────────────────────────────────

echo ""
echo "📦 Preparing support-api Lambda..."

# Create temporary directory
TEMP_DIR=$(mktemp -d)
trap "rm -rf $TEMP_DIR" EXIT

cd "$TEMP_DIR"

# Copy structure
mkdir -p support-api-lambda/node_modules/support-common

# Copy source code
cp -r "$SUPPORT_API_DIR/src" support-api-lambda/
cp "$SUPPORT_API_DIR/package.json" support-api-lambda/

# Copy support-common (all except test/)
cp -r "$SUPPORT_COMMON_DIR/src" support-api-lambda/node_modules/support-common/
cp -r "$SUPPORT_COMMON_DIR/taxonomy" support-api-lambda/node_modules/support-common/
cp "$SUPPORT_COMMON_DIR/package.json" support-api-lambda/node_modules/support-common/

# Copy node_modules dependencies (resolve symlinks)
# First check which modules we need
cd "$PROJECT_ROOT/support-api"
DEPS=$(npm ls --depth=0 --json | jq -r '.dependencies | keys[]' 2>/dev/null || echo "")

# Copy ALL node_modules (all dependencies and sub-dependencies)
cp -r "$PROJECT_ROOT/support-api/node_modules" "$TEMP_DIR/support-api-lambda/" 2>/dev/null || true

# Clean symlinks that don't work in Lambda
find "$TEMP_DIR/support-api-lambda/node_modules" -type l -name "support-*" -delete 2>/dev/null || true

# Create the zip
cd "$TEMP_DIR"
zip -r "$PROJECT_ROOT/lambda-support-api.zip" support-api-lambda/

echo "✅ Lambda bundle created: $PROJECT_ROOT/lambda-support-api.zip"
echo ""
echo "📊 Zip contents:"
unzip -l "$PROJECT_ROOT/lambda-support-api.zip" | head -30

echo ""
echo "✨ Ready to deploy to AWS Lambda"
echo "Handler: src/lambdas/search.handler"
echo "        or src/lambdas/timeline.handler"
