export interface TelegramUser {
  id: number;
  first_name: string;
  last_name?: string;
  username?: string;
  language_code?: string;
  photo_url?: string;
}

export interface TelegramWebApp {
  initData: string;
  initDataUnsafe: {
    user?: TelegramUser;
    query_id?: string;
    auth_date?: string;
  };
  platform?: string;
  colorScheme?: 'light' | 'dark';
  ready: () => void;
  expand: () => void;
  close?: () => void;
  showAlert: (message: string, callback?: () => void) => void;
  setHeaderColor?: (color: string) => void;
  setBackgroundColor?: (color: string) => void;
  HapticFeedback?: {
    impactOccurred: (style: 'light' | 'medium' | 'heavy') => void;
    selectionChanged: () => void;
  };
}

declare global {
  interface Window {
    Telegram?: {
      WebApp?: TelegramWebApp;
    };
  }
}

export function getTelegramWebApp(): TelegramWebApp | null {
  if (typeof window === 'undefined') {
    return null;
  }
  return window.Telegram?.WebApp ?? null;
}

export function isInsideTelegram(): boolean {
  const tg = getTelegramWebApp();
  return Boolean(tg && (tg.initData || tg.initDataUnsafe?.user));
}

export function initTelegramApp(): TelegramUser | null {
  const tg = getTelegramWebApp();
  if (!tg) {
    return null;
  }
  try {
    tg.ready();
    tg.expand();
    tg.setHeaderColor?.('#121212');
    tg.setBackgroundColor?.('#121212');
  } catch {
    // Ignore SDK errors when opened outside Telegram WebView
  }
  return tg.initDataUnsafe?.user ?? null;
}

export function triggerHaptic(style: 'light' | 'medium' | 'heavy' = 'light'): void {
  try {
    getTelegramWebApp()?.HapticFeedback?.impactOccurred(style);
  } catch {
    // No-op outside Telegram
  }
}

export function closeTelegramApp(): void {
  const tg = getTelegramWebApp();
  if (tg && typeof tg.close === 'function') {
    try {
      tg.close();
      return;
    } catch {
      // ignore
    }
  }
  if (typeof window !== 'undefined') {
    try {
      window.close();
    } catch {
      // ignore
    }
  }
}

export function showTelegramAlert(message: string, onFallback?: (msg: string) => void): void {
  const tg = getTelegramWebApp();
  if (tg && isInsideTelegram() && typeof tg.showAlert === 'function') {
    try {
      tg.showAlert(message);
      return;
    } catch {
      // Fall through to in-app notification
    }
  }
  onFallback?.(message);
}
