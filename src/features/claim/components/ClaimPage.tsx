import { useEffect, useRef, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '@/core/auth';
import { supabase } from '@/core/supabase/client';
import { claimService } from '@/core/supabase/claimService';
import { MessageComposePage } from '@/features/messages';

interface ComposeContext {
  tokenId: string;
  recipientName: string;
}

export function ClaimPage() {
  const { tokenId } = useParams<{ tokenId: string }>();
  const navigate = useNavigate();
  const { authMode, isLoading } = useAuth();
  const hasExecutedRef = useRef(false);
  const [composeContext, setComposeContext] = useState<ComposeContext | null>(null);

  useEffect(() => {
    if (isLoading) return;

    if (authMode !== 'user') {
      // Preserve destination for post-login resume
      navigate(`/user?next=/claim/${tokenId}`, { replace: true });
      return;
    }

    if (!tokenId) {
      navigate('/claim/error?reason=Missing+token+ID', { replace: true });
      return;
    }

    // Guard against StrictMode double-invocation — only execute the claim once.
    // The redirect branches above are intentionally unguarded: authMode can
    // legitimately flip null→'user' after the initial render.
    if (hasExecutedRef.current) return;
    hasExecutedRef.current = true;

    // Peek at the pending token's payload to decide which edge function to call.
    // Drawing claims need a dedicated function because moving the PNG between
    // buckets is a storage op that can't live in a Postgres trigger.
    // Message claims show a compose UI instead of auto-executing.
    // Candy reward claims go through claim-candy-reward (voucher + daily cap).
    // Bounty claims go through accept-bounty (self-target + duplicate checks).
    (async () => {
      try {
        const { data: token } = await supabase
          .from('claim_tokens')
          .select('payload')
          .eq('id', tokenId)
          .single();

        const payload = token?.payload as { type?: string; data?: { recipient_name?: string } } | null;
        const payloadType = payload?.type;

        if (payloadType === 'message') {
          setComposeContext({
            tokenId,
            recipientName: payload?.data?.recipient_name ?? 'someone',
          });
          return;
        }

        if (payloadType === 'candy_reward') {
          const result = await claimService.executeCandyClaim(tokenId);
          const outcome = result.payload.data as { status?: string; code?: string };
          // A new voucher goes straight to "My candy"; a capped/paused claim
          // explains itself on the success page.
          if (outcome.status === 'issued') {
            navigate('/user/candy', { state: { justWonCode: outcome.code }, replace: true });
          } else {
            navigate('/claim/success', { state: { payload: result.payload }, replace: true });
          }
          return;
        }

        if (payloadType === 'bounty') {
          const result = await claimService.acceptBounty(tokenId);
          const bountyId = (result.payload.data as { bounty_id?: string }).bounty_id;
          navigate('/user/bounties', { state: { justAcceptedId: bountyId }, replace: true });
          return;
        }

        if (payloadType === 'drawing') {
          await claimService.executeDrawingClaim(tokenId);
          navigate('/user/gallery', { replace: true });
          return;
        }

        if (payloadType === 'garment') {
          // Clothesline cutouts land in the wardrobe on the customize page.
          await claimService.executeGarmentClaim(tokenId);
          navigate('/user/customize', { replace: true });
          return;
        }

        const result = await claimService.executeClaim(tokenId);
        navigate('/claim/success', { state: { payload: result.payload }, replace: true });
      } catch (err) {
        const reason = encodeURIComponent(err instanceof Error ? err.message : 'Claim failed');
        navigate(`/claim/error?reason=${reason}`, { replace: true });
      }
    })();
  }, [authMode, isLoading, tokenId, navigate]);

  if (composeContext) {
    return (
      <MessageComposePage
        tokenId={composeContext.tokenId}
        recipientName={composeContext.recipientName}
      />
    );
  }

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[430px] items-center justify-center bg-[linear-gradient(to_bottom,#58e7f7_0%,#fefffb_100%)]">
      <div className="flex flex-col items-center gap-4">
        <span className="font-jersey text-[32px] tracking-[2px] text-[#555] lowercase">claiming...</span>
      </div>
    </div>
  );
}
