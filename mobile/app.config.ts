import type { ConfigContext, ExpoConfig } from 'expo/config';

export default ({ config }: ConfigContext): ExpoConfig => {
  const apiBaseUrl =
    process.env.EXPO_PUBLIC_API_URL?.trim() ||
    (config.extra?.apiBaseUrl as string | undefined) ||
    'http://192.168.1.159:8000';

  const isProductionProfile = process.env.EAS_BUILD_PROFILE === 'production';
  const usesCleartextTraffic = !isProductionProfile && apiBaseUrl.startsWith('http://');

  return {
    ...config,
    name: config.name ?? 'GymFlow',
    owner: config.owner ?? 'certicodes-team',
    slug: config.slug ?? 'certicode-gymflow',
    android: {
      ...config.android,
      usesCleartextTraffic,
    } as ExpoConfig['android'],
    extra: {
      ...config.extra,
      apiBaseUrl,
      googleWebClientId:
        process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID?.trim() ||
        (config.extra?.googleWebClientId as string | undefined) ||
        '',
      googleAndroidClientId:
        process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID?.trim() ||
        (config.extra?.googleAndroidClientId as string | undefined) ||
        '',
      googleIosClientId:
        process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID?.trim() ||
        (config.extra?.googleIosClientId as string | undefined) ||
        '',
    },
  };
};
