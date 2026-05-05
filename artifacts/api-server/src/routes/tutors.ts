import { Router, type IRouter, type Request } from "express";
import { and, asc, eq, ilike, inArray, lte, sql } from "drizzle-orm";
import {
  db,
  tutorsTable,
  tutorSubjectsTable,
  tutorAvailabilityTable,
  reviewsTable,
} from "@workspace/db";
import {
  CreateTutorBody,
  GetTutorParams,
  ListTutorsQueryParams,
} from "@workspace/api-zod";
import { verifiedApprovedPredicate } from "../lib/trust";

const router: IRouter = Router();

type TutorRowSummary = {
  id: number;
  name: string;
  headline: string;
  city: string;
  area: string;
  hourlyRate: string;
  photoUrl: string;
  experienceYears: number;
  lessonTypes: string[];
};

async function buildSummaries(rows: TutorRowSummary[]) {
  if (rows.length === 0) return [];
  const ids = rows.map((r) => r.id);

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

  // Verified-only averages: only booking+ tier approved reviews count
  const ratingRows = await db
    .select({
      tutorId: reviewsTable.tutorId,
      avg: sql<string>`COALESCE(AVG(${reviewsTable.rating}), 0)`,
      count: sql<string>`COUNT(*)`,
    })
    .from(reviewsTable)
    .where(and(inArray(reviewsTable.tutorId, ids), verifiedApprovedPredicate()))
    .groupBy(reviewsTable.tutorId);

  const ratingByTutor = new Map<number, { avg: number; count: number }>();
  for (const r of ratingRows) {
    ratingByTutor.set(r.tutorId, {
      avg: Number(r.avg),
      count: Number(r.count),
    });
  }

  return rows.map((r) => ({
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
    averageRating: ratingByTutor.get(r.id)?.avg ?? 0,
    reviewCount: ratingByTutor.get(r.id)?.count ?? 0,
  }));
}

router.get("/tutors", async (req: Request, res) => {
  const params = ListTutorsQueryParams.parse(req.query);

  const whereClauses = [];
  if (params.q) {
    whereClauses.push(
      sql`(${tutorsTable.name} ILIKE ${"%" + params.q + "%"} OR ${tutorsTable.headline} ILIKE ${"%" + params.q + "%"} OR ${tutorsTable.bio} ILIKE ${"%" + params.q + "%"} OR ${tutorsTable.qualifications} ILIKE ${"%" + params.q + "%"})`,
    );
  }
  if (params.city) {
    whereClauses.push(ilike(tutorsTable.city, params.city));
  }
  if (params.lessonType) {
    whereClauses.push(
      sql`${params.lessonType} = ANY(${tutorsTable.lessonTypes})`,
    );
  }
  if (typeof params.maxRate === "number") {
    whereClauses.push(lte(tutorsTable.hourlyRate, String(params.maxRate)));
  }
  if (params.subject) {
    whereClauses.push(
      sql`EXISTS (SELECT 1 FROM ${tutorSubjectsTable} ts WHERE ts.tutor_id = ${tutorsTable.id} AND ts.subject ILIKE ${params.subject})`,
    );
  }

  const baseRows = await db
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
      createdAt: tutorsTable.createdAt,
    })
    .from(tutorsTable)
    .where(whereClauses.length ? and(...whereClauses) : undefined);

  let summaries = await buildSummaries(baseRows);

  const sort = params.sort ?? "top_rated";
  if (sort === "top_rated") {
    summaries.sort(
      (a, b) =>
        b.averageRating - a.averageRating || b.reviewCount - a.reviewCount,
    );
  } else if (sort === "lowest_price") {
    summaries.sort((a, b) => a.hourlyRate - b.hourlyRate);
  } else if (sort === "most_reviewed") {
    summaries.sort((a, b) => b.reviewCount - a.reviewCount);
  } else if (sort === "newest") {
    const createdAtById = new Map(
      baseRows.map((r) => [r.id, r.createdAt.getTime()]),
    );
    summaries.sort(
      (a, b) => (createdAtById.get(b.id) ?? 0) - (createdAtById.get(a.id) ?? 0),
    );
  }

  res.json(summaries);
});

router.post("/tutors", async (req, res) => {
  const body = CreateTutorBody.parse(req.body);

  const tutor = await db.transaction(async (tx) => {
    const inserted = await tx
      .insert(tutorsTable)
      .values({
        ownerUserId: req.user?.id ?? null,
        name: body.name,
        email: body.email,
        phone: body.phone,
        headline: body.headline,
        bio: body.bio,
        city: body.city,
        area: body.area,
        hourlyRate: String(body.hourlyRate),
        photoUrl:
          body.photoUrl ||
          `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(body.name)}`,
        experienceYears: body.experienceYears,
        qualifications: body.qualifications,
        lessonTypes: body.lessonTypes,
      })
      .returning();
    const created = inserted[0]!;

    if (body.subjects.length) {
      await tx.insert(tutorSubjectsTable).values(
        body.subjects.map((s) => ({
          tutorId: created.id,
          subject: s.subject,
          level: s.level,
        })),
      );
    }
    if (body.availability.length) {
      await tx.insert(tutorAvailabilityTable).values(
        body.availability.map((a) => ({
          tutorId: created.id,
          day: a.day,
          startTime: a.startTime,
          endTime: a.endTime,
        })),
      );
    }

    return created;
  });

  const full = await loadFullTutor(tutor.id);
  res.status(201).json(full);
});

async function loadFullTutor(id: number) {
  const [tutor] = await db
    .select()
    .from(tutorsTable)
    .where(eq(tutorsTable.id, id));
  if (!tutor) return null;

  const subjects = await db
    .select()
    .from(tutorSubjectsTable)
    .where(eq(tutorSubjectsTable.tutorId, id))
    .orderBy(asc(tutorSubjectsTable.subject));

  const availability = await db
    .select()
    .from(tutorAvailabilityTable)
    .where(eq(tutorAvailabilityTable.tutorId, id));

  // Verified-only public average
  const ratingRows = await db
    .select({
      avg: sql<string>`COALESCE(AVG(${reviewsTable.rating}), 0)`,
      count: sql<string>`COUNT(*)`,
    })
    .from(reviewsTable)
    .where(and(eq(reviewsTable.tutorId, id), verifiedApprovedPredicate()));
  const rating = ratingRows[0];

  return {
    id: tutor.id,
    name: tutor.name,
    email: tutor.email,
    phone: tutor.phone,
    headline: tutor.headline,
    bio: tutor.bio,
    city: tutor.city,
    area: tutor.area,
    hourlyRate: Number(tutor.hourlyRate),
    photoUrl: tutor.photoUrl,
    experienceYears: tutor.experienceYears,
    qualifications: tutor.qualifications,
    lessonTypes: tutor.lessonTypes,
    subjects: subjects.map((s) => ({ subject: s.subject, level: s.level })),
    availability: availability.map((a) => ({
      day: a.day,
      startTime: a.startTime,
      endTime: a.endTime,
    })),
    averageRating: rating ? Number(rating.avg) : 0,
    reviewCount: rating ? Number(rating.count) : 0,
    createdAt: tutor.createdAt.toISOString(),
  };
}

router.get("/tutors/:tutorId", async (req, res) => {
  const { tutorId } = GetTutorParams.parse(req.params);
  const tutor = await loadFullTutor(tutorId);
  if (!tutor) {
    res.status(404).json({ error: "Tutor not found" });
    return;
  }
  res.json(tutor);
});

export default router;
export { loadFullTutor };
