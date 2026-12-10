import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim() || '';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() || '';

export const AUTHORIZED_STAFF_EMAIL = (
  import.meta.env.VITE_AUTHORIZED_STAFF_EMAIL?.trim() || 'dashboardlogin@gmail.com'
).toLowerCase();

export const WHATSAPP_TEMPLATE_NAME =
  import.meta.env.VITE_WHATSAPP_TEMPLATE_NAME?.trim() || 'creatif_brochure_delivery';

export const WHATSAPP_PROXY_URL =
  import.meta.env.VITE_WHATSAPP_PROXY_URL?.trim() || '/api/send-brochure';

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;
