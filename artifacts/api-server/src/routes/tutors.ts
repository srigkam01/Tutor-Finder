import { Router, type IRouter, type Request } from "express";
import { and, asc, eq, ilike, inArray, lte, sql } from "drizzle-orm";
import {
  db,
  tutorsTable,
  tutorSubjectsTable,
  tutorAvailabilityTable,
  tutorVerificationsTable,
  reviewsTable,
} from "@workspace/db";
import {
  CreateTutorBody,
  GetTutorParams,
  ListTutorsQueryParams,
} from "@workspace/api-zod";
import { verifiedApprovedPredicate } from "../lib/trust";
import { requireAuth } from "../middlewares/auth";
import { lookupInvite, redeemInvite } from "../lib/invites";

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

  // PUBLIC search hides any tutor that isn't admin-verified.
  const whereClauses = [eq(tutorsTable.verificationStatus, "verified")];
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
    .where(and(...whereClauses));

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

router.post("/tutors", requireAuth, async (req, res) => {
  const body = CreateTutorBody.parse(req.body);
  const userId = req.user!.id;

  // Validate the invite FIRST — the invite token is the gating resource.
  // If we checked profile ownership first, anyone with an account could probe
  // whether a token is still active by spamming POSTs from an account that
  // already owns a tutor (always 409). Putting invite-validity first means
  // bad/used tokens get rejected uniformly for every caller.
  const validity = await lookupInvite(body.inviteToken);
  if (!validity.ok) {
    const codeMap: Record<typeof validity.reason, string> = {
      not_found: "INVITE_NOT_FOUND",
      expired: "INVITE_EXPIRED",
      revoked: "INVITE_REVOKED",
      redeemed: "INVITE_ALREADY_REDEEMED",
    };
    res.status(403).json({
      error:
        validity.reason === "not_found"
          ? "Invite token is not valid"
          : validity.reason === "expired"
            ? "Invite token has expired"
            : validity.reason === "revoked"
              ? "Invite token has been revoked"
              : "Invite token has already been redeemed",
      code: codeMap[validity.reason],
    });
    return;
  }

  // Now that the invite is known-good, enforce one-profile-per-user.
  const [owned] = await db
    .select({ id: tutorsTable.id })
    .from(tutorsTable)
    .where(eq(tutorsTable.ownerUserId, userId))
    .limit(1);
  if (owned) {
    res.status(409).json({
      error: "You already own a tutor profile",
      code: "ALREADY_HAS_PROFILE",
    });
    return;
  }

  let createdId: number;
  try {
    createdId = await db.transaction(async (tx) => {
      const inserted = await tx
        .insert(tutorsTable)
        .values({
          // OWNER COMES FROM THE SESSION, NOT THE BODY — see openapi.yaml.
          ownerUserId: userId,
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
          // verificationStatus defaults to 'pending' — admin must approve.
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

      // Atomic redeem — guaranteed single-use even under concurrency.
      const redeemed = await redeemInvite(
        validity.invite.id,
        userId,
        created.id,
        tx,
      );
      if (!redeemed) {
        // Race: another request grabbed this token between lookup and now.
        // Throw to roll back the tutor insert.
        throw new InviteRaceError();
      }

      return created.id;
    });
  } catch (err) {
    if (err instanceof InviteRaceError) {
      res.status(403).json({
        error: "Invite token has already been redeemed",
        code: "INVITE_ALREADY_REDEEMED",
      });
      return;
    }
    throw err;
  }

  const full = await loadFullTutor(createdId);
  res.status(201).json(full);
});

class InviteRaceError extends Error {}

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
    verificationStatus: tutor.verificationStatus as
      | "pending"
      | "verified"
      | "rejected"
      | "suspended",
    verifiedAt: tutor.verifiedAt ? tutor.verifiedAt.toISOString() : null,
    createdAt: tutor.createdAt.toISOString(),
  };
}

/**
 * Owner / admin / public view rules:
 *   - public sees a tutor only if verificationStatus === 'verified'
 *   - the owner sees their own profile in any status (so they can fix it)
 *   - an admin sees anything
 *
 * NOTE: this MUST be the same handler the public uses — we do NOT want a
 * separate "public" route, since that would bypass the override and let
 * unverified profiles leak via /tutors/:id when only the list is filtered.
 */
router.get("/tutors/:tutorId", async (req, res) => {
  const { tutorId } = GetTutorParams.parse(req.params);

  const [base] = await db
    .select({
      id: tutorsTable.id,
      verificationStatus: tutorsTable.verificationStatus,
      ownerUserId: tutorsTable.ownerUserId,
    })
    .from(tutorsTable)
    .where(eq(tutorsTable.id, tutorId))
    .limit(1);

  if (!base) {
    res.status(404).json({ error: "Tutor not found" });
    return;
  }

  if (base.verificationStatus !== "verified") {
    const isOwner = !!req.user && req.user.id === base.ownerUserId;
    const isAdmin = !!req.user && req.user.role === "admin";
    if (!isOwner && !isAdmin) {
      res.status(404).json({ error: "Tutor not found" });
      return;
    }
  }

  const tutor = await loadFullTutor(tutorId);
  if (!tutor) {
    res.status(404).json({ error: "Tutor not found" });
    return;
  }
  res.json(tutor);
});

/**
 * Signed-in tutor's own dashboard payload — returns their tutor profile in
 * any status PLUS all of their submitted verification documents.
 */
router.get("/me/tutor", requireAuth, async (req, res) => {
  const userId = req.user!.id;
  const [owned] = await db
    .select({ id: tutorsTable.id })
    .from(tutorsTable)
    .where(eq(tutorsTable.ownerUserId, userId))
    .limit(1);
  if (!owned) {
    res
      .status(404)
      .json({ error: "You do not own a tutor profile", code: "NO_TUTOR" });
    return;
  }
  const tutor = await loadFullTutor(owned.id);
  const verifications = await db
    .select()
    .from(tutorVerificationsTable)
    .where(eq(tutorVerificationsTable.tutorId, owned.id))
    .orderBy(asc(tutorVerificationsTable.createdAt));

  res.json({
    tutor,
    verifications: verifications.map((v) => ({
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
    })),
  });
});

export default router;
export { loadFullTutor };
