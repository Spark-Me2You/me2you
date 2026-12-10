import React from "react";

interface ExitButtonProps {
  onClick: () => void;
}

/**
 * The kiosk's only way back: same label, size and top-left spot on every
 * screen, so there are deliberately no variants.
 */
export const ExitButton: React.FC<ExitButtonProps> = ({ onClick }) => (
  <button
    type="button"
    className="absolute top-4 left-4 z-100 flex h-[81px] w-[183px] cursor-pointer items-center justify-center rounded-btn border border-sky bg-action-exit font-averia text-[28px] font-bold tracking-[0.1em] text-white shadow-drop"
    onClick={onClick}
  >
    exit
  </button>
);
