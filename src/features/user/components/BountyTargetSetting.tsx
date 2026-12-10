/**
 * Bounty Target Setting (phone)
 * The "let people put a bounty on me" switch in profile settings. Off drops
 * the user from the Bounty kiosk reel; hunts already open can still be
 * finished (they can just not scan).
 */

import React, { useEffect, useState } from "react";
import { bountyService } from "@/features/games/bounty/services/bountyService";

export const BountyTargetSetting: React.FC = () => {
  // null while loading
  const [wanted, setWanted] = useState<boolean | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    bountyService.getMyStats().then(
      (s) => !cancelled && setWanted(!s.optOut),
      () => !cancelled && setError("could not load this setting"),
    );
    return () => {
      cancelled = true;
    };
  }, []);

  const toggle = async () => {
    if (wanted === null) return;
    const next = !wanted;
    setSaving(true);
    setError(null);
    try {
      await bountyService.setOptOut(!next);
      setWanted(next);
    } catch {
      setError("could not save. try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mb-2 flex flex-col gap-1 border-0 border-b border-solid border-ink/12 pb-3">
      <label className="flex cursor-pointer items-center justify-between gap-3 font-jersey text-[17px] tracking-[1px] text-ink lowercase">
        <span>let people put a bounty on me</span>
        <input
          type="checkbox"
          role="switch"
          className="peer sr-only"
          checked={wanted ?? false}
          disabled={wanted === null || saving}
          onChange={toggle}
        />
        <span
          aria-hidden="true"
          className="relative h-7 w-12 shrink-0 rounded-full bg-ink/20 transition-colors peer-checked:bg-wanted-red peer-disabled:opacity-50 after:absolute after:top-1 after:left-1 after:size-5 after:rounded-full after:bg-white after:transition-transform peer-checked:after:translate-x-5"
        />
      </label>
      <span className="font-jersey text-[14px] tracking-[1px] text-ink-muted lowercase">
        {wanted === false
          ? "you're off the bounty board. hunts already open can still be finished."
          : "you can show up on the bounty game's wanted posters."}
      </span>
      {error && <span className="font-jersey text-[14px] text-error">{error}</span>}
    </div>
  );
};
