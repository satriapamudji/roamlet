import {
  DEMO_PERSONAS,
  TELEGRAM_THEMES,
  type EmulatorToMiniAppMessage,
  type HostMode,
  type MainButtonState,
  type MiniAppToEmulatorMessage,
  type TelegramThemeParams,
  type TelegramUser,
} from '@roamlet/core';

export interface HostState {
  mode: HostMode;
  initData: string | null;
  user: TelegramUser;
  startParam?: string;
  theme: 'dark' | 'light';
  themeParams: TelegramThemeParams;
  viewportStableHeight: number;
  airplaneMode: boolean;
}

interface NativeTelegramWebApp {
  initData: string;
  initDataUnsafe?: { user?: TelegramUser; start_param?: string };
  colorScheme?: 'dark' | 'light';
  themeParams?: Partial<TelegramThemeParams>;
  viewportStableHeight?: number;
  expand?: () => void;
  disableVerticalSwipes?: () => void;
  ready?: () => void;
  BackButton?: {
    show: () => void;
    hide: () => void;
    onClick: (cb: () => void) => void;
    offClick: (cb: () => void) => void;
  };
  MainButton?: {
    setText: (text: string) => void;
    show: () => void;
    hide: () => void;
    onClick: (cb: () => void) => void;
    offClick: (cb: () => void) => void;
  };
  HapticFeedback?: {
    impactOccurred: (style: 'light' | 'medium') => void;
    notificationOccurred: (type: 'success' | 'warning') => void;
  };
  requestWriteAccess?: (cb: (granted: boolean) => void) => void;
}

declare global {
  interface Window {
    Telegram?: { WebApp?: NativeTelegramWebApp };
  }
}

export function applyThemeCssVars(themeParams: TelegramThemeParams, viewportStableHeight?: number) {
  const root = document.documentElement;
  root.style.setProperty('--tg-bg-color', themeParams.bg_color);
  root.style.setProperty('--tg-secondary-bg-color', themeParams.secondary_bg_color);
  root.style.setProperty('--tg-text-color', themeParams.text_color);
  root.style.setProperty('--tg-hint-color', themeParams.hint_color);
  root.style.setProperty('--tg-link-color', themeParams.link_color);
  root.style.setProperty('--tg-button-color', themeParams.button_color);
  root.style.setProperty('--tg-button-text-color', themeParams.button_text_color);
  root.style.setProperty('--tg-header-bg-color', themeParams.header_bg_color);
  if (viewportStableHeight && viewportStableHeight > 200) {
    root.style.setProperty('--tg-viewport-stable-height', `${viewportStableHeight}px`);
  }
}

export function detectInitialHostState(): HostState {
  const params = new URLSearchParams(window.location.search);
  const isEmulator = params.get('emulator') === '1' && window.parent !== window;

  if (isEmulator) {
    return {
      mode: 'emulator',
      initData: null,
      user: DEMO_PERSONAS[0],
      startParam: params.get('startapp') ?? undefined,
      theme: 'dark',
      themeParams: TELEGRAM_THEMES.dark,
      viewportStableHeight: window.innerHeight,
      airplaneMode: false,
    };
  }

  const tg = window.Telegram?.WebApp;
  if (tg && tg.initData) {
    tg.ready?.();
    tg.expand?.();
    tg.disableVerticalSwipes?.();
    const scheme = tg.colorScheme === 'light' ? 'light' : 'dark';
    const mergedTheme: TelegramThemeParams = {
      ...TELEGRAM_THEMES[scheme],
      ...(tg.themeParams ?? {}),
    };
    return {
      mode: 'telegram',
      initData: tg.initData,
      user: tg.initDataUnsafe?.user ?? DEMO_PERSONAS[0],
      startParam: tg.initDataUnsafe?.start_param,
      theme: scheme,
      themeParams: mergedTheme,
      viewportStableHeight: tg.viewportStableHeight ?? window.innerHeight,
      airplaneMode: !navigator.onLine,
    };
  }

  return {
    mode: 'standalone',
    initData: null,
    user: DEMO_PERSONAS[0],
    startParam: params.get('startapp') ?? undefined,
    theme: 'dark',
    themeParams: TELEGRAM_THEMES.dark,
    viewportStableHeight: window.innerHeight,
    airplaneMode: !navigator.onLine,
  };
}

export function postToEmulator(msg: MiniAppToEmulatorMessage) {
  if (window.parent !== window) {
    window.parent.postMessage(msg, '*');
  }
}

export function setHostBackButton(mode: HostMode, visible: boolean) {
  if (mode === 'emulator') {
    postToEmulator({ type: 'ROAMLET_APP_BACK_BUTTON', visible });
  } else if (mode === 'telegram') {
    if (visible) window.Telegram?.WebApp?.BackButton?.show();
    else window.Telegram?.WebApp?.BackButton?.hide();
  }
}

export function setHostMainButton(mode: HostMode, state: MainButtonState) {
  if (mode === 'emulator') {
    postToEmulator({ type: 'ROAMLET_APP_MAIN_BUTTON', state });
  } else if (mode === 'telegram') {
    const mb = window.Telegram?.WebApp?.MainButton;
    if (!mb) return;
    mb.setText(state.text);
    if (state.visible) mb.show();
    else mb.hide();
  }
}

export function triggerHostHaptic(
  mode: HostMode,
  style: 'light' | 'medium' | 'success' | 'warning'
) {
  if (mode === 'emulator') {
    postToEmulator({ type: 'ROAMLET_APP_HAPTIC', style });
  } else if (mode === 'telegram') {
    const hf = window.Telegram?.WebApp?.HapticFeedback;
    if (style === 'light' || style === 'medium') hf?.impactOccurred(style);
    else hf?.notificationOccurred(style);
  }
}

export function parseUserFromInitData(initData: string): TelegramUser | null {
  try {
    const params = new URLSearchParams(initData);
    const raw = params.get('user');
    return raw ? (JSON.parse(raw) as TelegramUser) : null;
  } catch {
    return null;
  }
}

export type HostMessageHandler = (msg: EmulatorToMiniAppMessage) => void;
