/**
 * Administrator Team Management Service
 * -------------------------------------
 * Communicates with the `manage-admins` Supabase Edge Function using the logged-in
 * administrator's JWT so service-role operations stay strictly server-side.
 */
import { getSupabaseClient, getSupabaseFunctionsUrl } from '../config/supabase.js';

async function callManageAdminsFunction(body) {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error('Supabase is not configured.');
  }

  const {
    data: { session },
  } = await client.auth.getSession();

  if (!session?.access_token) {
    throw new Error('Your administrator session has expired. Please sign in again.');
  }

  const anonKey = (import.meta.env?.VITE_SUPABASE_ANON_KEY || '').trim();
  const endpoint = `${getSupabaseFunctionsUrl()}/manage-admins`;

  let response;
  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.access_token}`,
        apikey: anonKey,
      },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error(
      'Could not reach the manage-admins Edge Function. Ensure it is deployed to your Supabase project.'
    );
  }

  let data = {};
  try {
    data = await response.json();
  } catch {
    data = {};
  }

  if (!response.ok) {
    throw new Error(data.error || `Administrator request failed (${response.status}).`);
  }

  return data;
}

export async function listAdmins() {
  try {
    return await callManageAdminsFunction({ action: 'list' });
  } catch (err) {
    // Graceful fallback: read directly from profiles via RLS so admin list still displays
    const client = getSupabaseClient();
    if (!client) throw err;

    const {
      data: { user },
    } = await client.auth.getUser();

    const { data, error } = await client
      .from('profiles')
      .select('id, email, full_name, role, is_primary, created_at, updated_at')
      .eq('role', 'admin')
      .order('is_primary', { ascending: false })
      .order('created_at', { ascending: true });

    if (error) throw err;

    const callerProfile = (data || []).find((p) => p.id === user?.id);
    return {
      admins: data || [],
      canManageTeam: Boolean(callerProfile?.is_primary),
      callerId: user?.id || null,
      edgeFunctionOffline: true,
    };
  }
}

export async function createAdminAccount({ email, fullName }) {
  return callManageAdminsFunction({
    action: 'create',
    email,
    fullName,
  });
}

export async function resetAdminPassword(userId) {
  return callManageAdminsFunction({
    action: 'reset_password',
    userId,
  });
}

export async function removeAdminAccount(userId) {
  return callManageAdminsFunction({
    action: 'remove',
    userId,
  });
}
