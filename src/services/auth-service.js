/**
 * Authentication Service
 * ----------------------
 * Handles administrator sign-in, session verification against Supabase Auth + profiles.role,
 * password updates, password reset emails, and auth state subscriptions.
 */
import { getSupabaseClient } from '../config/supabase.js';

function requireClient() {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error('Supabase is not configured. Check your environment variables.');
  }
  return client;
}

export async function signInAdmin(email, password) {
  const supabase = requireClient();
  const normalizedEmail = String(email || '').trim().toLowerCase();

  const { data, error } = await supabase.auth.signInWithPassword({
    email: normalizedEmail,
    password,
  });

  if (error) {
    throw new Error(error.message || 'Invalid email or password.');
  }

  if (!data.user || !data.session) {
    throw new Error('Authentication did not return an active session.');
  }

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('id, email, full_name, role, is_primary')
    .eq('id', data.user.id)
    .maybeSingle();

  if (profileError || !profile || profile.role !== 'admin') {
    await supabase.auth.signOut();
    throw new Error('Access denied: this account does not have administrator privileges.');
  }

  return {
    user: data.user,
    session: data.session,
    profile,
  };
}

export async function signOutAdmin() {
  const client = getSupabaseClient();
  if (!client) return;
  const { error } = await client.auth.signOut();
  if (error) {
    throw new Error(error.message || 'Failed to sign out cleanly.');
  }
}

export async function getActiveAdminSession() {
  const client = getSupabaseClient();
  if (!client) return { authenticated: false, reason: 'unconfigured' };

  const {
    data: { session },
    error: sessionErr,
  } = await client.auth.getSession();

  if (sessionErr || !session) {
    return { authenticated: false, reason: 'no_session' };
  }

  // Verify token validity against Supabase Auth server (never trust cached localStorage blindly)
  const {
    data: { user },
    error: userErr,
  } = await client.auth.getUser();

  if (userErr || !user) {
    await client.auth.signOut();
    return { authenticated: false, reason: 'expired' };
  }

  const { data: profile, error: profileErr } = await client
    .from('profiles')
    .select('id, email, full_name, role, is_primary, created_at, updated_at')
    .eq('id', user.id)
    .maybeSingle();

  if (profileErr || !profile || profile.role !== 'admin') {
    await client.auth.signOut();
    return { authenticated: false, reason: 'not_admin' };
  }

  return {
    authenticated: true,
    user,
    session,
    profile,
  };
}

export async function updateOwnPassword(newPassword) {
  const supabase = requireClient();
  const { error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) {
    throw new Error(error.message || 'Unable to update password.');
  }
}

export async function updateOwnProfile({ fullName }) {
  const supabase = requireClient();
  const {
    data: { user },
    error: userErr,
  } = await supabase.auth.getUser();

  if (userErr || !user) {
    throw new Error('Your session has expired. Please sign in again.');
  }

  const { data, error } = await supabase
    .from('profiles')
    .update({ full_name: String(fullName || '').trim() })
    .eq('id', user.id)
    .select('id, email, full_name, role, is_primary')
    .single();

  if (error) {
    throw new Error(error.message || 'Unable to update profile details.');
  }

  return data;
}

export async function requestPasswordReset(email) {
  const supabase = requireClient();
  const redirectTo = `${window.location.origin}/admin/profile`;
  const { error } = await supabase.auth.resetPasswordForEmail(
    String(email || '').trim().toLowerCase(),
    { redirectTo }
  );
  if (error) {
    throw new Error(error.message || 'Could not send password reset email.');
  }
}

export function subscribeToAuthChanges(callback) {
  const client = getSupabaseClient();
  if (!client) return () => {};
  const {
    data: { subscription },
  } = client.auth.onAuthStateChange((event, session) => {
    callback(event, session);
  });
  return () => subscription.unsubscribe();
}
