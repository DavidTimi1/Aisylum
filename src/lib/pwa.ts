interface ExtendedNavigator extends Navigator {
  standalone?: boolean;
  getInstalledRelatedApps?: () => Promise<unknown[]>;
}

export function getPWADisplayMode() {
  const isIOS = /iphone|ipad|ipod/i.test(window.navigator.userAgent);
  const nav = window.navigator as ExtendedNavigator;

  // iOS-specific check
  if (isIOS && nav.standalone) {
    return 'standalone'; // iOS Safari in standalone mode
  }

  // Android TWA
  if (document.referrer.startsWith('android-app://')) {
    return 'twa';
  }

  // Standard display-mode detection
  const modes = [
    'fullscreen', 'standalone', 'minimal-ui', 'browser', 'window-controls-overlay'
  ];

  for (const mode of modes) {
    if (window.matchMedia(`(display-mode: ${mode})`).matches) {
      return mode;
    }
  }

  return 'unknown';
}


export interface InstallEvent extends Event {
  prompt: () => void;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export const installPWA = (e: InstallEvent) => {
  if (!e)
    return
  // Show the install prompt
  e.prompt();
}

window.addEventListener('DOMContentLoaded', () => {
  // Log launch display mode to analytics
  console.log('DISPLAY_MODE_LAUNCH:', getPWADisplayMode());
});

const extNavigator = navigator as ExtendedNavigator;
if (extNavigator.getInstalledRelatedApps) {
  extNavigator.getInstalledRelatedApps()
    .then(console.log)
    .catch((error: Error) => {
      console.error('Error fetching related apps:', error);
    });
} else {
  console.warn('getInstalledRelatedApps is not supported on this browser.');
}
