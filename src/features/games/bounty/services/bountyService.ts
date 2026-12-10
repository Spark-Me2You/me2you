/**
 * Bounty Service
 * Phone-side reads and actions for bounties (033_bounties.sql). RLS returns
 * the caller's own bounties as hunter, plus caught bounties where they were
 * the target. Bounties are created by accept-bounty; catching and answering
 * go through SECURITY DEFINER functions that check auth.uid().
 */

import { supabase } from "@/core/supabase/client";
import { storageService } from "@/core/supabase/storage";
import { BOUNTY_PRIZE_GOAL } from "../config/bountyConfig";

/**
 * 035_bounty_rewards.sql's functions and the bounty.reward column aren't in
 * database.types.ts until that migration is applied and `npm run gen:types`
 * is re-run. Until then its RPCs go through this untyped handle; switch them
 * back to `supabase.rpc` after regenerating.
 */
const rpc035 = supabase as unknown as {
  rpc: (fn: string, args?: Record<string, unknown>) => PromiseLike<{ data: unknown; error: { message?: string } | null }>;
};

export type BountyStatus = "open" | "caught";

export interface Bounty {
  id: string;
  orgId: string;
  hunterId: string;
  targetId: string;
  hunterName: string;
  targetName: string;
  questionText: string;
  status: BountyStatus;
  answer: string | null;
  createdAt: string;
  caughtAt: string | null;
  /** The target's price when caught, split 50/50; null if the catch paid nothing. */
  reward: number | null;
}

interface RawBountyRow {
  id: string;
  org_id: string;
  hunter_id: string;
  target_id: string;
  hunter_name: string;
  target_name: string;
  question_text: string;
  status: BountyStatus;
  answer: string | null;
  created_at: string;
  caught_at: string | null;
  reward: number | null;
}

export type CatchResult =
  | {
      status: "caught" | "already_caught";
      hunterName: string;
      questionText: string;
      /** Each side's half of the reward; 0 when this pair already settled up. */
      payout: number;
      /** The target's price after this catch. */
      newPrice: number;
      /** Set when this catch took the target to the prize goal: their voucher code. */
      prizeCode: string | null;
    }
  | { status: "error"; error: string };

/** The caller's own bounty numbers, for the phone. */
export interface BountyStats {
  /** Whether they've agreed to be on wanted posters. */
  optIn: boolean;
  /** Their current price (what a hunter splits with them next). */
  price: number;
  timesCaught: number;
  /** Bounty bucks earned, as hunter and as target. */
  bucks: number;
  /** Bucks needed for the prize. */
  goal: number;
  /** Their prize voucher, once they've hit the goal. */
  prize: { code: string; status: "issued" | "redeemed" | "void" } | null;
}

const COLUMNS =
  "id, org_id, hunter_id, target_id, hunter_name, target_name, question_text, status, answer, created_at, caught_at, reward";

function toBounty(row: RawBountyRow): Bounty {
  return {
    id: row.id,
    orgId: row.org_id,
    hunterId: row.hunter_id,
    targetId: row.target_id,
    hunterName: row.hunter_name,
    targetName: row.target_name,
    questionText: row.question_text,
    status: row.status,
    answer: row.answer,
    createdAt: row.created_at,
    caughtAt: row.caught_at,
    reward: row.reward ?? null,
  };
}

/** Pulls `error` out of a { status: 'error', error } RPC result. */
function rpcError(data: unknown): string | null {
  const d = data as { status?: string; error?: string } | null;
  return d?.status === "error" ? d.error ?? "Something went wrong" : null;
}

export const bountyService = {
  /** Every bounty the caller can see (as hunter, or caught as target), newest first. */
  listVisible: async (): Promise<Bounty[]> => {
    const { data, error } = await supabase
      .from("bounty")
      .select(COLUMNS)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("[bountyService] list error:", error);
      throw new Error(error.message || "Failed to load bounties");
    }
    return (data as unknown as RawBountyRow[]).map(toBounty);
  },

  /** The target's photo for a wanted card, or null if there isn't one we can show. */
  getTargetPhotoUrl: async (targetId: string, orgId: string): Promise<string | null> => {
    const { data, error } = await supabase
      .from("gesture_image")
      .select("storage_path")
      .eq("owner_id", targetId)
      .eq("org_id", orgId)
      .eq("is_public", true)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error || !data?.storage_path) return null;
    try {
      return await storageService.getPhotoUrl(data.storage_path);
    } catch {
      return null;
    }
  },

  /** Called by the target after scanning the hunter's catch code. */
  catchBounty: async (bountyId: string): Promise<CatchResult> => {
    const { data, error } = await rpc035.rpc("catch_bounty", { p_bounty_id: bountyId });
    if (error) {
      console.error("[bountyService] catch error:", error);
      return { status: "error", error: error.message || "Could not catch this bounty" };
    }
    const message = rpcError(data);
    if (message) return { status: "error", error: message };

    const d = data as {
      status: "caught" | "already_caught";
      hunter_name: string;
      question_text: string;
      payout?: number | null;
      new_price?: number | null;
      prize_code?: string | null;
    };
    return {
      status: d.status,
      hunterName: d.hunter_name,
      questionText: d.question_text,
      payout: d.payout ?? 0,
      newPrice: d.new_price ?? 0,
      prizeCode: d.prize_code ?? null,
    };
  },

  /** The caller's price, catches, bucks and opt-in setting. */
  getMyStats: async (): Promise<BountyStats> => {
    const { data, error } = await rpc035.rpc("my_bounty_stats");
    if (error) {
      console.error("[bountyService] stats error:", error);
      throw new Error(error.message || "Failed to load bounty stats");
    }
    const d = (data ?? {}) as {
      opt_in?: boolean;
      price?: number;
      times_caught?: number;
      bucks?: number;
      goal?: number;
      prize?: BountyStats["prize"];
    };
    return {
      optIn: d.opt_in ?? false,
      price: d.price ?? 0,
      timesCaught: d.times_caught ?? 0,
      bucks: d.bucks ?? 0,
      goal: d.goal ?? BOUNTY_PRIZE_GOAL,
      prize: d.prize ?? null,
    };
  },

  /** Opts the caller in to (or out of) being a bounty target. */
  setOptIn: async (optIn: boolean): Promise<void> => {
    const { error } = await rpc035.rpc("set_bounty_opt_in", { p_opt_in: optIn });
    if (error) {
      console.error("[bountyService] opt-in error:", error);
      throw new Error(error.message || "Could not save the setting");
    }
  },

  /**
   * What each of the caller's open hunts would pay each side if caught now
   * (0 when that pair was already paid), by bounty id.
   */
  getOpenPayouts: async (): Promise<Map<string, number>> => {
    const { data, error } = await rpc035.rpc("my_open_bounty_payouts");
    if (error) {
      console.error("[bountyService] payouts error:", error);
      throw new Error(error.message || "Failed to load rewards");
    }
    const rows = (data ?? []) as { bounty_id: string; payout: number }[];
    return new Map(rows.map((r) => [r.bounty_id, r.payout]));
  },

  /**
   * Kiosk: everyone who can be put on a poster, with their price. Only
   * opted-in people are in the map.
   */
  getBoard: async (): Promise<Map<string, number>> => {
    const { data, error } = await rpc035.rpc("get_bounty_board");
    if (error) {
      console.error("[bountyService] board error:", error);
      throw new Error(error.message || "Failed to load the bounty board");
    }
    const rows = (data ?? []) as { user_id: string; price: number }[];
    return new Map(rows.map((r) => [r.user_id, r.price]));
  },

  /** Called by the hunter once caught. Throws with a friendly message on failure. */
  recordAnswer: async (bountyId: string, answer: string): Promise<void> => {
    const { data, error } = await supabase.rpc("record_bounty_answer", {
      p_bounty_id: bountyId,
      p_answer: answer,
    });
    if (error) {
      console.error("[bountyService] answer error:", error);
      throw new Error(error.message || "Could not save the answer");
    }
    const message = rpcError(data);
    if (message) throw new Error(message);
  },

  /** Calls `onChange` whenever one of the caller's hunts changes (e.g. gets caught). */
  subscribeToHunts: (userId: string, onChange: () => void): (() => void) => {
    const channel = supabase
      .channel(`bounties-${userId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "bounty", filter: `hunter_id=eq.${userId}` },
        onChange,
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  },
};

/** The QR on the hunter's phone that the target scans. */
export function catchUrl(bountyId: string, origin: string = window.location.origin): string {
  return `${origin}/user/bounties/catch/${bountyId}`;
}

export const CATCH_URL_PATTERN = /\/user\/bounties\/catch\/([0-9a-f-]{36})(?:[?#].*)?$/;
