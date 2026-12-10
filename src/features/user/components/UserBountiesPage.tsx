/**
 * My Bounties (phone)
 * Your bounty stats (bucks, price, times caught), open bounties (wanted
 * cards with a catch code for the target to scan),
 * caught ones waiting for the answer, the trophy log, and the times this
 * player was caught themselves. Updates live when a target scans a catch code.
 */

import React, { useCallback, useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import { useAuth } from "@/core/auth";
import { LoadingText } from "@/shared/components/LoadingText";
import { WantedPoster } from "@/features/games/bounty/components/WantedPoster";
import { formatBucks } from "@/features/games/bounty/config/bountyConfig";
import {
  bountyService,
  catchUrl,
  type Bounty,
  type BountyStats,
} from "@/features/games/bounty/services/bountyService";

// Same page shell as UserCandyPage, with wanted-poster accents.
const H2 = "mt-2 mb-[10px] text-[24px] font-normal tracking-[2px] text-wanted-ink";
const NOTE = "mt-0 mb-3 text-[18px] tracking-[1px] text-wanted-ink/75";
const LOG_CARD = "flex flex-col gap-1 rounded-[10px] border-2 border-solid border-wanted-ink/40 bg-white/70 p-3";
const META = "text-[16px] tracking-[1px] text-wanted-ink/70 lowercase";
/** "+$50", or nothing when the catch paid nothing. */
const Payout: React.FC<{ reward: number | null }> = ({ reward }) =>
  reward ? <span className="text-[20px] tracking-[1px] text-wanted-red">+{formatBucks(reward / 2)}</span> : null;

const Stat: React.FC<{ value: string; label: string }> = ({ value, label }) => (
  <div className="flex flex-col gap-1">
    <span className="font-western text-[28px] leading-none text-wanted-red">{value}</span>
    <span className="text-[15px] tracking-[1px] lowercase">{label}</span>
  </div>
);

/** Progress toward the prize, or the prize code once it's won. */
const PrizeProgress: React.FC<{ stats: BountyStats }> = ({ stats }) => {
  if (stats.prize) {
    const redeemed = stats.prize.status === "redeemed";
    return (
      <div className="col-span-3 flex flex-col items-center gap-1 border-0 border-t-2 border-dashed border-wanted-ink/40 pt-3">
        <span className="font-western text-[26px] leading-none text-wanted-red">
          {redeemed ? "prize claimed 🤠" : `you hit ${formatBucks(stats.goal)}!`}
        </span>
        {redeemed ? (
          <span className="text-[16px] tracking-[1px]">thanks for playing, partner.</span>
        ) : (
          <>
            <span className="text-[16px] tracking-[1px]">show this code at the front desk for a prize from spark:</span>
            <span className="font-mono text-[36px] font-bold tracking-[6px] text-ink">{stats.prize.code}</span>
          </>
        )}
      </div>
    );
  }

  const pct = Math.min(100, Math.round((stats.bucks / stats.goal) * 100));
  return (
    <div className="col-span-3 flex flex-col gap-1 border-0 border-t-2 border-dashed border-wanted-ink/40 pt-3">
      <span className="text-[16px] tracking-[1px] lowercase">
        hit {formatBucks(stats.goal)} to win a prize from spark!
      </span>
      <div
        className="h-4 w-full overflow-hidden rounded-full border-2 border-solid border-wanted-ink bg-white"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={stats.goal}
        aria-valuenow={stats.bucks}
        aria-label="bounty bucks toward the prize"
      >
        <div className="h-full w-(--pct) bg-wanted-red" style={{ "--pct": `${pct}%` } as React.CSSProperties} />
      </div>
      <span className="text-right text-[14px] tracking-[1px] text-wanted-ink/75">
        {formatBucks(stats.bucks)} / {formatBucks(stats.goal)}
      </span>
    </div>
  );
};

const StatsCard: React.FC<{ stats: BountyStats }> = ({ stats }) => (
  <div className="mb-6 grid grid-cols-3 gap-2 rounded-[10px] border-[3px] border-solid border-wanted-ink bg-parchment p-3 text-center text-wanted-ink">
    <Stat value={formatBucks(stats.bucks)} label="bounty bucks" />
    <Stat value={stats.optIn ? formatBucks(stats.price) : "—"} label={stats.optIn ? "your bounty" : "not wanted"} />
    <Stat value={String(stats.timesCaught)} label="times caught" />
    <PrizeProgress stats={stats} />
  </div>
);

const BUTTON =
  "w-full cursor-pointer rounded-[10px] border-[3px] border-solid border-wanted-ink px-4 py-3 font-jersey-arial text-[22px] tracking-[2px] lowercase";

const AnswerForm: React.FC<{ bounty: Bounty; onSaved: () => void }> = ({ bounty, onSaved }) => {
  const [answer, setAnswer] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      await bountyService.recordAnswer(bounty.id, answer);
      onSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : "could not save the answer");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-2 rounded-[8px] border-[3px] border-solid border-wanted-red bg-parchment p-4">
      <span className="flex items-baseline justify-between text-[28px] tracking-[2px] text-wanted-red">
        caught! 🤠
        <Payout reward={bounty.reward} />
      </span>
      <span className="text-[18px] tracking-[1px] text-wanted-ink">
        you asked {bounty.targetName}: <span className="font-averia">{bounty.questionText}</span>
      </span>
      <label className="text-[18px] tracking-[1px] text-wanted-ink" htmlFor={`answer-${bounty.id}`}>
        what did they say?
      </label>
      <textarea
        id={`answer-${bounty.id}`}
        className="min-h-[80px] w-full resize-none rounded-[8px] border-2 border-solid border-wanted-ink/50 bg-white p-2 font-mono text-[16px] text-ink"
        maxLength={280}
        value={answer}
        onChange={(e) => setAnswer(e.target.value)}
      />
      {error && <span className="text-[16px] text-error">{error}</span>}
      <button
        className={`${BUTTON} bg-wanted-red text-parchment disabled:opacity-50`}
        disabled={saving || answer.trim() === ""}
        onClick={save}
      >
        {saving ? "saving..." : "claim the bounty"}
      </button>
    </div>
  );
};

const OpenBounty: React.FC<{
  bounty: Bounty;
  photoUrl: string | null;
  /** Each side's half if caught now; undefined until loaded. */
  payout: number | undefined;
  fresh: boolean;
}> = ({ bounty, photoUrl, payout, fresh }) => {
  const [showCode, setShowCode] = useState(fresh);

  return (
    <WantedPoster compact name={bounty.targetName} photoUrl={photoUrl} question={bounty.questionText}>
      {payout !== undefined && (
        <span className="text-center text-[18px] tracking-[1px] text-wanted-red">
          {payout > 0 ? `catch them and you each get ${formatBucks(payout)}` : "you already caught them once, so no reward this time"}
        </span>
      )}
      {showCode ? (
        <div className="mt-2 flex flex-col items-center gap-2">
          <div className="rounded-[8px] bg-white p-3">
            <QRCodeSVG value={catchUrl(bounty.id)} size={200} />
          </div>
          <span className="text-center text-[17px] tracking-[1px] text-wanted-ink">
            found them? ask the question, then have {bounty.targetName} scan this with their phone.
          </span>
          <button className={`${BUTTON} bg-parchment text-wanted-ink`} onClick={() => setShowCode(false)}>
            hide code
          </button>
        </div>
      ) : (
        <button className={`${BUTTON} mt-2 bg-wanted-red text-parchment`} onClick={() => setShowCode(true)}>
          show catch code
        </button>
      )}
    </WantedPoster>
  );
};

export const UserBountiesPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { userProfile } = useAuth();
  const me = userProfile?.id ?? null;
  const justAcceptedId = (location.state as { justAcceptedId?: string } | null)?.justAcceptedId;

  const [bounties, setBounties] = useState<Bounty[]>([]);
  const [stats, setStats] = useState<BountyStats | null>(null);
  const [payouts, setPayouts] = useState<Map<string, number>>(new Map());
  const [photos, setPhotos] = useState<Record<string, string | null>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    // Stats are a nice-to-have: the page still works if they fail.
    bountyService.getMyStats().then(setStats, () => setStats(null));
    bountyService.getOpenPayouts().then(setPayouts, () => setPayouts(new Map()));
    return bountyService
        .listVisible()
        .then(
          (list) => {
            setBounties(list);
            setError(null);
          },
          (e: unknown) => setError(e instanceof Error ? e.message : "failed to load bounties"),
        )
        .finally(() => setIsLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!me) return;
    return bountyService.subscribeToHunts(me, load);
  }, [me, load]);

  const hunts = bounties.filter((b) => b.hunterId === me);
  const open = hunts.filter((b) => b.status === "open");
  const needsAnswer = hunts.filter((b) => b.status === "caught" && !b.answer);
  const collected = hunts.filter((b) => b.status === "caught" && b.answer);
  const caughtMe = bounties.filter((b) => b.targetId === me);

  // Photos for the wanted cards, fetched once per target.
  const openKey = open.map((b) => b.targetId).join(",");
  useEffect(() => {
    const missing = open.filter((b) => !(b.targetId in photos));
    if (missing.length === 0) return;
    let cancelled = false;
    Promise.all(
      missing.map(async (b) => [b.targetId, await bountyService.getTargetPhotoUrl(b.targetId, b.orgId)] as const),
    ).then((entries) => {
      if (!cancelled) setPhotos((prev) => ({ ...prev, ...Object.fromEntries(entries) }));
    });
    return () => {
      cancelled = true;
    };
  }, [openKey]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="mx-auto box-border h-dvh w-full max-w-[430px] overflow-x-hidden overflow-y-auto bg-[linear-gradient(180deg,var(--color-parchment)_0%,var(--color-parchment-dark)_100%)] px-4 pt-6 pb-12 font-jersey-arial [-webkit-overflow-scrolling:touch]">
      <div className="sticky -top-6 z-10 -mx-4 -mt-6 mb-5 flex items-center justify-between bg-parchment p-4">
        <h1 className="m-0 text-[36px] tracking-[4px] text-wanted-ink">my bounties</h1>
        <button
          className="cursor-pointer rounded-[8px] border-2 border-solid border-wanted-ink/50 bg-white px-[18px] py-2 font-jersey-arial text-[18px] tracking-[2px] text-wanted-ink"
          onClick={() => navigate("/user/games")}
        >
          Back
        </button>
      </div>

      {justAcceptedId && (
        <div className="animate-candy-banner-in mb-5 flex flex-col gap-1 rounded-[14px] border-2 border-solid border-wanted-red bg-wanted-red/10 px-4 py-[14px]">
          <span className="text-[28px] tracking-[2px] text-wanted-red">bounty accepted! 🤠</span>
          <span className="text-[18px] tracking-[1px] text-wanted-ink">go find them, ask the question, and show them your catch code.</span>
        </div>
      )}

      {error && <p className="mt-0 mb-4 text-center text-[18px] tracking-[2px] text-error">could not load your bounties right now. try again in a bit.</p>}

      {isLoading ? (
        <LoadingText className="mt-10 text-[24px]" />
      ) : (
        <>
          {stats && <StatsCard stats={stats} />}

          {needsAnswer.length > 0 && (
            <div className="mb-6 flex flex-col gap-3">
              {needsAnswer.map((b) => (
                <AnswerForm key={b.id} bounty={b} onSaved={load} />
              ))}
            </div>
          )}

          <h2 className={H2}>on the hunt ({open.length})</h2>
          {open.length === 0 ? (
            <p className={NOTE}>no open bounties. play bounty on the me2you screen to get a wanted poster!</p>
          ) : (
            <div className="mb-6 flex flex-col gap-4">
              {open.map((b) => (
                <OpenBounty
                  key={b.id}
                  bounty={b}
                  photoUrl={photos[b.targetId] ?? null}
                  payout={payouts.get(b.id)}
                  fresh={b.id === justAcceptedId}
                />
              ))}
            </div>
          )}

          <h2 className={H2}>bounties claimed ({collected.length})</h2>
          {collected.length === 0 ? (
            <p className={NOTE}>none yet. your catches show up here with what they said.</p>
          ) : (
            <div className="mb-6 flex flex-col gap-3">
              {collected.map((b) => (
                <div key={b.id} className={LOG_CARD}>
                  <div className="flex items-baseline justify-between">
                    <span className="text-[22px] tracking-[2px] text-wanted-ink">{b.targetName}</span>
                    <Payout reward={b.reward} />
                  </div>
                  <span className="font-averia text-[16px] text-wanted-ink/80">{b.questionText}</span>
                  <span className="font-mono text-[16px] text-ink">“{b.answer}”</span>
                </div>
              ))}
            </div>
          )}

          {caughtMe.length > 0 && (
            <>
              <h2 className={H2}>you were caught ({caughtMe.length})</h2>
              <div className="mb-6 flex flex-col gap-3">
                {caughtMe.map((b) => (
                  <div key={b.id} className={LOG_CARD}>
                    <div className="flex items-baseline justify-between">
                      <span className="text-[22px] tracking-[2px] text-wanted-ink">by {b.hunterName}</span>
                      <Payout reward={b.reward} />
                    </div>
                    <span className="font-averia text-[16px] text-wanted-ink/80">{b.questionText}</span>
                    {b.answer ? (
                      <span className="font-mono text-[16px] text-ink">“{b.answer}”</span>
                    ) : (
                      <span className={META}>answer coming soon</span>
                    )}
                  </div>
                ))}
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
};
