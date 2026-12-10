import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';

export function getServerSupabaseConfig() {
  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
  const anonKey = (process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '').trim();
  const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  const allowedStaffEmail = (
    process.env.ALLOWED_STAFF_EMAIL ||
    process.env.VITE_AUTHORIZED_STAFF_EMAIL ||
    'dashboardlogin@gmail.com'
  )
    .trim()
    .toLowerCase();

  return { url, anonKey, serviceRoleKey, allowedStaffEmail };
}

export function createUserScopedSupabase(accessToken: string): SupabaseClient {
  const { url, anonKey } = getServerSupabaseConfig();
  if (!url || !anonKey) {
    throw new Error('Server Supabase configuration missing (SUPABASE_URL / SUPABASE_ANON_KEY).');
  }
  return createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  });
}

export function createServiceRoleSupabase(): SupabaseClient | null {
  const { url, serviceRoleKey } = getServerSupabaseConfig();
  if (!url || !serviceRoleKey) {
    return null;
  }
  return createClient(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function verifyAuthorizedStaff(
  authHeader: string | undefined,
): Promise<{ user: User; token: string; supabase: SupabaseClient }> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw Object.assign(new Error('Missing or invalid Authorization header.'), { statusCode: 401 });
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    throw Object.assign(new Error('Empty bearer token.'), { statusCode: 401 });
  }

  const { allowedStaffEmail } = getServerSupabaseConfig();
  const supabase = createUserScopedSupabase(token);
  const { data, error } = await supabase.auth.getUser(token);

  if (error || !data?.user) {
    throw Object.assign(new Error('Invalid or expired Supabase session.'), { statusCode: 401 });
  }

  const email = (data.user.email || '').trim().toLowerCase();
  if (email !== allowedStaffEmail) {
    throw Object.assign(
      new Error(`Access denied. Only authorized staff (${allowedStaffEmail}) can send brochures.`),
      { statusCode: 403 },
    );
  }

  return { user: data.user, token, supabase };
}
