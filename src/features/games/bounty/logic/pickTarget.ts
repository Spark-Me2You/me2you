/**
 * Pure helpers for choosing the wanted person and the question, and building
 * the face reel that lands on them.
 */

import type { HubUserData } from "@/features/hub/services/hubService";
import type { BountyQuestion } from "../config/questionBank";

export interface BountyCandidate {
  id: string;
  name: string;
  photoUrl: string;
  accessory: HubUserData["user"]["accessory"];
  /** Their bounty price, shown on the poster. */
  price: number;
}

type Random = () => number;

/**
 * People who can be on a wanted poster: anyone with a profile photo who is on
 * the bounty board (`board` maps user id to price; only opted-in people are in it).
 */
export function toCandidates(users: HubUserData[], board: ReadonlyMap<string, number>): BountyCandidate[] {
  return users
    .filter((u) => !!u.profileImageUrl && board.has(u.user.id))
    .map((u) => ({
      id: u.user.id,
      name: u.user.name,
      photoUrl: u.profileImageUrl as string,
      accessory: u.user.accessory,
      price: board.get(u.user.id) as number,
    }));
}

export function pickRandom<T>(items: readonly T[], random: Random = Math.random): T {
  if (items.length === 0) throw new Error("Cannot pick from an empty list");
  return items[Math.min(items.length - 1, Math.floor(random() * items.length))];
}

/**
 * Picks the target, avoiding the previous one when there's a choice so
 * "spin again" always shows someone new.
 */
export function pickTarget(
  pool: readonly BountyCandidate[],
  previousId: string | null = null,
  random: Random = Math.random,
): BountyCandidate {
  const choices = pool.length > 1 ? pool.filter((c) => c.id !== previousId) : pool;
  return pickRandom(choices, random);
}

export function pickQuestion(
  bank: readonly BountyQuestion[],
  previousId: string | null = null,
  random: Random = Math.random,
): BountyQuestion {
  const choices = bank.length > 1 ? bank.filter((q) => q.id !== previousId) : bank;
  return pickRandom(choices, random);
}

/**
 * A strip of `length` faces that ends on `target`. Faces cycle through a
 * shuffled pool and never repeat back to back, so the reel reads as a blur of
 * different people.
 */
export function buildReel(
  pool: readonly BountyCandidate[],
  target: BountyCandidate,
  length: number,
  random: Random = Math.random,
): BountyCandidate[] {
  if (length < 1) return [];
  const shuffled = [...pool];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  const reel: BountyCandidate[] = [];
  for (let i = 0; i < length - 1; i++) {
    reel.push(shuffled[i % shuffled.length]);
  }
  reel.push(target);

  // Fix a back-to-back repeat of the target just before it lands.
  if (pool.length > 1 && reel.length > 1 && reel[reel.length - 2].id === target.id) {
    const swap = shuffled.find((c) => c.id !== target.id);
    if (swap) reel[reel.length - 2] = swap;
  }
  return reel;
}
