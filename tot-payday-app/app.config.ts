import type { ExpoConfig, ConfigContext } from 'expo/config';

// Release builds may not use the internet at all: the app works fully offline.
export default ({ config }: ConfigContext): ExpoConfig => ({
  ...(config as ExpoConfig),
  android: {
    ...config.android,
    blockedPermissions: process.env.APP_VARIANT === 'production' ? ['android.permission.INTERNET'] : config.android?.blockedPermissions,
  },
});
