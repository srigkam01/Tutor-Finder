import { Router, type IRouter } from "express";
import { desc, eq, inArray } from "drizzle-orm";
import { db, reviewsTable, tutorsTable } from "@workspace/db";
import {
  ListReviewsForModerationQueryParams,
  ModerateReviewBody,
  ModerateReviewParams,
} from "@workspace/api-zod";
import { requireAdmin } from "../middlewares/auth";

const router: IRouter = Router();

router.get("/admin/reviews", requireAdmin, async (req, res) => {
  const { status } = ListReviewsForModerationQueryParams.parse(req.query);
  const filter = status ?? "flagged";

  const baseQuery = db
    .select({
      r: reviewsTable,
      tutorName: tutorsTable.name,
    })
    .from(reviewsTable)
    .innerJoin(tutorsTable, eq(tutorsTable.id, reviewsTable.tutorId))
    .orderBy(desc(reviewsTable.createdAt));

  const rows = await (filter === "all"
    ? baseQuery
    : baseQuery.where(
        filter === "pending"
          ? eq(reviewsTable.status, "pending")
          : inArray(reviewsTable.status, ["flagged"]),
      ));

  res.json(
    rows.map(({ r, tutorName }) => ({
      id: r.id,
      tutorId: r.tutorId,
      tutorName,
      reviewerName: r.reviewerName,
      reviewerType: r.reviewerType,
      rating: r.rating,
      comment: r.comment,
      trustTier: r.trustTier,
      status: r.status,
      flaggedReason: r.flaggedReason ?? null,
      ipAddress: r.ipAddress ?? null,
      createdAt: r.createdAt.toISOString(),
    })),
  );
});

router.post("/admin/reviews/:reviewId/decide", requireAdmin, async (req, res) => {
  const { reviewId } = ModerateReviewParams.parse(req.params);
  const body = ModerateReviewBody.parse(req.body);

  const newStatus = body.decision === "approve" ? "approved" : "rejected";
  const result = await db
    .update(reviewsTable)
    .set({
      status: newStatus,
      moderatedAt: new Date(),
      moderatedBy: req.user!.id,
      flaggedReason: body.reason ?? null,
    })
    .where(eq(reviewsTable.id, reviewId))
    .returning({ id: reviewsTable.id });

  if (result.length === 0) {
    res.status(404).json({ error: "Review not found" });
    return;
  }

  res.json({ ok: true });
});

export default router;
