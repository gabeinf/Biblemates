// Skia in Jest: the package's mock, whose drawing engine (CanvasKit, 7 MB) is loaded only by tests that draw.
const { realpathSync } = require('node:fs')
const { createRequire } = require('node:module')

function skiaStub() {
  const later = new Proxy(
    {},
    {
      get: (_, k) => {
        const v = globalThis.CanvasKit?.[k]
        return typeof v === 'function' && !v.prototype ? v.bind(globalThis.CanvasKit) : v
      },
    },
  )
  const mock = require('@shopify/react-native-skia/lib/commonjs/mock').Mock(later)
  return { ...mock, createPicture: () => null, useTypeface: () => null, loadData: async () => null }
}

/** Call in `beforeAll` of a test that draws. */
async function loadSkia() {
  // the engine belongs to Skia, so it is found from there
  const skia = realpathSync(require.resolve('@shopify/react-native-skia/package.json'))
  globalThis.CanvasKit ??= await createRequire(skia)('canvaskit-wasm/bin/full/canvaskit')({})
}

/** The bytes of the titles' font. */
const titleFont = () =>
  new Uint8Array(
    require('node:fs').readFileSync(
      require.resolve(
        '@expo-google-fonts/rubik/800ExtraBold_Italic/Rubik_800ExtraBold_Italic.ttf',
      ),
    ),
  )

module.exports = { skiaStub, loadSkia, titleFont }
