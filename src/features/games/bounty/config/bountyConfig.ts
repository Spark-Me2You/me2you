/** Tunables for the Bounty kiosk game. */
export const BOUNTY_CONFIG = {
  /** How long the reel spins before landing on the target. */
  SPIN_MS: 4200,
  /** Faces on the reel, ending with the target. */
  REEL_LENGTH: 36,
  /** Pause on the landed face before the wanted poster slams in. */
  LAND_PAUSE_MS: 700,
  /** How long "bounty accepted" stays up before returning to the intro. */
  ACCEPTED_MS: 6000,
  /** Need at least this many people with photos to play. */
  MIN_POOL: 2,
} as const;

/**
 * Bounty price by number of paid catches (index 0 = never caught; the last
 * step repeats). The server is the source of truth: keep this in sync with
 * bounty_price() in supabase/migrations/035_bounty_rewards.sql.
 */
export const BOUNTY_PRICE_LADDER = [50, 100, 250, 500, 1000, 2500] as const;

/** The top of the ladder: the poster reads "most wanted". */
export const MOST_WANTED_PRICE = BOUNTY_PRICE_LADDER[BOUNTY_PRICE_LADDER.length - 1];

/**
 * Bounty bucks needed to win a prize from Spark (once per person). The server
 * is the source of truth: keep in sync with bounty_prize_goal() in
 * supabase/migrations/035_bounty_rewards.sql.
 */
export const BOUNTY_PRIZE_GOAL = 2500;

/** "$1,000" */
export function formatBucks(amount: number): string {
  return `$${amount.toLocaleString("en-US")}`;
}
