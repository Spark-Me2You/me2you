/**
 * Bounty Catch (phone)
 * Opened when the target of a bounty scans the hunter's catch code. Marks the
 * bounty caught (only the target's own account can) and tells them who caught
 * them, what they each earned, their new price, and what they'll be asked.
 */

import React, { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { LoadingText } from "@/shared/components/LoadingText";
import { BOUNTY_PRIZE_GOAL, formatBucks } from "@/features/games/bounty/config/bountyConfig";
import { bountyService, type CatchResult } from "@/features/games/bounty/services/bountyService";

export const BountyCatchPage: React.FC = () => {
  const { bountyId } = useParams<{ bountyId: string }>();
  const navigate = useNavigate();
  const [result, setResult] = useState<CatchResult | null>(null);
  const ranRef = useRef(false);

  useEffect(() => {
    // StrictMode guard: catch once.
    if (ranRef.current || !bountyId) return;
    ranRef.current = true;
    bountyService.catchBounty(bountyId).then(setResult);
  }, [bountyId]);

  return (
    <div className="mx-auto box-border flex min-h-dvh w-full max-w-[430px] flex-col items-center justify-center gap-4 bg-[linear-gradient(180deg,var(--color-parchment)_0%,var(--color-parchment-dark)_100%)] px-6 text-center font-jersey-arial text-wanted-ink">
      {!bountyId ? (
        <p className="m-0 text-[24px] tracking-[2px]">this catch code is missing its bounty.</p>
      ) : !result ? (
        <LoadingText className="text-[28px]" />
      ) : result.status === "error" ? (
        <>
          <h1 className="m-0 font-western text-[48px] leading-none text-wanted-red">whoa there</h1>
          <p className="m-0 font-averia text-[20px]">{result.error}</p>
        </>
      ) : (
        <>
          <h1 className="m-0 font-western text-[52px] leading-none text-wanted-red">
            {result.status === "caught" ? "you've been caught!" : "already caught"}
          </h1>
          <p className="m-0 text-[24px] tracking-[2px]">by {result.hunterName} 🤠</p>
          <div className="flex flex-col gap-1 rounded-[8px] border-[3px] border-solid border-wanted-red bg-wanted-red/10 px-4 py-3">
            {result.payout > 0 ? (
              <span className="text-[24px] tracking-[2px] text-wanted-red">
                you each get {formatBucks(result.payout)}
              </span>
            ) : (
              <span className="text-[20px] tracking-[1px] text-wanted-ink">
                you two already settled up, so no reward this time.
              </span>
            )}
            <span className="text-[20px] tracking-[1px] text-wanted-ink">
              your bounty is now <span className="font-western text-[26px] text-wanted-red">{formatBucks(result.newPrice)}</span>
            </span>
          </div>
          {result.prizeCode && (
            <div className="flex flex-col gap-1 rounded-[8px] border-[3px] border-solid border-wanted-ink bg-parchment px-4 py-3">
              <span className="font-western text-[30px] leading-none text-wanted-red">you hit {formatBucks(BOUNTY_PRIZE_GOAL)}!</span>
              <span className="text-[18px] tracking-[1px]">show this code at the front desk for a prize from spark:</span>
              <span className="font-mono text-[40px] font-bold tracking-[6px]">{result.prizeCode}</span>
            </div>
          )}
          <div className="flex flex-col gap-2 rounded-[8px] border-[3px] border-solid border-wanted-ink bg-parchment px-4 py-3">
            <span className="text-[18px] tracking-[2px] text-wanted-red">they'll ask you:</span>
            <span className="font-averia text-[22px]">{result.questionText}</span>
          </div>
          <p className="m-0 text-[17px] tracking-[1px] text-wanted-ink/75">
            once they save your answer, it shows up under "my bounties".
          </p>
        </>
      )}

      <button
        className="mt-4 cursor-pointer rounded-[10px] border-[3px] border-solid border-wanted-ink bg-white px-6 py-3 font-jersey-arial text-[20px] tracking-[2px] text-wanted-ink lowercase"
        onClick={() => navigate("/user/bounties")}
      >
        my bounties
      </button>
    </div>
  );
};
