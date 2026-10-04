import * as React from 'react';

export function useDeviceType() {
  const [device, setDevice] = React.useState(() => detectDevice());

  React.useEffect(() => {
    const onResize = () => setDevice(detectDevice());
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, []);

  return device;
}

function detectDevice() {
  if (typeof window === 'undefined') {
    return { isMobile: false, isTablet: false, isDesktop: true, isApp: false, platform: 'web' };
  }
  const ua = navigator.userAgent || '';
  const width = window.innerWidth;

  const isAndroidApp = /Android/i.test(ua) && /wv|WebView/i.test(ua);
  const isIOSApp = /iPhone|iPad|iPod/i.test(ua) && !/Safari/i.test(ua);
  const isApp = isAndroidApp || isIOSApp;

  let platform = 'web';
  if (isAndroidApp) platform = 'android-app';
  else if (isIOSApp) platform = 'ios-app';
  else if (/Android/i.test(ua)) platform = 'android-web';
  else if (/iPhone|iPad|iPod/i.test(ua)) platform = 'ios-web';

  const isMobile = width < 768;
  const isTablet = width >= 768 && width < 1024;
  const isDesktop = width >= 1024;

  return { isMobile, isTablet, isDesktop, isApp, platform };
}