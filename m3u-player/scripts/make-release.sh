#!/usr/bin/env bash
# Builds the IPK and its Homebrew manifest into m3u-player/release/, which is served over HTTPS
# from raw.githubusercontent.com and is what the apps-repo package file points at.
#
# Needs webosbrew-gen-manifest from https://github.com/webosbrew/dev-toolbox-cli on PATH, e.g.
#   git clone https://github.com/webosbrew/dev-toolbox-cli && cargo build --release --manifest-path dev-toolbox-cli/Cargo.toml -p gen-manifest
#   PATH="$PWD/dev-toolbox-cli/target/release:$PATH" npm run release
#
# Bump "version" in app/appinfo.json first, then commit the new files in release/ to main.
set -euo pipefail
cd "$(dirname "$0")/.."

repo="msulikowski96-cmd/genkit"
id=$(node -p "require('./app/appinfo.json').id")
version=$(node -p "require('./app/appinfo.json').version")
ipk="${id}_${version}_all.ipk"

rm -rf dist
npx ares-package --check app
npx ares-package app -o dist

rm -rf release
mkdir release
cp "dist/${ipk}" release/
# The manifest stores the IPK's file name, which resolves next to the manifest itself.
webosbrew-gen-manifest \
  -p "release/${ipk}" \
  -o "release/${id}.manifest.json" \
  -i "https://raw.githubusercontent.com/${repo}/main/m3u-player/assets/icon160.png" \
  -l "https://github.com/${repo}" \
  -r false

echo "Release files for ${id} ${version}:"
ls -l release
