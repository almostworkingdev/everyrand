import type { ConfigContext, ExpoConfig } from 'expo/config';

// CI sets BUILD_NUMBER (the GitHub Actions run number) so every release has a higher versionCode,
// which Android needs to install an update over the old version.
export default ({ config }: ConfigContext): ExpoConfig => {
  const build = Number(process.env.BUILD_NUMBER) || undefined;
  return {
    ...(config as ExpoConfig),
    version: build ? `1.0.${build}` : config.version,
    android: {
      ...config.android,
      versionCode: build ?? config.android?.versionCode,
    },
  };
};
