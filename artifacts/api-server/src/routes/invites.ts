import { Router, type IRouter } from "express";
import { desc, eq } from "drizzle-orm";
import { db, tutorInvitesTable } from "@workspace/db";
import {
  CreateInviteBody,
  RevokeInviteParams,
  LookupInviteParams,
} from "@workspace/api-zod";
import { requireAdmin } from "../middlewares/auth";
import {
  generateInviteToken,
  inviteStatus,
  lookupInvite,
} from "../lib/invites";

const router: IRouter = Router();

function originBase(req: import("express").Request): string {
  // Build a public URL prefix the admin can paste — falls back to the request host.
  const proto = (req.headers["x-forwarded-proto"] as string)?.split(",")[0] ?? req.protocol;
  return `${proto}://${req.get("host")}`;
}

router.get("/admin/invites", requireAdmin, async (_req, res) => {
  const rows = await db
    .select()
    .from(tutorInvitesTable)
    .orderBy(desc(tutorInvitesTable.createdAt));

  res.json(
    rows.map((r) => ({
      id: r.id,
      createdBy: r.createdBy,
      notes: r.notes ?? null,
      intendedFor: r.intendedFor ?? null,
      expiresAt: r.expiresAt.toISOString(),
      redeemedBy: r.redeemedBy ?? null,
      redeemedAt: r.redeemedAt ? r.redeemedAt.toISOString() : null,
      redeemedTutorId: r.redeemedTutorId ?? null,
      revokedAt: r.revokedAt ? r.revokedAt.toISOString() : null,
      createdAt: r.createdAt.toISOString(),
      status: inviteStatus(r),
    })),
  );
});

router.post("/admin/invites", requireAdmin, async (req, res) => {
  const body = CreateInviteBody.parse(req.body);
  const ttlDays = body.ttlDays ?? 14;
  const expiresAt = new Date(Date.now() + ttlDays * 24 * 60 * 60 * 1000);
  const token = generateInviteToken();

  const [created] = await db
    .insert(tutorInvitesTable)
    .values({
      token,
      createdBy: req.user!.id,
      notes: body.notes ?? null,
      intendedFor: body.intendedFor ?? null,
      expiresAt,
    })
    .returning();

  const row = created!;
  res.status(201).json({
    id: row.id,
    createdBy: row.createdBy,
    notes: row.notes ?? null,
    intendedFor: row.intendedFor ?? null,
    expiresAt: row.expiresAt.toISOString(),
    redeemedBy: null,
    redeemedAt: null,
    redeemedTutorId: null,
    revokedAt: null,
    createdAt: row.createdAt.toISOString(),
    status: inviteStatus(row),
    token: row.token,
    inviteUrl: `${originBase(req)}/register?token=${encodeURIComponent(row.token)}`,
  });
});

router.post(
  "/admin/invites/:inviteId/revoke",
  requireAdmin,
  async (req, res) => {
    const { inviteId } = RevokeInviteParams.parse(req.params);
    const [existing] = await db
      .select()
      .from(tutorInvitesTable)
      .where(eq(tutorInvitesTable.id, inviteId))
      .limit(1);
    if (!existing) {
      res.status(404).json({ error: "Invite not found" });
      return;
    }
    if (existing.redeemedAt) {
      res
        .status(409)
        .json({ error: "Invite has already been redeemed", code: "ALREADY_REDEEMED" });
      return;
    }
    if (existing.revokedAt) {
      res
        .status(409)
        .json({ error: "Invite is already revoked", code: "ALREADY_REVOKED" });
      return;
    }
    await db
      .update(tutorInvitesTable)
      .set({ revokedAt: new Date(), revokedBy: req.user!.id })
      .where(eq(tutorInvitesTable.id, inviteId));
    res.json({ ok: true });
  },
);

/**
 * Public-but-token-gated lookup — used by the /register landing page so it can
 * confirm the pasted token is real before asking the user to sign in. Never
 * leaks any extra metadata; never echoes the token back.
 */
router.get("/invites/:token", async (req, res) => {
  const { token } = LookupInviteParams.parse(req.params);
  const result = await lookupInvite(token);
  if (!result.ok) {
    if (result.reason === "not_found") {
      res.status(404).json({ error: "Invite not found", code: "INVITE_NOT_FOUND" });
      return;
    }
    res.status(410).json({
      error:
        result.reason === "expired"
          ? "Invite has expired"
          : result.reason === "revoked"
            ? "Invite has been revoked"
            : "Invite has already been redeemed",
      code: `INVITE_${result.reason.toUpperCase()}`,
    });
    return;
  }
  res.json({
    valid: true,
    expiresAt: result.invite.expiresAt.toISOString(),
    intendedFor: result.invite.intendedFor ?? null,
  });
});

export default router;
