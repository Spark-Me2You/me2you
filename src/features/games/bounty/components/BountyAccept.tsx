/**
 * Bounty Accept
 * The claim QR that ties a bounty to the player's account. Scanning it opens
 * /claim/:id on their phone, which calls accept-bounty.
 */

import React, { useMemo } from "react";
import { ClaimSection } from "@/features/claim";
import type { BountyQuestion } from "../config/questionBank";
import { buildBountyPayload } from "../logic/bountyPayload";
import type { BountyCandidate } from "../logic/pickTarget";

interface Props {
  target: BountyCandidate;
  question: BountyQuestion;
  onAccepted: () => void;
}

export const BountyAccept: React.FC<Props> = ({ target, question, onAccepted }) => {
  // useClaimQR only reads the payload on mount; this component remounts per bounty.
  const payload = useMemo(() => buildBountyPayload(target, question), [target, question]);

  return (
    <div className="flex flex-col items-center gap-3 rounded-[12px] border-[6px] border-solid border-wanted-ink bg-parchment px-8 py-6 shadow-[0_10px_0_rgba(0,0,0,0.35)]">
      <p className="m-0 font-jersey text-[clamp(30px,4.5vh,48px)] tracking-brand text-wanted-ink lowercase">scan to take the job</p>
      <ClaimSection payload={payload} onClaimed={onAccepted} />
      <p className="m-0 max-w-[340px] text-center font-averia text-[clamp(18px,2.6vh,26px)] text-wanted-ink">
        the bounty shows up under "my bounties" on your phone.
      </p>
    </div>
  );
};
