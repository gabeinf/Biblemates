const { realpathSync } = require('node:fs')
const { dirname, join } = require('node:path')
const { getDefaultConfig } = require('expo/metro-config')

const config = getDefaultConfig(__dirname)
// Rive animation files are bundled as assets.
config.resolver.assetExts.push('riv')
// Skia's web build: its engine is an asset, and belongs to Skia, not to us.
config.resolver.assetExts.push('wasm')
const skia = realpathSync(dirname(require.resolve('@shopify/react-native-skia/package.json')))
config.resolver.extraNodeModules = {
  ...config.resolver.extraNodeModules,
  'canvaskit-wasm': join(skia, '../../canvaskit-wasm'),
}

module.exports = config
