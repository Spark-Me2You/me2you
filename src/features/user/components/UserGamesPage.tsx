/**
 * Games (phone)
 * One home for everything earned on the kiosk games: scores, candy and bounties.
 */

import React from "react";
import { useNavigate } from "react-router-dom";

// Same page shell as UserGameScoresPage / UserCandyPage.
const CARD =
  "flex w-full cursor-pointer flex-col items-start gap-1 rounded-[16px] border-[3px] border-solid bg-white px-4 py-4 text-left font-jersey-arial shadow-[0_2px_6px_rgba(0,0,0,0.1)] [transition:transform_0.1s] active:[transform:scale(0.98)]";
const TITLE = "text-[28px] tracking-[2px] lowercase";
const SUB = "text-[17px] tracking-[1px] text-[#5a7a99] lowercase";

const LINKS = [
  { to: "/user/game-scores", title: "game scores", sub: "your best flap flap runs", tone: "border-[#1e88e5] text-[#1e88e5]" },
  { to: "/user/candy", title: "my candy", sub: "gumball slice wins to redeem at the front desk", tone: "border-orange text-orange" },
  { to: "/user/bounties", title: "my bounties", sub: "your wanted posters and catches", tone: "border-wanted-red text-wanted-red" },
  { to: "/user/gallery", title: "my drawings", sub: "your draw it pictures from the kiosk", tone: "border-magenta text-magenta" },
] as const;

export const UserGamesPage: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="mx-auto box-border h-dvh w-full max-w-[430px] overflow-x-hidden overflow-y-auto bg-[linear-gradient(180deg,#e6f2ff_0%,#c4dff5_100%)] px-4 pt-6 pb-12 font-jersey-arial [-webkit-overflow-scrolling:touch]">
      <div className="sticky -top-6 z-10 -mx-4 -mt-6 mb-5 flex items-center justify-between bg-[#e6f2ff] p-4">
        <h1 className="m-0 text-[36px] tracking-[4px] text-[#003366]">games</h1>
        <button
          className="cursor-pointer rounded-[8px] border-2 border-solid border-[#a7d1f5] bg-white px-[18px] py-2 font-jersey-arial text-[18px] tracking-[2px] text-[#003366]"
          onClick={() => navigate("/user/profile")}
        >
          Back
        </button>
      </div>

      <div className="flex flex-col gap-3">
        {LINKS.map((link) => (
          <button key={link.to} className={`${CARD} ${link.tone}`} onClick={() => navigate(link.to)}>
            <span className={TITLE}>{link.title}</span>
            <span className={SUB}>{link.sub}</span>
          </button>
        ))}
      </div>
    </div>
  );
};
