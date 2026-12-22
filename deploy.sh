#!/usr/bin/env bash
set -e

echo "🪨 WAI CHECK - Firebase Hosting Deployer"

if ! command -v firebase &> /dev/null; then
  npm install -g firebase-tools
fi

if [ ! -f .firebaserc ]; then
  firebase login
  firebase use --add
fi

firebase deploy --only hosting --project wai-check
echo "✅ เสร็จเรียบร้อย!"
