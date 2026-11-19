/**
 * Spin Reel
 * A horizontal strip of faces that whips past a fixed pointer, slows down and
 * stops on the last face (the target). The strip moves via a ref in a RAF loop
 * so the spin doesn't re-render React every frame.
 */

import React, { useEffect, useRef, useState } from "react";
import type { BountyCandidate } from "../logic/pickTarget";
import { reelPosition } from "../logic/spinEasing";

interface Props {
  reel: BountyCandidate[];
  durationMs: number;
  onLanded: () => void;
}

const CARD_PX = 220;
const GAP_PX = 28;
const STEP_PX = CARD_PX + GAP_PX;

export const SpinReel: React.FC<Props> = ({ reel, durationMs, onLanded }) => {
  const stripRef = useRef<HTMLDivElement>(null);
  const onLandedRef = useRef(onLanded);
  useEffect(() => {
    onLandedRef.current = onLanded;
  }, [onLanded]);
  const [landed, setLanded] = useState(false);

  useEffect(() => {
    const last = reel.length - 1;
    let raf = 0;
    let start: number | null = null;

    const frame = (now: number) => {
      if (start === null) start = now;
      const elapsed = now - start;
      const pos = reelPosition(elapsed, durationMs, last);
      if (stripRef.current) {
        stripRef.current.style.transform = `translateX(${-(pos * STEP_PX + CARD_PX / 2)}px)`;
      }
      if (elapsed < durationMs) {
        raf = requestAnimationFrame(frame);
      } else {
        setLanded(true);
        onLandedRef.current();
      }
    };

    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [reel, durationMs]);

  return (
    <div className="relative h-[340px] w-full overflow-hidden">
      {/* Pointer: a sheriff-star notch above and below the center card */}
      <div className="pointer-events-none absolute top-0 left-1/2 z-10 h-0 w-0 -translate-x-1/2 border-x-[22px] border-t-[30px] border-solid border-x-transparent border-t-wanted-red" />
      <div className="pointer-events-none absolute bottom-0 left-1/2 z-10 h-0 w-0 -translate-x-1/2 border-x-[22px] border-b-[30px] border-solid border-x-transparent border-b-wanted-red" />

      <div
        ref={stripRef}
        className="absolute top-1/2 left-1/2 flex -translate-y-1/2 will-change-transform"
        style={{ gap: GAP_PX }}
      >
        {reel.map((c, i) => {
          const isTarget = i === reel.length - 1;
          return (
            <div
              key={`${c.id}-${i}`}
              className={`shrink-0 overflow-hidden rounded-[10px] border-[6px] border-solid border-wanted-ink bg-parchment-dark ${
                isTarget && landed ? "animate-reel-glow" : ""
              }`}
              style={{ width: CARD_PX, height: CARD_PX }}
            >
              <img src={c.photoUrl} alt="" className="block size-full object-cover [filter:sepia(0.35)]" draggable={false} />
            </div>
          );
        })}
      </div>
    </div>
  );
};
