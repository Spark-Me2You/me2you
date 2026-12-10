/**
 * BountyOptInStep Component
 * Last sign-up step: shows the new user on a sample wanted poster, explains
 * the Bounty game, and asks whether they want to be a target. Nobody is on
 * the bounty board unless they say yes here or in edit profile.
 */

import React from 'react';
import nextButtonImg from '../../../assets/next_button.svg';
import pinkBackArrowImg from '../../../assets/pink_back_arrow.svg';
import { WantedPoster } from '@/features/games/bounty/components/WantedPoster';
import { BOUNTY_PRICE_LADDER } from '@/features/games/bounty/config/bountyConfig';
import { QUESTION_BANK } from '@/features/games/bounty/config/questionBank';

export interface BountyOptInStepProps {
  name: string;
  photoUrl: string | null;
  onSubmit: (optIn: boolean) => Promise<boolean>;
  isSubmitting: boolean;
  error: string | null;
  onClearError: () => void;
}

const CHOICE =
  'flex flex-1 cursor-pointer flex-col items-center gap-[6px] border-0 bg-transparent px-4 py-2 text-center disabled:cursor-not-allowed disabled:opacity-35';

export const BountyOptInStep: React.FC<BountyOptInStepProps> = ({
  name,
  photoUrl,
  onSubmit,
  isSubmitting,
  error,
  onClearError,
}) => {
  const choose = async (optIn: boolean) => {
    onClearError();
    await onSubmit(optIn);
  };

  return (
    <div className="flex min-h-dvh flex-col pt-[112px]">
      <div className="relative -mx-[10px] flex flex-col items-center rounded-[46px] bg-glass px-[26px] pt-[30px] pb-[44px] shadow-glass-card">
        {error && (
          <div className="mb-[14px] rounded-[10px] border border-solid border-[rgba(255,60,60,0.35)] bg-[rgba(255,60,60,0.12)] px-[14px] py-2 font-averia text-[14px] tracking-[0.5px] text-[#b00]">{error}</div>
        )}

        <div className="mb-5 w-full max-w-[260px] rotate-[-2deg]">
          <WantedPoster
            compact
            name={name || 'you'}
            photoUrl={photoUrl}
            reward={BOUNTY_PRICE_LADDER[0]}
            question={QUESTION_BANK[0].text}
          />
        </div>

        <div className="mx-0 mb-4 box-border w-full bg-[#1405e4] px-4 py-[14px]">
          <p className="m-0 text-center font-averia text-[20px] leading-[1.3] font-normal tracking-[2.5px] text-white">
            want to be on wanted posters in the bounty game?
          </p>
        </div>

        <p className="m-0 mb-5 text-center font-averia text-[16px] leading-[1.4] tracking-[1px] text-ink-soft">
          someone at the screen might get a poster with your face and a question for you. if they find you and you scan their code, you both earn bounty bucks and your bounty goes up. you can change this anytime in edit profile.
        </p>

        <div className="flex w-full max-w-[320px] items-start justify-between gap-4">
          <button type="button" className={CHOICE} onClick={() => choose(false)} disabled={isSubmitting}>
            <img src={pinkBackArrowImg} alt="" className="w-[64px] rotate-[5deg]" />
            <span className="font-averia text-[16px] tracking-[2px] text-ink">no thanks</span>
          </button>

          <button type="button" className={CHOICE} onClick={() => choose(true)} disabled={isSubmitting}>
            <img src={nextButtonImg} alt="" className="w-[64px] rotate-[5deg]" />
            <span className="font-averia text-[16px] tracking-[2px] text-ink">YES!</span>
          </button>
        </div>
      </div>
    </div>
  );
};
