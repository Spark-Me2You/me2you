/**
 * Wanted Poster
 * Parchment card: WANTED, the person's photo, name and reward, then YOUR
 * CHALLENGE and the question. At the top of the price ladder it reads MOST
 * WANTED. Used big on the kiosk and small on the phone's "my bounties".
 */

import React from "react";
import { formatBucks, MOST_WANTED_PRICE } from "../config/bountyConfig";

interface Props {
  name: string;
  photoUrl: string | null;
  question: string;
  /** Their bounty price; omitted on cards that don't show one. */
  reward?: number;
  /** Phone-sized card instead of the full kiosk poster. */
  compact?: boolean;
  className?: string;
  children?: React.ReactNode;
}

const PAPER =
  "relative flex flex-col items-center border-solid border-wanted-ink bg-parchment text-wanted-ink shadow-[0_10px_0_rgba(0,0,0,0.35)] bg-[image:radial-gradient(ellipse_at_center,transparent_55%,var(--color-parchment-dark)_100%)]";

export const WantedPoster: React.FC<Props> = ({ name, photoUrl, question, reward, compact = false, className = "", children }) => {
  const s = compact
    ? {
        paper: "w-full gap-2 rounded-[6px] border-[3px] px-4 pt-3 pb-4",
        wanted: "text-[44px]",
        mostWanted: "text-[30px]",
        photo: "size-[150px] border-[3px]",
        name: "text-[30px]",
        reward: "text-[30px]",
        label: "text-[16px]",
        question: "text-[20px]",
      }
    : {
        paper: "w-[min(560px,40vw)] gap-[clamp(6px,1.4vh,16px)] rounded-[8px] border-[6px] px-[clamp(20px,2.4vw,44px)] pt-[clamp(12px,2vh,24px)] pb-[clamp(16px,2.6vh,32px)]",
        wanted: "text-[clamp(64px,11vh,120px)]",
        mostWanted: "text-[clamp(44px,7vh,80px)]",
        photo: "size-[clamp(180px,28vh,320px)] border-[6px]",
        name: "text-[clamp(40px,6.5vh,72px)]",
        reward: "text-[clamp(40px,6.5vh,72px)]",
        label: "text-[clamp(20px,3vh,32px)]",
        question: "text-[clamp(26px,4vh,44px)]",
      };

  const mostWanted = reward !== undefined && reward >= MOST_WANTED_PRICE;

  return (
    <div className={`${PAPER} ${s.paper} ${className}`}>
      <h2 className={`m-0 font-western leading-none tracking-[0.08em] text-wanted-red ${mostWanted ? s.mostWanted : s.wanted}`}>
        {mostWanted ? "MOST WANTED" : "WANTED"}
      </h2>
      <div className={`overflow-hidden border-solid border-wanted-ink bg-parchment-dark ${s.photo}`}>
        {photoUrl ? (
          <img src={photoUrl} alt={name} className="block size-full object-cover [filter:sepia(0.35)_contrast(1.05)]" />
        ) : (
          <div className="flex size-full items-center justify-center font-western text-[64px]">?</div>
        )}
      </div>
      <p className={`m-0 text-center font-jersey leading-none tracking-brand lowercase ${s.name}`}>{name}</p>
      {reward !== undefined && (
        <p className={`m-0 font-western leading-none tracking-[0.06em] text-wanted-red ${s.reward}`}>
          REWARD {formatBucks(reward)}
        </p>
      )}
      <div className="h-[3px] w-4/5 bg-wanted-ink/60" />
      <p className={`m-0 font-jersey tracking-brand text-wanted-red ${s.label}`}>YOUR CHALLENGE:</p>
      <p className={`m-0 text-center font-averia leading-tight ${s.question}`}>{question}</p>
      {children}
    </div>
  );
};
