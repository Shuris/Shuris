/**
 * O Aura é sempre escuro. O tema noturno precisa valer antes da primeira tela:
 * com o aparelho em tema claro, a barra de navegação ficaria branca.
 */
const { withMainApplication, withAndroidStyles, AndroidConfig } = require('expo/config-plugins');

const NIGHT = 'androidx.appcompat.app.AppCompatDelegate.setDefaultNightMode(androidx.appcompat.app.AppCompatDelegate.MODE_NIGHT_YES)';

module.exports = (config) => {
  config = withMainApplication(config, (c) => {
    if (!c.modResults.contents.includes(NIGHT)) {
      const next = c.modResults.contents.replace(/super\.onCreate\(\)\n/, `super.onCreate()\n    ${NIGHT}\n`);
      if (next === c.modResults.contents) throw new Error('plugins/dark: não encontrei onCreate em MainApplication');
      c.modResults.contents = next;
    }
    return c;
  });
  return withAndroidStyles(config, (c) => {
    c.modResults = AndroidConfig.Styles.assignStylesValue(c.modResults, {
      add: true, parent: AndroidConfig.Styles.getAppThemeGroup(), name: 'android:enforceNavigationBarContrast', value: 'false', targetApi: '29',
    });
    return c;
  });
};
