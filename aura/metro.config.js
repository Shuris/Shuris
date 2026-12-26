const { getDefaultConfig } = require('expo/metro-config');
const config = getDefaultConfig(__dirname);
// Só para a prévia no navegador: o SQLite web usa WebAssembly e SharedArrayBuffer.
config.resolver.assetExts.push('wasm');
config.server.enhanceMiddleware = (middleware) => (req, res, next) => {
  res.setHeader('Cross-Origin-Embedder-Policy', 'credentialless');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  return middleware(req, res, next);
};
module.exports = config;
