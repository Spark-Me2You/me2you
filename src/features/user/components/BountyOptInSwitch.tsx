/**
 * Bounty Opt-In Switch (phone)
 * "put me on wanted posters" for the edit-profile form. Controlled: the form
 * saves it with everything else.
 */

import React from "react";

interface Props {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}

export const BountyOptInSwitch: React.FC<Props> = ({ checked, onChange, disabled = false }) => (
  <div className="flex flex-col gap-1">
    <label className="flex cursor-pointer items-center justify-between gap-3 font-jersey text-[20px] tracking-[1px] text-ink-soft lowercase">
      <span>put me on wanted posters</span>
      <input
        type="checkbox"
        role="switch"
        className="peer sr-only"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span
        aria-hidden="true"
        className="relative h-7 w-12 shrink-0 rounded-full bg-ink/20 transition-colors peer-checked:bg-wanted-red peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-wanted-red peer-disabled:opacity-50 after:absolute after:top-1 after:left-1 after:size-5 after:rounded-full after:bg-white after:transition-transform peer-checked:after:translate-x-5"
      />
    </label>
    <span className="font-jersey text-[14px] text-ink-muted">
      {checked
        ? "you can show up in the bounty game. when someone catches you, you both earn bounty bucks."
        : "you're off the bounty board. hunts already open can still be finished."}
    </span>
  </div>
);
