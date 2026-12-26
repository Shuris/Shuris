/**
 * O app publicado não tem permissão de internet (ver blockedPermissions em app.json).
 * Só a versão de desenvolvimento a recebe, porque precisa falar com o Metro.
 */
const { withDangerousMod } = require('expo/config-plugins');
const fs = require('fs');
const path = require('path');

module.exports = (config) =>
  withDangerousMod(config, ['android', (c) => {
    const file = path.join(c.modRequest.platformProjectRoot, 'app/src/debug/AndroidManifest.xml');
    const xml = fs.readFileSync(file, 'utf8');
    const line = '<uses-permission android:name="android.permission.INTERNET"/>';
    if (!xml.includes(line)) fs.writeFileSync(file, xml.replace(/(<manifest[^>]*>)/, `$1\n    ${line}`));
    return c;
  }]);
