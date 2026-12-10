/**
 * Bounty Game (kiosk)
 * intro → spin (a reel of faces lands on someone) → wanted poster with a
 * question → accept (claim QR) → accepted, back to intro.
 * The hunt itself happens in person and on the phone (/user/bounties).
 */

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "@/core/auth";
import { hubService } from "@/features/hub/services/hubService";
import { PinnedRegistrationQR } from "@/features/kiosk";
import { ExitButton, LoadingText } from "@/shared/components";
import type { GameProps } from "../../types/game";
import { BOUNTY_CONFIG as C, BOUNTY_PRIZE_GOAL, formatBucks } from "../config/bountyConfig";
import { bountyService } from "../services/bountyService";
import { QUESTION_BANK, type BountyQuestion } from "../config/questionBank";
import {
  buildReel,
  pickQuestion,
  pickTarget,
  toCandidates,
  type BountyCandidate,
} from "../logic/pickTarget";
import { BountyAccept } from "./BountyAccept";
import { SpinReel } from "./SpinReel";
import { WantedPoster } from "./WantedPoster";

type Screen = "loading" | "error" | "empty" | "intro" | "spinning" | "poster" | "accept" | "accepted";

interface Round {
  target: BountyCandidate;
  question: BountyQuestion;
  reel: BountyCandidate[];
}

/* Desert sunset with a dark vignette, so the parchment pops. */
const BACKDROP =
  "bg-desert bg-[image:radial-gradient(ellipse_at_center,transparent_40%,rgba(0,0,0,0.55)_100%),linear-gradient(180deg,var(--color-orange)_0%,var(--color-desert)_55%,var(--color-wanted-ink)_100%)]";
const TITLE =
  "m-0 text-center font-western leading-none tracking-[0.06em] text-parchment [text-shadow:5px_5px_0_var(--color-wanted-ink)]";
const BIG_BUTTON =
  "cursor-pointer rounded-[14px] border-4 border-solid border-wanted-ink px-[clamp(40px,5vw,80px)] py-[clamp(10px,1.8vh,20px)] font-jersey text-[clamp(32px,5vh,56px)] tracking-brand lowercase shadow-[0_6px_0_rgba(0,0,0,0.35)] transition-transform duration-[120ms] ease-[ease] hover:[transform:scale(1.06)] active:[transform:scale(0.96)]";
const PRIMARY = `${BIG_BUTTON} bg-wanted-red text-parchment`;
const SECONDARY = `${BIG_BUTTON} bg-parchment text-wanted-ink`;
const PRIZE_LINE =
  "m-0 max-w-[1100px] text-center font-jersey text-[clamp(28px,4.4vh,48px)] tracking-brand text-parchment lowercase [text-shadow:3px_3px_0_var(--color-wanted-ink)]";
const BODY = "m-0 text-center font-averia text-[clamp(22px,3.4vh,36px)] text-parchment [text-shadow:2px_2px_0_rgba(0,0,0,0.45)]";

export const BountyGame: React.FC<GameProps> = ({ onExit }) => {
  const { kioskOrgId } = useAuth();
  const [screen, setScreen] = useState<Screen>(kioskOrgId ? "loading" : "error");
  const [pool, setPool] = useState<BountyCandidate[]>([]);
  const [round, setRound] = useState<Round | null>(null);
  const landTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!kioskOrgId) return;
    let cancelled = false;
    Promise.all([hubService.getAllOrgUsers(kioskOrgId), bountyService.getBoard()])
      .then(([users, board]) => {
        if (cancelled) return;
        const candidates = toCandidates(users, board);
        setPool(candidates);
        setScreen(candidates.length >= C.MIN_POOL ? "intro" : "empty");
      })
      .catch((err) => {
        console.error("[BountyGame] Failed to load people:", err);
        if (!cancelled) setScreen("error");
      });
    return () => {
      cancelled = true;
    };
  }, [kioskOrgId]);

  useEffect(() => () => {
    if (landTimerRef.current) window.clearTimeout(landTimerRef.current);
  }, []);

  const spin = useCallback(() => {
    const target = pickTarget(pool, round?.target.id ?? null);
    const question = pickQuestion(QUESTION_BANK, round?.question.id ?? null);
    setRound({ target, question, reel: buildReel(pool, target, C.REEL_LENGTH) });
    setScreen("spinning");
  }, [pool, round]);

  const handleLanded = useCallback(() => {
    landTimerRef.current = window.setTimeout(() => setScreen("poster"), C.LAND_PAUSE_MS);
  }, []);

  // "bounty accepted" holds for a moment, then the next player can spin.
  useEffect(() => {
    if (screen !== "accepted") return;
    const id = window.setTimeout(() => {
      setRound(null);
      setScreen("intro");
    }, C.ACCEPTED_MS);
    return () => window.clearTimeout(id);
  }, [screen]);

  return (
    <div className={`relative flex h-screen w-full flex-col items-center justify-center gap-[clamp(12px,3vh,36px)] overflow-hidden px-6 ${BACKDROP}`}>
      <ExitButton onClick={onExit} label="back" />

      {screen === "loading" && <LoadingText className="text-[40px] text-parchment" />}

      {screen === "error" && (
        <>
          <h1 className={`${TITLE} text-[clamp(56px,10vh,110px)]`}>dust storm!</h1>
          <p className={BODY}>couldn't round up the townsfolk. try again in a bit.</p>
        </>
      )}

      {screen === "empty" && (
        <>
          <h1 className={`${TITLE} text-[clamp(56px,10vh,110px)]`}>no outlaws in town yet</h1>
          <p className={BODY}>once a few more people say yes to wanted posters (in sign-up or edit profile on their phone), the bounties open up.</p>
        </>
      )}

      {screen === "intro" && (
        <>
          <h1 className={`${TITLE} text-[clamp(96px,18vh,200px)]`}>Bounty</h1>
          <p className={`${BODY} max-w-[1000px]`}>
            spin the wheel to get your target. find them in person, ask them the question, and have them scan your catch code. you split the reward 50/50, and their bounty goes up.
          </p>
          <p className={PRIZE_LINE}>
            catch outlaws, hit <span className="font-western text-wanted-red [text-shadow:2px_2px_0_var(--color-parchment)]">{formatBucks(BOUNTY_PRIZE_GOAL)}</span> in bounty bucks, and win a prize from spark!
          </p>
          <button className={PRIMARY} onClick={spin}>spin</button>
        </>
      )}

      {screen === "spinning" && round && (
        <>
          <h1 className={`${TITLE} text-[clamp(56px,9vh,100px)]`}>who's wanted?</h1>
          <SpinReel reel={round.reel} durationMs={C.SPIN_MS} onLanded={handleLanded} />
        </>
      )}

      {screen === "poster" && round && (
        <div className="flex items-center gap-[clamp(32px,5vw,96px)]">
          <WantedPoster
            className="animate-poster-slam"
            name={round.target.name}
            photoUrl={round.target.photoUrl}
            question={round.question.text}
            reward={round.target.price}
          />
          <div className="flex flex-col items-center gap-6">
            <button className={PRIMARY} onClick={() => setScreen("accept")}>accept challenge?</button>
            <button className={SECONDARY} onClick={spin}>spin again</button>
          </div>
        </div>
      )}

      {screen === "accept" && round && (
        <div className="flex items-center gap-[clamp(32px,5vw,96px)]">
          <WantedPoster
            name={round.target.name}
            photoUrl={round.target.photoUrl}
            question={round.question.text}
            reward={round.target.price}
          />
          <div className="flex flex-col items-center gap-6">
            <BountyAccept target={round.target} question={round.question} onAccepted={() => setScreen("accepted")} />
            <button className={SECONDARY} onClick={() => setScreen("poster")}>never mind</button>
          </div>
        </div>
      )}

      {screen === "accepted" && round && (
        <>
          <h1 className={`${TITLE} text-[clamp(72px,13vh,150px)]`}>bounty accepted!</h1>
          <p className={BODY}>
            go find {round.target.name}, partner. catch them and you each get {formatBucks(round.target.price / 2)}. check your phone for the details.
          </p>
        </>
      )}

      <PinnedRegistrationQR side="right" top={145} qrSize={150} />
    </div>
  );
};
