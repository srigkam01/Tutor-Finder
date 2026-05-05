import { Router, type IRouter } from "express";
import { and, desc, inArray, sql } from "drizzle-orm";
import {
  db,
  tutorsTable,
  tutorSubjectsTable,
  reviewsTable,
} from "@workspace/db";
import { verifiedApprovedPredicate } from "../lib/trust";

const router: IRouter = Router();

router.get("/meta/subjects", async (_req, res) => {
  const rows = await db
    .select({
      subject: tutorSubjectsTable.subject,
      tutorCount: sql<string>`COUNT(DISTINCT ${tutorSubjectsTable.tutorId})`,
    })
    .from(tutorSubjectsTable)
    .groupBy(tutorSubjectsTable.subject)
    .orderBy(desc(sql`COUNT(DISTINCT ${tutorSubjectsTable.tutorId})`));

  res.json(
    rows.map((r) => ({ subject: r.subject, tutorCount: Number(r.tutorCount) })),
  );
});

router.get("/meta/cities", async (_req, res) => {
  const rows = await db
    .select({
      city: tutorsTable.city,
      tutorCount: sql<string>`COUNT(*)`,
    })
    .from(tutorsTable)
    .groupBy(tutorsTable.city)
    .orderBy(desc(sql`COUNT(*)`));

  res.json(rows.map((r) => ({ city: r.city, tutorCount: Number(r.tutorCount) })));
});

router.get("/meta/stats", async (_req, res) => {
  const [tutorCountRow] = await db
    .select({ c: sql<string>`COUNT(*)` })
    .from(tutorsTable);
  const [subjectCountRow] = await db
    .select({ c: sql<string>`COUNT(DISTINCT ${tutorSubjectsTable.subject})` })
    .from(tutorSubjectsTable);
  const [cityCountRow] = await db
    .select({ c: sql<string>`COUNT(DISTINCT ${tutorsTable.city})` })
    .from(tutorsTable);
  // Verified-only count + average for the public stats
  const [reviewCountRow] = await db
    .select({
      c: sql<string>`COUNT(*)`,
      avg: sql<string>`COALESCE(AVG(${reviewsTable.rating}), 0)`,
    })
    .from(reviewsTable)
    .where(verifiedApprovedPredicate());

  res.json({
    tutorCount: Number(tutorCountRow?.c ?? 0),
    subjectCount: Number(subjectCountRow?.c ?? 0),
    cityCount: Number(cityCountRow?.c ?? 0),
    reviewCount: Number(reviewCountRow?.c ?? 0),
    averageRating: Number(reviewCountRow?.avg ?? 0),
  });
});

router.get("/meta/featured-tutors", async (_req, res) => {
  const rows = await db
    .select({
      id: tutorsTable.id,
      name: tutorsTable.name,
      headline: tutorsTable.headline,
      city: tutorsTable.city,
      area: tutorsTable.area,
      hourlyRate: tutorsTable.hourlyRate,
      photoUrl: tutorsTable.photoUrl,
      experienceYears: tutorsTable.experienceYears,
      lessonTypes: tutorsTable.lessonTypes,
    })
    .from(tutorsTable);

  const ids = rows.map((r) => r.id);
  if (ids.length === 0) {
    res.json([]);
    return;
  }

  const subjects = await db
    .select()
    .from(tutorSubjectsTable)
    .where(inArray(tutorSubjectsTable.tutorId, ids));
  const subjectsByTutor = new Map<number, string[]>();
  for (const s of subjects) {
    if (!subjectsByTutor.has(s.tutorId)) subjectsByTutor.set(s.tutorId, []);
    const list = subjectsByTutor.get(s.tutorId)!;
    if (!list.includes(s.subject)) list.push(s.subject);
  }

  const ratings = await db
    .select({
      tutorId: reviewsTable.tutorId,
      avg: sql<string>`COALESCE(AVG(${reviewsTable.rating}), 0)`,
      count: sql<string>`COUNT(*)`,
    })
    .from(reviewsTable)
    .where(and(inArray(reviewsTable.tutorId, ids), verifiedApprovedPredicate()))
    .groupBy(reviewsTable.tutorId);
  const byId = new Map<number, { avg: number; count: number }>();
  for (const r of ratings) {
    byId.set(r.tutorId, { avg: Number(r.avg), count: Number(r.count) });
  }

  const summaries = rows.map((r) => ({
    id: r.id,
    name: r.name,
    headline: r.headline,
    city: r.city,
    area: r.area,
    hourlyRate: Number(r.hourlyRate),
    photoUrl: r.photoUrl,
    experienceYears: r.experienceYears,
    lessonTypes: r.lessonTypes,
    subjects: subjectsByTutor.get(r.id) ?? [],
    averageRating: byId.get(r.id)?.avg ?? 0,
    reviewCount: byId.get(r.id)?.count ?? 0,
  }));

  summaries.sort(
    (a, b) =>
      b.averageRating - a.averageRating || b.reviewCount - a.reviewCount,
  );

  res.json(summaries.slice(0, 6));
});

router.get("/meta/recent-reviews", async (_req, res) => {
  // Verified-and-approved only on the public homepage feed
  const rows = await db
    .select({
      id: reviewsTable.id,
      tutorId: reviewsTable.tutorId,
      reviewerName: reviewsTable.reviewerName,
      reviewerType: reviewsTable.reviewerType,
      rating: reviewsTable.rating,
      comment: reviewsTable.comment,
      trustTier: reviewsTable.trustTier,
      createdAt: reviewsTable.createdAt,
      tutorName: tutorsTable.name,
      tutorPhotoUrl: tutorsTable.photoUrl,
    })
    .from(reviewsTable)
    .innerJoin(tutorsTable, sql`${tutorsTable.id} = ${reviewsTable.tutorId}`)
    .where(verifiedApprovedPredicate())
    .orderBy(desc(reviewsTable.createdAt))
    .limit(8);

  res.json(
    rows.map((r) => ({
      id: r.id,
      tutorId: r.tutorId,
      tutorName: r.tutorName,
      tutorPhotoUrl: r.tutorPhotoUrl,
      reviewerName: r.reviewerName,
      reviewerType: r.reviewerType,
      rating: r.rating,
      comment: r.comment,
      trustTier: r.trustTier,
      createdAt: r.createdAt.toISOString(),
    })),
  );
});

export default router;
