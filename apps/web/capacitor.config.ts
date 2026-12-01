import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'id.sch.mandualotim.app',
  appName: 'MANDALOTIM App',
  webDir: 'dist',
  appendUserAgent: 'MANDALOTIM_APP_NATIVE',
  server: {
    // Load from production app server — makes API calls same-origin (no CORS issues)
    url: 'https://app.mandualotim.sch.id',
    androidScheme: 'https',
    cleartext: false,
    errorPath: 'offline.html',
    allowNavigation: ['mandualotim.sch.id', '*.mandualotim.sch.id', 'app.mandualotim.sch.id'],
  },
  android: {
    buildOptions: {
      keystorePath: undefined,
      keystoreAlias: undefined,
    },
    // Allow mixed content for development
    allowMixedContent: false,
    // Splash screen background color
    backgroundColor: '#0a241d',
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 2000,
      launchAutoHide: true,
      backgroundColor: '#0a241d',
      androidSplashResourceName: 'splash',
      androidScaleType: 'CENTER_CROP',
      showSpinner: false,
    },
  },
};

export default config;
