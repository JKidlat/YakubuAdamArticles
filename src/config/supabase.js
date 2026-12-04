/**
 * Supabase Client Factory & Environment Configuration Validator
 * -------------------------------------------------------------
 * Only uses the public project URL and anon/publishable key.
 * All privileged mutations are enforced server-side via PostgreSQL RLS
 * and the manage-admins Edge Function.
 */
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = (import.meta.env?.VITE_SUPABASE_URL || '').trim();
const supabaseAnonKey = (import.meta.env?.VITE_SUPABASE_ANON_KEY || '').trim();

const PLACEHOLDER_URL_PATTERNS = ['your-project-id', 'example.supabase.co'];
const PLACEHOLDER_KEY_PATTERNS = ['your-supabase-anon', 'your-anon-key'];

function isPlaceholder(value, patterns) {
  const lower = value.toLowerCase();
  return patterns.some((pattern) => lower.includes(pattern));
}

/**
 * Inspect whether VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are populated
 * with non-placeholder values so the app can show an actionable setup screen.
 */
export function getSupabaseConfigStatus() {
  const missing = [];
  if (!supabaseUrl || isPlaceholder(supabaseUrl, PLACEHOLDER_URL_PATTERNS)) {
    missing.push('VITE_SUPABASE_URL');
  }
  if (!supabaseAnonKey || isPlaceholder(supabaseAnonKey, PLACEHOLDER_KEY_PATTERNS)) {
    missing.push('VITE_SUPABASE_ANON_KEY');
  }

  let invalidUrl = false;
  if (supabaseUrl && !isPlaceholder(supabaseUrl, PLACEHOLDER_URL_PATTERNS)) {
    try {
      const parsed = new URL(supabaseUrl);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        invalidUrl = true;
      }
    } catch {
      invalidUrl = true;
    }
  }

  return {
    configured: missing.length === 0 && !invalidUrl,
    missing,
    invalidUrl,
    supabaseUrl,
  };
}

let clientInstance = null;

export function getSupabaseClient() {
  const status = getSupabaseConfigStatus();
  if (!status.configured) {
    return null;
  }

  if (!clientInstance) {
    clientInstance = createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storageKey: 'ya-publications-auth',
      },
    });
  }

  return clientInstance;
}

export function getSupabaseFunctionsUrl() {
  if (!supabaseUrl) return '';
  return `${supabaseUrl.replace(/\/$/, '')}/functions/v1`;
}
