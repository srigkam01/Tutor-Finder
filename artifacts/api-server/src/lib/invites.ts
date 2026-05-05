import { randomBytes, timingSafeEqual } from "node:crypto";
import { and, eq, gt, isNull } from "drizzle-orm";
import { db, tutorInvitesTable, type TutorInviteRow } from "@workspace/db";

/**
 * Generate a cryptographically random opaque token. 32 bytes = 64 hex chars.
 * Tokens are stored verbatim — they are random secrets, not user input — so we
 * use timingSafeEqual on lookup to keep matching constant-time even though
 * we also use a SQL equality predicate (defense in depth).
 */
export function generateInviteToken(): string {
  return randomBytes(32).toString("hex");
}

export type InviteValidity =
  | { ok: true; invite: TutorInviteRow }
  | { ok: false; reason: "not_found" | "expired" | "revoked" | "redeemed" };

/**
 * Look up an invite by its token and check it's currently usable.
 * Read-only — does NOT mark as redeemed. Use redeemInvite() for that, inside
 * the same transaction as the tutor-creation insert.
 */
export async function lookupInvite(token: string): Promise<InviteValidity> {
  if (!token || typeof token !== "string" || token.length < 16) {
    return { ok: false, reason: "not_found" };
  }
  const rows = await db
    .select()
    .from(tutorInvitesTable)
    .where(eq(tutorInvitesTable.token, token))
    .limit(1);
  const row = rows[0];
  if (!row) return { ok: false, reason: "not_found" };

  // Constant-time check (defense-in-depth on top of the SQL match).
  const a = Buffer.from(row.token);
  const b = Buffer.from(token);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return { ok: false, reason: "not_found" };
  }

  if (row.revokedAt) return { ok: false, reason: "revoked" };
  if (row.redeemedAt) return { ok: false, reason: "redeemed" };
  if (row.expiresAt.getTime() < Date.now()) {
    return { ok: false, reason: "expired" };
  }
  return { ok: true, invite: row };
}

/**
 * Atomically mark an invite as redeemed by `userId` for the freshly-created
 * `tutorId`. The conditional WHERE clause guarantees we never double-redeem
 * even under concurrent requests.
 *
 * Pass `tx` (a Drizzle transaction handle) when calling from inside an
 * existing transaction so the redemption rolls back together with the tutor
 * insert if anything later fails.
 */
export async function redeemInvite(
  inviteId: number,
  userId: number,
  tutorId: number,
  tx: { update: typeof db.update } = db,
): Promise<boolean> {
  const updated = await tx
    .update(tutorInvitesTable)
    .set({
      redeemedAt: new Date(),
      redeemedBy: userId,
      redeemedTutorId: tutorId,
    })
    .where(
      and(
        eq(tutorInvitesTable.id, inviteId),
        isNull(tutorInvitesTable.redeemedAt),
        isNull(tutorInvitesTable.revokedAt),
        // Don't allow redeeming a token that expired between lookup and redeem.
        gt(tutorInvitesTable.expiresAt, new Date()),
      ),
    )
    .returning({ id: tutorInvitesTable.id });
  return updated.length === 1;
}

/**
 * Compute the human-readable status for the admin invite list.
 */
export function inviteStatus(
  row: TutorInviteRow,
): "active" | "redeemed" | "revoked" | "expired" {
  if (row.redeemedAt) return "redeemed";
  if (row.revokedAt) return "revoked";
  if (row.expiresAt.getTime() < Date.now()) return "expired";
  return "active";
}
