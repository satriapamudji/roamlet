export interface TelegramUser {
  id: number;
  first_name: string;
  last_name?: string;
  username?: string;
  language_code?: string;
}

export interface TelegramThemeParams {
  bg_color: string;
  secondary_bg_color: string;
  text_color: string;
  hint_color: string;
  link_color: string;
  button_color: string;
  button_text_color: string;
  header_bg_color: string;
}

export interface ParsedInitData {
  user: TelegramUser;
  authDate: number;
  startParam?: string;
  chatInstance?: string;
  chatType?: string;
  hash: string;
}

export type HostMode = 'telegram' | 'emulator' | 'standalone';

export interface MainButtonState {
  text: string;
  visible: boolean;
  disabled?: boolean;
}

/** Messages sent from apps/tg-emulator -> apps/miniapp iframe */
export type EmulatorToMiniAppMessage =
  | {
      type: 'ROAMLET_HOST_INIT';
      initData: string;
      theme: 'dark' | 'light';
      themeParams: TelegramThemeParams;
      viewportHeight: number;
      viewportStableHeight: number;
      airplaneMode: boolean;
      startParam?: string;
    }
  | { type: 'ROAMLET_HOST_BACK_CLICKED' }
  | { type: 'ROAMLET_HOST_MAIN_BUTTON_CLICKED' }
  | { type: 'ROAMLET_HOST_WRITE_ACCESS_RESULT'; granted: boolean };

/** Messages sent from apps/miniapp iframe -> apps/tg-emulator */
export type MiniAppToEmulatorMessage =
  | { type: 'ROAMLET_APP_READY' }
  | { type: 'ROAMLET_APP_BACK_BUTTON'; visible: boolean }
  | { type: 'ROAMLET_APP_MAIN_BUTTON'; state: MainButtonState }
  | { type: 'ROAMLET_APP_HAPTIC'; style: 'light' | 'medium' | 'success' | 'warning' }
  | { type: 'ROAMLET_APP_REQUEST_WRITE_ACCESS' }
  | { type: 'ROAMLET_APP_CLOSE' };

export const TELEGRAM_THEMES: Record<'dark' | 'light', TelegramThemeParams> = {
  dark: {
    bg_color: '#17212b',
    secondary_bg_color: '#0e1621',
    text_color: '#f5f5f5',
    hint_color: '#7f91a4',
    link_color: '#6ab3f3',
    button_color: '#5288c1',
    button_text_color: '#ffffff',
    header_bg_color: '#17212b',
  },
  light: {
    bg_color: '#ffffff',
    secondary_bg_color: '#f1f5f9',
    text_color: '#0f172a',
    hint_color: '#64748b',
    link_color: '#2481cc',
    button_color: '#2481cc',
    button_text_color: '#ffffff',
    header_bg_color: '#f8fafc',
  },
};

export const DEV_BOT_TOKEN = '1234567890:ROAMLET_LOCAL_OFFLINE_DEV_BOT_TOKEN';

export const DEMO_PERSONAS: TelegramUser[] = [
  { id: 1001, first_name: 'Alice', last_name: 'Chen', username: 'alice_c', language_code: 'en' },
  { id: 1002, first_name: 'Bob', last_name: 'Patel', username: 'bob_p', language_code: 'en' },
  { id: 1003, first_name: 'Charlie', last_name: 'Kim', username: 'charlie_k', language_code: 'en' },
  { id: 1004, first_name: 'Dana', last_name: 'Morales', username: 'dana_m', language_code: 'en' },
];
