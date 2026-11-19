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
