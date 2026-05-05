import { Router, type IRouter } from "express";
import { desc, eq } from "drizzle-orm";
import {
  db,
  tutorVerificationsTable,
  tutorsTable,
} from "@workspace/db";
import {
  SubmitTutorVerificationBody,
  SubmitTutorVerificationParams,
  DecideTutorVerificationBody,
  DecideTutorVerificationParams,
  ListTutorVerificationsForModerationQueryParams,
  DecideTutorVerificationStatusBody,
  DecideTutorVerificationStatusParams,
} from "@workspace/api-zod";
import { requireAdmin, requireAuth } from "../middlewares/auth";

const router: IRouter = Router();

function serializeVerification(
  v: typeof tutorVerificationsTable.$inferSelect,
) {
  return {
    id: v.id,
    tutorId: v.tutorId,
    kind: v.kind,
    provider: v.provider,
    objectPath: v.objectPath ?? null,
    fileName: v.fileName ?? null,
    note: v.note ?? null,
    status: v.status,
    decisionNote: v.decisionNote ?? null,
    reviewedAt: v.reviewedAt ? v.reviewedAt.toISOString() : null,
    createdAt: v.createdAt.toISOString(),
  };
}

router.post(
  "/tutors/:tutorId/verifications",
  requireAuth,
  async (req, res) => {
    const { tutorId } = SubmitTutorVerificationParams.parse(req.params);
    const body = SubmitTutorVerificationBody.parse(req.body);

    const [tutor] = await db
      .select({ id: tutorsTable.id, ownerUserId: tutorsTable.ownerUserId })
      .from(tutorsTable)
      .where(eq(tutorsTable.id, tutorId))
      .limit(1);
    if (!tutor) {
      res.status(404).json({ error: "Tutor not found" });
      return;
    }
    // Only the owning user — or an admin — can submit verifications for this profile.
    const isOwner = tutor.ownerUserId === req.user!.id;
    const isAdmin = req.user!.role === "admin";
    if (!isOwner && !isAdmin) {
      res
        .status(403)
        .json({ error: "Only the tutor owner can submit verifications" });
      return;
    }

    if (body.provider === "upload" && !body.objectPath) {
      res.status(400).json({
        error: "objectPath is required when provider='upload'",
        code: "OBJECT_PATH_REQUIRED",
      });
      return;
    }

    // Defense-in-depth: if a path is supplied, make sure no other verification
    // row has already claimed it. The DB also has a partial unique index on
    // object_path, but this gives a clean error code for the client instead
    // of a raw 23505 unique-violation. Critically this stops a malicious
    // tutor from claiming someone else's uploaded objectPath as their own.
    if (body.objectPath) {
      const [claimed] = await db
        .select({ id: tutorVerificationsTable.id })
        .from(tutorVerificationsTable)
        .where(eq(tutorVerificationsTable.objectPath, body.objectPath))
        .limit(1);
      if (claimed) {
        res.status(409).json({
          error: "This object path is already claimed by another verification",
          code: "OBJECT_PATH_ALREADY_CLAIMED",
        });
        return;
      }
    }

    try {
      const [created] = await db
        .insert(tutorVerificationsTable)
        .values({
          tutorId,
          kind: body.kind,
          provider: body.provider,
          objectPath: body.objectPath ?? null,
          fileName: body.fileName ?? null,
          note: body.note ?? null,
          status: "pending",
        })
        .returning();

      res.status(201).json(serializeVerification(created!));
    } catch (err: unknown) {
      // Race-safe: if two requests claim the same path concurrently, the DB
      // unique index will reject the second one with code 23505.
      if (
        typeof err === "object" &&
        err !== null &&
        "code" in err &&
        (err as { code?: string }).code === "23505"
      ) {
        res.status(409).json({
          error: "This object path is already claimed by another verification",
          code: "OBJECT_PATH_ALREADY_CLAIMED",
        });
        return;
      }
      throw err;
    }
  },
);

router.get(
  "/admin/tutor-verifications",
  requireAdmin,
  async (req, res) => {
    const { status } = ListTutorVerificationsForModerationQueryParams.parse(
      req.query,
    );
    const filter = status ?? "pending";

    const baseQuery = db
      .select({
        v: tutorVerificationsTable,
        tutorName: tutorsTable.name,
        tutorCity: tutorsTable.city,
        tutorVerificationStatus: tutorsTable.verificationStatus,
      })
      .from(tutorVerificationsTable)
      .innerJoin(
        tutorsTable,
        eq(tutorsTable.id, tutorVerificationsTable.tutorId),
      )
      .orderBy(desc(tutorVerificationsTable.createdAt));

    const rows = await (filter === "all"
      ? baseQuery
      : baseQuery.where(eq(tutorVerificationsTable.status, filter)));

    res.json(
      rows.map(({ v, tutorName, tutorCity, tutorVerificationStatus }) => ({
        ...serializeVerification(v),
        tutorName,
        tutorCity,
        tutorVerificationStatus,
      })),
    );
  },
);

router.post(
  "/admin/tutor-verifications/:verificationId/decide",
  requireAdmin,
  async (req, res) => {
    const { verificationId } = DecideTutorVerificationParams.parse(req.params);
    const body = DecideTutorVerificationBody.parse(req.body);

    const [existing] = await db
      .select()
      .from(tutorVerificationsTable)
      .where(eq(tutorVerificationsTable.id, verificationId))
      .limit(1);
    if (!existing) {
      res.status(404).json({ error: "Verification not found" });
      return;
    }

    await db.transaction(async (tx) => {
      await tx
        .update(tutorVerificationsTable)
        .set({
          status: body.decision,
          decisionNote: body.decisionNote ?? null,
          reviewedAt: new Date(),
          reviewedBy: req.user!.id,
        })
        .where(eq(tutorVerificationsTable.id, verificationId));

      // Approving auto-flips a still-pending tutor profile to "verified".
      // We do NOT auto-flip on rejection — admin can do that explicitly via
      // /admin/tutors/:id/decide so a single rejected doc doesn't kill a
      // profile that has other approved docs.
      if (body.decision === "approved") {
        const [tutor] = await tx
          .select({
            id: tutorsTable.id,
            verificationStatus: tutorsTable.verificationStatus,
          })
          .from(tutorsTable)
          .where(eq(tutorsTable.id, existing.tutorId))
          .limit(1);
        if (tutor && tutor.verificationStatus === "pending") {
          await tx
            .update(tutorsTable)
            .set({
              verificationStatus: "verified",
              verifiedAt: new Date(),
              verifiedBy: req.user!.id,
              rejectionReason: null,
            })
            .where(eq(tutorsTable.id, tutor.id));
        }
      }
    });

    res.json({ ok: true });
  },
);

router.post(
  "/admin/tutors/:tutorId/decide",
  requireAdmin,
  async (req, res) => {
    const { tutorId } = DecideTutorVerificationStatusParams.parse(req.params);
    const body = DecideTutorVerificationStatusBody.parse(req.body);

    const [existing] = await db
      .select({ id: tutorsTable.id })
      .from(tutorsTable)
      .where(eq(tutorsTable.id, tutorId))
      .limit(1);
    if (!existing) {
      res.status(404).json({ error: "Tutor not found" });
      return;
    }

    await db
      .update(tutorsTable)
      .set({
        verificationStatus: body.status,
        verifiedAt: body.status === "verified" ? new Date() : null,
        verifiedBy: req.user!.id,
        rejectionReason: body.rejectionReason ?? null,
      })
      .where(eq(tutorsTable.id, tutorId));

    res.json({ ok: true });
  },
);

export default router;
