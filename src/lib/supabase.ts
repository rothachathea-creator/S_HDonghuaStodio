import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export const SUPABASE_URL = 'https://hvhjgseehxdmbmkmwuvu.supabase.co';
const RAW_ANON_KEY = 'sb_publishable_4SgZ6inGG1kGTQlnynRuhw_7N231Q-0';

const PLACEHOLDER_KEYS = new Set([
  'Paste_Anon_Key_here',
  'Paste_Anon_Key_របស់អ្នកនៅទីនេះ',
]);

function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function resolveSupabaseSetup(): {
  client: SupabaseClient | null;
  error: string | null;
} {
  const missing: string[] = [];
  if (!SUPABASE_URL) {
    missing.push('VITE_SUPABASE_URL');
  }
  if (!RAW_ANON_KEY || PLACEHOLDER_KEYS.has(RAW_ANON_KEY)) {
    missing.push('VITE_SUPABASE_ANON_KEY');
  }

  if (missing.length > 0) {
    return {
      client: null,
      error: `ខ្វះការកំណត់ Supabase៖ ${missing.join(', ')}។ សូមកំណត់តម្លៃទាំងនេះនៅក្នុង Secrets panel រួចផ្ទុកទំព័រឡើងវិញ។`,
    };
  }

  if (!isValidHttpUrl(SUPABASE_URL)) {
    if (SUPABASE_URL.startsWith('sb_publishable_') || SUPABASE_URL.startsWith('sb_secret_')) {
      return {
        client: null,
        error:
          'តម្លៃនៅក្នុង VITE_SUPABASE_URL គឺជា API key (sb_...) មិនមែន URL ទេ។ សូមដាក់ URL គម្រោងដូចជា https://your-project.supabase.co។',
      };
    }
    return {
      client: null,
      error: `VITE_SUPABASE_URL មិនត្រឹមត្រូវ៖ "${SUPABASE_URL}" (ត្រូវចាប់ផ្តើមដោយ https:// ឬ http://)។`,
    };
  }

  try {
    return {
      client: createClient(SUPABASE_URL, RAW_ANON_KEY),
      error: null,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return {
      client: null,
      error: `មិនអាចបង្កើត Supabase client បានទេ៖ ${message}`,
    };
  }
}

const setup = resolveSupabaseSetup();

export const supabaseClient: SupabaseClient | null = setup.client;
export const supabaseConfigError: string | null = setup.error;
