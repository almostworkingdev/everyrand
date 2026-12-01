// Signs release builds with <repo>/credentials/keystore.properties when it exists
// (falls back to the debug key otherwise, so fresh clones still build). Adapted from gym-buddy.
const { withAppBuildGradle } = require('expo/config-plugins');

const MARKER = '// everyrand: release signing';
const PROPS = `${MARKER}
def erKeystoreProps = new Properties()
def erKeystoreFile = rootProject.file('../../credentials/keystore.properties')
if (erKeystoreFile.exists()) { erKeystoreFile.withInputStream { erKeystoreProps.load(it) } }
`;

module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (cfg) => {
    let src = cfg.modResults.contents;
    if (src.includes(MARKER)) return cfg;
    src = src.replace(/^android \{/m, `${PROPS}\nandroid {`);
    src = src.replace(
      /signingConfigs \{\n/,
      `signingConfigs {
        release {
            if (erKeystoreFile.exists()) {
                storeFile new File(erKeystoreFile.parentFile, erKeystoreProps['storeFile'])
                storePassword erKeystoreProps['storePassword']
                keyAlias erKeystoreProps['keyAlias']
                keyPassword erKeystoreProps['keyPassword']
            }
        }
`,
    );
    src = src.replace(
      /(release \{\n\s*\/\/ Caution![^\n]*\n[^\n]*\n\s*)signingConfig signingConfigs\.debug/,
      '$1signingConfig erKeystoreFile.exists() ? signingConfigs.release : signingConfigs.debug',
    );
    cfg.modResults.contents = src;
    return cfg;
  });
};
