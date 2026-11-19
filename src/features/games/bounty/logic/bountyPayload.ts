/** The claim payload for accepting a bounty; accept_bounty (033_bounties.sql) reads `data`. */

import type { ClaimPayload } from "@/features/claim/types";
import type { BountyQuestion } from "../config/questionBank";
import type { BountyCandidate } from "./pickTarget";

export function buildBountyPayload(target: BountyCandidate, question: BountyQuestion): ClaimPayload {
  return {
    version: "1.0",
    type: "bounty",
    display: {
      title: "Bounty accepted!",
      description: `Find ${target.name} and ask: "${question.text}"`,
      icon: "star",
    },
    data: {
      game_id: "bounty",
      target_id: target.id,
      question_id: question.id,
      question_text: question.text,
    },
  };
}
