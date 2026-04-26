import { Router, type IRouter } from "express";
import { desc, eq } from "drizzle-orm";
import { db, reviewsTable, tutorsTable } from "@workspace/db";
import {
  CreateTutorReviewBody,
  CreateTutorReviewParams,
  ListTutorReviewsParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/tutors/:tutorId/reviews", async (req, res) => {
  const { tutorId } = ListTutorReviewsParams.parse(req.params);
  const rows = await db
    .select()
    .from(reviewsTable)
    .where(eq(reviewsTable.tutorId, tutorId))
    .orderBy(desc(reviewsTable.createdAt));

  res.json(
    rows.map((r) => ({
      id: r.id,
      tutorId: r.tutorId,
      reviewerName: r.reviewerName,
      reviewerType: r.reviewerType,
      rating: r.rating,
      comment: r.comment,
      createdAt: r.createdAt.toISOString(),
    })),
  );
});

router.post("/tutors/:tutorId/reviews", async (req, res) => {
  const { tutorId } = CreateTutorReviewParams.parse(req.params);
  const body = CreateTutorReviewBody.parse(req.body);

  const [tutor] = await db
    .select({ id: tutorsTable.id })
    .from(tutorsTable)
    .where(eq(tutorsTable.id, tutorId));
  if (!tutor) {
    res.status(404).json({ error: "Tutor not found" });
    return;
  }

  const [created] = await db
    .insert(reviewsTable)
    .values({
      tutorId,
      reviewerName: body.reviewerName,
      reviewerType: body.reviewerType,
      rating: body.rating,
      comment: body.comment,
    })
    .returning();

  res.status(201).json({
    id: created!.id,
    tutorId: created!.tutorId,
    reviewerName: created!.reviewerName,
    reviewerType: created!.reviewerType,
    rating: created!.rating,
    comment: created!.comment,
    createdAt: created!.createdAt.toISOString(),
  });
});

export default router;
