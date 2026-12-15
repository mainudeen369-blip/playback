import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'com.playback.app',
  appName: 'Playback',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
}

export default config
