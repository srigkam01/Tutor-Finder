import { sql, type SQL } from "drizzle-orm";
import { reviewsTable } from "@workspace/db";

/** Days between first contact and being able to review. */
export const REVIEW_COOLDOWN_DAYS = 5;
export const REVIEW_COOLDOWN_MS = REVIEW_COOLDOWN_DAYS * 24 * 60 * 60 * 1000;

/** Trust tiers that count toward the public star average. */
export const VERIFIED_TIERS = ["booking", "id", "school"] as const;

/**
 * SQL predicate selecting reviews that should:
 *   - count toward the public average rating, and
 *   - appear in the homepage "recent reviews" feed.
 *
 * = approved AND author had at least booking-tier trust.
 */
export function verifiedApprovedPredicate(): SQL {
  return sql`${reviewsTable.status} = 'approved' AND ${reviewsTable.trustTier} IN ('booking','id','school')`;
}

/** SQL predicate for any approved review (all trust tiers). */
export function approvedPredicate(): SQL {
  return sql`${reviewsTable.status} = 'approved'`;
}
