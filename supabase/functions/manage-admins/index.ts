// Supabase Edge Function: manage-admins
// Allows the primary administrator to list, add (with auto-generated password),
// reset passwords for, and remove secondary administrator accounts securely.
// Runs server-side using SUPABASE_SERVICE_ROLE_KEY (never exposed to browser).

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function jsonResponse(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      'Content-Type': 'application/json',
    },
  });
}

function generateSecurePassword(length = 14): string {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnopqrstuvwxyz';
  const digits = '23456789';
  const symbols = '!@#$%&*_-';
  const all = upper + lower + digits + symbols;

  const pickChar = (charset: string): string => {
    const maxValid = Math.floor(256 / charset.length) * charset.length;
    const buf = new Uint8Array(1);
    while (true) {
      crypto.getRandomValues(buf);
      if (buf[0] < maxValid) {
        return charset[buf[0] % charset.length];
      }
    }
  };

  // Guarantee at least one character from each class
  const chars = [
    pickChar(upper),
    pickChar(lower),
    pickChar(digits),
    pickChar(symbols),
  ];

  for (let i = chars.length; i < length; i++) {
    chars.push(pickChar(all));
  }

  // Fisher-Yates shuffle with CSPRNG
  for (let i = chars.length - 1; i > 0; i--) {
    const buf = new Uint8Array(1);
    const maxValid = Math.floor(256 / (i + 1)) * (i + 1);
    let j = 0;
    while (true) {
      crypto.getRandomValues(buf);
      if (buf[0] < maxValid) {
        j = buf[0] % (i + 1);
        break;
      }
    }
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }

  return chars.join('');
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed.' }, 405);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

  if (!supabaseUrl || !supabaseAnonKey || !serviceRoleKey) {
    return jsonResponse({ error: 'Server configuration error.' }, 500);
  }

  const authHeader = req.headers.get('Authorization') ?? '';
  if (!authHeader.startsWith('Bearer ')) {
    return jsonResponse({ error: 'Missing or invalid authorization token.' }, 401);
  }

  const userClient = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const {
    data: { user: caller },
    error: userError,
  } = await userClient.auth.getUser();

  if (userError || !caller) {
    return jsonResponse({ error: 'Invalid or expired session.' }, 401);
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // Verify caller is an active admin in public.profiles
  const { data: callerProfile, error: profileError } = await adminClient
    .from('profiles')
    .select('id, email, full_name, role, is_primary')
    .eq('id', caller.id)
    .single();

  if (profileError || !callerProfile || callerProfile.role !== 'admin') {
    return jsonResponse({ error: 'Forbidden: administrator privileges required.' }, 403);
  }

  let payload: Record<string, unknown>;
  try {
    payload = await req.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body.' }, 400);
  }

  const action = String(payload.action || '');

  // Check if a primary admin exists in the system
  const { data: primaryAdmins } = await adminClient
    .from('profiles')
    .select('id')
    .eq('role', 'admin')
    .eq('is_primary', true);

  const hasPrimaryAdmin = Array.isArray(primaryAdmins) && primaryAdmins.length > 0;
  const canManageTeam = hasPrimaryAdmin ? Boolean(callerProfile.is_primary) : true;

  if (action === 'list') {
    const { data: admins, error } = await adminClient
      .from('profiles')
      .select('id, email, full_name, role, is_primary, created_at, updated_at')
      .eq('role', 'admin')
      .order('is_primary', { ascending: false })
      .order('created_at', { ascending: true });

    if (error) {
      return jsonResponse({ error: 'Failed to load administrator accounts.' }, 500);
    }

    return jsonResponse({
      admins: admins || [],
      canManageTeam,
      callerId: caller.id,
    });
  }

  if (!canManageTeam) {
    return jsonResponse(
      { error: 'Only the primary administrator can add or remove administrator accounts.' },
      403
    );
  }

  if (action === 'create') {
    const email = String(payload.email || '').trim().toLowerCase();
    const fullName = String(payload.fullName || '').trim().slice(0, 120);

    if (!email || !isValidEmail(email)) {
      return jsonResponse({ error: 'Please provide a valid email address.' }, 400);
    }

    // Check if profile already exists
    const { data: existingProfile } = await adminClient
      .from('profiles')
      .select('id, role')
      .ilike('email', email)
      .maybeSingle();

    if (existingProfile?.role === 'admin') {
      return jsonResponse({ error: 'An administrator with this email already exists.' }, 409);
    }

    const generatedPassword = generateSecurePassword(14);
    let targetUserId = existingProfile?.id ?? '';

    if (targetUserId) {
      // Update existing non-admin user with a fresh password and promote to admin
      const { error: updateAuthErr } = await adminClient.auth.admin.updateUserById(targetUserId, {
        password: generatedPassword,
        email_confirm: true,
        user_metadata: { full_name: fullName },
      });
      if (updateAuthErr) {
        return jsonResponse({ error: updateAuthErr.message || 'Could not update auth user.' }, 400);
      }
    } else {
      const { data: createdData, error: createAuthErr } = await adminClient.auth.admin.createUser({
        email,
        password: generatedPassword,
        email_confirm: true,
        user_metadata: { full_name: fullName },
      });

      if (createAuthErr || !createdData.user) {
        return jsonResponse(
          { error: createAuthErr?.message || 'Unable to create administrator user.' },
          400
        );
      }
      targetUserId = createdData.user.id;
    }

    const { data: savedProfile, error: upsertErr } = await adminClient
      .from('profiles')
      .upsert(
        {
          id: targetUserId,
          email,
          full_name: fullName,
          role: 'admin',
          is_primary: false,
        },
        { onConflict: 'id' }
      )
      .select('id, email, full_name, role, is_primary, created_at, updated_at')
      .single();

    if (upsertErr) {
      return jsonResponse({ error: 'User created but profile update failed.' }, 500);
    }

    return jsonResponse({
      admin: savedProfile,
      generatedPassword,
      message: 'Administrator account created with an auto-generated password.',
    });
  }

  if (action === 'reset_password') {
    const userId = String(payload.userId || '').trim();
    if (!userId) {
      return jsonResponse({ error: 'Administrator user ID is required.' }, 400);
    }

    const { data: targetProfile } = await adminClient
      .from('profiles')
      .select('id, email, role, is_primary')
      .eq('id', userId)
      .maybeSingle();

    if (!targetProfile || targetProfile.role !== 'admin') {
      return jsonResponse({ error: 'Target administrator account not found.' }, 404);
    }

    const generatedPassword = generateSecurePassword(14);
    const { error: resetErr } = await adminClient.auth.admin.updateUserById(userId, {
      password: generatedPassword,
    });

    if (resetErr) {
      return jsonResponse({ error: resetErr.message || 'Failed to regenerate password.' }, 400);
    }

    return jsonResponse({
      email: targetProfile.email,
      generatedPassword,
      message: 'A new password has been generated for this administrator.',
    });
  }

  if (action === 'remove') {
    const userId = String(payload.userId || '').trim();
    if (!userId) {
      return jsonResponse({ error: 'Administrator user ID is required.' }, 400);
    }

    if (userId === caller.id) {
      return jsonResponse({ error: 'You cannot remove your own active administrator account.' }, 400);
    }

    const { data: targetProfile } = await adminClient
      .from('profiles')
      .select('id, email, role, is_primary')
      .eq('id', userId)
      .maybeSingle();

    if (!targetProfile) {
      return jsonResponse({ error: 'Administrator account not found.' }, 404);
    }

    if (targetProfile.is_primary) {
      return jsonResponse({ error: 'The primary administrator account cannot be removed.' }, 403);
    }

    // Reassign any articles authored by this admin to NULL (author_id ON DELETE SET NULL)
    // and delete user from auth.users (cascades to profiles).
    const { error: deleteErr } = await adminClient.auth.admin.deleteUser(userId);
    if (deleteErr) {
      return jsonResponse({ error: deleteErr.message || 'Failed to remove administrator.' }, 400);
    }

    return jsonResponse({
      removedUserId: userId,
      message: `Administrator ${targetProfile.email} has been removed.`,
    });
  }

  return jsonResponse({ error: 'Unsupported action.' }, 400);
});
