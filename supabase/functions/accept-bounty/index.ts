/**
 * Accept Bounty Edge Function
 *
 * Called by an authenticated mobile user who scanned a Bounty game QR
 * (claim token with payload.type === 'bounty').
 *
 * All the work happens in one database transaction inside
 * public.accept_bounty() (033_bounties.sql): token checks, rejecting a
 * self-target or a duplicate open bounty, claiming the token, and creating
 * the bounty row. This function only proves who the caller is and turns the
 * outcome into a ClaimPayload.
 *
 * Response (200): { success: true, token_id, payload } with payload.data
 * { status: 'accepted', bounty_id, target_name, question_text }.
 * Errors: { success: false, error } with 4xx/5xx.
 *
 * Environment variables (auto-provided):
 *   SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY
 */

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.47.10';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

type AcceptResult =
  | { status: 'accepted'; bounty_id: string; target_name: string; question_text: string }
  | { status: 'error'; http: number; error: string };

function json(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return json(401, { success: false, error: 'Missing authorization header' });
    }

    // User-authenticated client — used only to prove identity
    const userClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { global: { headers: { Authorization: authHeader } } },
    );

    // Service role client — the only role allowed to call accept_bounty
    const admin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      { auth: { autoRefreshToken: false, persistSession: false } },
    );

    const { data: { user }, error: authError } = await userClient.auth.getUser();
    if (authError || !user) {
      console.error('[accept-bounty] Auth error:', authError?.message);
      return json(401, { success: false, error: 'Unauthorized' });
    }

    let body: { token_id?: string };
    try {
      body = await req.json();
    } catch {
      return json(400, { success: false, error: 'Invalid JSON body' });
    }

    const { token_id } = body;
    if (!token_id) {
      return json(400, { success: false, error: 'token_id is required' });
    }

    // accept_bounty also checks the caller has a "user" row in the token's
    // org, which rejects kiosks and admins.
    const { data, error: rpcError } = await admin.rpc('accept_bounty', {
      p_token_id: token_id,
      p_hunter_id: user.id,
    });

    if (rpcError || !data) {
      console.error('[accept-bounty] accept_bounty failed:', rpcError?.message, 'token:', token_id);
      return json(500, { success: false, error: 'Could not accept the bounty' });
    }

    const result = data as AcceptResult;
    if (result.status === 'error') {
      console.error('[accept-bounty] Rejected:', result.error, 'token:', token_id);
      return json(result.http, { success: false, error: result.error });
    }

    console.log('[accept-bounty] accepted for user:', user.id, 'bounty:', result.bounty_id);

    return json(200, {
      success: true,
      token_id,
      payload: {
        version: '1.0',
        type: 'bounty',
        display: {
          title: 'Bounty accepted!',
          description: `Find ${result.target_name} and ask: "${result.question_text}"`,
          icon: 'star',
        },
        data: result,
      },
    });
  } catch (error) {
    console.error('[accept-bounty] Error:', error);
    return json(500, { success: false, error: error.message || 'Internal server error' });
  }
});
