import { supabaseClient } from '../lib/supabase';
import type { TelegramUser } from '../types/telegram';

const STORAGE_KEY_FALLBACK_USER_ID = 'khmer_movie_user_id';
const STORAGE_KEY_DISPLAY_NAME = 'khmer_movie_user_custom_name';
const STORAGE_KEY_PHONE = 'khmer_movie_user_phone';
const STORAGE_KEY_EMAIL = 'khmer_movie_user_email';

export interface UserRegistrationData {
  userId: string;
  displayName: string;
  phoneNumber: string;
  email: string;
}

/**
 * Resolves a persistent user ID:
 * 1. Telegram user ID if running inside Telegram
 * 2. Persistent fallback ID in localStorage if outside Telegram
 */
export function getPersistentUserId(tgUser?: TelegramUser | null): string {
  const windowTgId = window.Telegram?.WebApp?.initDataUnsafe?.user?.id;
  const directTgId = tgUser?.id;
  const tgId = windowTgId || directTgId;

  if (tgId) {
    return String(tgId);
  }

  try {
    let fallback = localStorage.getItem(STORAGE_KEY_FALLBACK_USER_ID);
    if (!fallback) {
      fallback = `usr_${Math.random().toString(36).substring(2, 9)}_${Date.now().toString(36)}`;
      localStorage.setItem(STORAGE_KEY_FALLBACK_USER_ID, fallback);
    }
    return fallback;
  } catch {
    return 'usr_guest_local';
  }
}

/**
 * Loads the current saved registration data from localStorage / Telegram defaults
 */
export function getSavedUserRegistration(tgUser?: TelegramUser | null): UserRegistrationData {
  const webAppUser = window.Telegram?.WebApp?.initDataUnsafe?.user ?? tgUser;
  const userId = getPersistentUserId(tgUser);

  const defaultName = webAppUser
    ? `${webAppUser.first_name || ''} ${webAppUser.last_name || ''}`.trim() ||
      webAppUser.username ||
      'អ្នកប្រើប្រាស់'
    : 'អ្នកប្រើប្រាស់';

  let displayName = defaultName;
  let phoneNumber = '';
  let email = '';

  try {
    displayName = localStorage.getItem(STORAGE_KEY_DISPLAY_NAME) || defaultName;
    phoneNumber = localStorage.getItem(STORAGE_KEY_PHONE) || '';
    email = localStorage.getItem(STORAGE_KEY_EMAIL) || '';
  } catch {
    // Ignore storage errors
  }

  return {
    userId,
    displayName,
    phoneNumber,
    email,
  };
}

/**
 * Saves user registration (Display Name, Phone, Email) to localStorage and Supabase users table
 */
export async function saveUserRegistration({
  displayName,
  phoneNumber,
  email,
  tgUser,
}: {
  displayName?: string | null;
  phoneNumber?: string | null;
  email?: string | null;
  tgUser?: TelegramUser | null;
}): Promise<UserRegistrationData> {
  const webAppUser = window.Telegram?.WebApp?.initDataUnsafe?.user ?? tgUser;
  const userId = getPersistentUserId(tgUser);

  const cleanedName = displayName?.trim();
  const cleanedPhone = phoneNumber?.trim();
  const cleanedEmail = email?.trim();

  try {
    if (cleanedName) {
      localStorage.setItem(STORAGE_KEY_DISPLAY_NAME, cleanedName);
    }
    if (cleanedPhone !== undefined && cleanedPhone !== null) {
      localStorage.setItem(STORAGE_KEY_PHONE, cleanedPhone);
    }
    if (cleanedEmail !== undefined && cleanedEmail !== null) {
      localStorage.setItem(STORAGE_KEY_EMAIL, cleanedEmail);
    }
  } catch {
    // Ignore localStorage quota errors
  }

  // Upsert to Supabase users table
  if (supabaseClient) {
    const nowIso = new Date().toISOString();
    const basePayload = {
      telegram_id: userId,
      phone_number: cleanedPhone || null,
      email: cleanedEmail || null,
      username: webAppUser?.username || null,
      first_name: webAppUser?.first_name || null,
      last_name: webAppUser?.last_name || null,
      updated_at: nowIso,
    };

    try {
      const { error } = await supabaseClient.from('users').upsert(basePayload);
      if (error && (error.code === 'PGRST204' || /column.*does not exist/i.test(error.message))) {
        // If email column does not exist in schema, retry without email
        const { email: _omit, ...withoutEmail } = basePayload;
        await supabaseClient.from('users').upsert(withoutEmail);
      }
    } catch (err) {
      console.warn('Supabase users table save error caught safely:', err);
    }
  }

  // Dispatch events to notify all listening components
  window.dispatchEvent(new Event('user_profile_updated'));

  return getSavedUserRegistration(tgUser);
}
