import { Router, type IRouter } from "express";
import { and, desc, eq, gt, sql } from "drizzle-orm";
import {
  db,
  reviewsTable,
  reviewRepliesTable,
  tutorsTable,
  tutorContactsTable,
  usersTable,
} from "@workspace/db";
import {
  ContactTutorParams,
  CreateTutorReviewBody,
  CreateTutorReviewParams,
  GetContactStatusParams,
  ListTutorReviewsParams,
  ReplyToReviewBody,
  ReplyToReviewParams,
} from "@workspace/api-zod";
import { requireAuth } from "../middlewares/auth";
import { clientIp, clientUserAgent } from "../lib/session";
import { REVIEW_COOLDOWN_DAYS, REVIEW_COOLDOWN_MS } from "../lib/trust";

const router: IRouter = Router();

// ---------- Public review listing (with replies + trust badges) ----------

router.get("/tutors/:tutorId/reviews", async (req, res) => {
  const { tutorId } = ListTutorReviewsParams.parse(req.params);

  const rows = await db
    .select({
      review: reviewsTable,
      replyBody: reviewRepliesTable.body,
      replyAt: reviewRepliesTable.createdAt,
    })
    .from(reviewsTable)
    .leftJoin(
      reviewRepliesTable,
      eq(reviewRepliesTable.reviewId, reviewsTable.id),
    )
    .where(
      and(
        eq(reviewsTable.tutorId, tutorId),
        eq(reviewsTable.status, "approved"),
      ),
    )
    .orderBy(desc(reviewsTable.createdAt));

  res.json(
    rows.map(({ review: r, replyBody, replyAt }) => ({
      id: r.id,
      tutorId: r.tutorId,
      reviewerName: r.reviewerName,
      reviewerType: r.reviewerType,
      rating: r.rating,
      comment: r.comment,
      trustTier: r.trustTier,
      status: r.status,
      createdAt: r.createdAt.toISOString(),
      reply: replyBody && replyAt
        ? { body: replyBody, createdAt: replyAt.toISOString() }
        : null,
    })),
  );
});

// ---------- Contact gate ----------

async function buildContactStatus(
  userId: number | null,
  tutorId: number,
): Promise<{
  hasContacted: boolean;
  contactedAt: string | null;
  eligibleToReview: boolean;
  cooldownDays: number;
  cooldownRemainingMs: number;
  alreadyReviewed: boolean;
  signedIn: boolean;
}> {
  if (userId == null) {
    return {
      hasContacted: false,
      contactedAt: null,
      eligibleToReview: false,
      cooldownDays: REVIEW_COOLDOWN_DAYS,
      cooldownRemainingMs: 0,
      alreadyReviewed: false,
      signedIn: false,
    };
  }

  const [contact] = await db
    .select()
    .from(tutorContactsTable)
    .where(
      and(
        eq(tutorContactsTable.userId, userId),
        eq(tutorContactsTable.tutorId, tutorId),
      ),
    )
    .limit(1);

  const [existing] = await db
    .select({ id: reviewsTable.id })
    .from(reviewsTable)
    .where(
      and(eq(reviewsTable.userId, userId), eq(reviewsTable.tutorId, tutorId)),
    )
    .limit(1);

  if (!contact) {
    return {
      hasContacted: false,
      contactedAt: null,
      eligibleToReview: false,
      cooldownDays: REVIEW_COOLDOWN_DAYS,
      cooldownRemainingMs: 0,
      alreadyReviewed: !!existing,
      signedIn: true,
    };
  }

  const elapsed = Date.now() - contact.contactedAt.getTime();
  const remaining = Math.max(0, REVIEW_COOLDOWN_MS - elapsed);
  return {
    hasContacted: true,
    contactedAt: contact.contactedAt.toISOString(),
    eligibleToReview: remaining === 0 && !existing,
    cooldownDays: REVIEW_COOLDOWN_DAYS,
    cooldownRemainingMs: remaining,
    alreadyReviewed: !!existing,
    signedIn: true,
  };
}

router.post("/tutors/:tutorId/contact", requireAuth, async (req, res) => {
  const { tutorId } = ContactTutorParams.parse(req.params);

  const [tutor] = await db
    .select({ id: tutorsTable.id })
    .from(tutorsTable)
    .where(eq(tutorsTable.id, tutorId));
  if (!tutor) {
    res.status(404).json({ error: "Tutor not found" });
    return;
  }

  // Idempotent: only insert if not already there.
  const [existing] = await db
    .select()
    .from(tutorContactsTable)
    .where(
      and(
        eq(tutorContactsTable.userId, req.user!.id),
        eq(tutorContactsTable.tutorId, tutorId),
      ),
    )
    .limit(1);

  if (!existing) {
    // onConflictDoNothing makes this safe under concurrent double-clicks;
    // the unique index (userId, tutorId) prevents duplicates.
    await db
      .insert(tutorContactsTable)
      .values({
        userId: req.user!.id,
        tutorId,
      })
      .onConflictDoNothing();
  }

  const status = await buildContactStatus(req.user!.id, tutorId);
  res.json(status);
});

router.get("/tutors/:tutorId/contact", async (req, res) => {
  const { tutorId } = GetContactStatusParams.parse(req.params);
  const status = await buildContactStatus(req.user?.id ?? null, tutorId);
  res.json(status);
});

// ---------- Posting a review (booking-gated) ----------

/**
 * Anomaly checks. Returns a flag reason if suspicious, else null.
 * Bots/script-spam will trip these. Single-user authentic activity won't.
 */
async function detectAnomaly(opts: {
  userId: number;
  tutorId: number;
  ipAddress: string | null;
}): Promise<string | null> {
  const since = new Date(Date.now() - 60 * 60 * 1000); // 1 hour

  // Burst from the same user across many tutors in the past hour
  const [{ recentUser }] = await db
    .select({ recentUser: sql<number>`count(*)::int` })
    .from(reviewsTable)
    .where(
      and(eq(reviewsTable.userId, opts.userId), gt(reviewsTable.createdAt, since)),
    );
  if (recentUser >= 3) return "burst_same_user";

  // Burst from the same IP on this tutor in the past hour
  if (opts.ipAddress) {
    const [{ recentIp }] = await db
      .select({ recentIp: sql<number>`count(*)::int` })
      .from(reviewsTable)
      .where(
        and(
          eq(reviewsTable.ipAddress, opts.ipAddress),
          eq(reviewsTable.tutorId, opts.tutorId),
          gt(reviewsTable.createdAt, since),
        ),
      );
    if (recentIp >= 2) return "burst_same_ip_same_tutor";
  }

  return null;
}

function tierForUser(u: {
  schoolVerified: boolean;
  idVerified: boolean;
  phoneVerified: boolean;
}): "school" | "id" | "booking" {
  if (u.schoolVerified) return "school";
  if (u.idVerified) return "id";
  return "booking";
}

router.post("/tutors/:tutorId/reviews", requireAuth, async (req, res) => {
  const { tutorId } = CreateTutorReviewParams.parse(req.params);
  const body = CreateTutorReviewBody.parse(req.body);

  const [tutor] = await db
    .select({ id: tutorsTable.id, ownerUserId: tutorsTable.ownerUserId })
    .from(tutorsTable)
    .where(eq(tutorsTable.id, tutorId));
  if (!tutor) {
    res.status(404).json({ error: "Tutor not found" });
    return;
  }

  // Tutors cannot self-review
  if (tutor.ownerUserId === req.user!.id) {
    res
      .status(403)
      .json({ error: "You can't review your own profile", code: "SELF_REVIEW" });
    return;
  }

  // Booking gate
  const status = await buildContactStatus(req.user!.id, tutorId);
  if (!status.hasContacted) {
    res.status(403).json({
      error: "Please contact this tutor first before leaving a review.",
      code: "NOT_CONTACTED",
    });
    return;
  }
  if (status.cooldownRemainingMs > 0) {
    res.status(403).json({
      error: `You can review after ${REVIEW_COOLDOWN_DAYS} days from your first contact.`,
      code: "COOLDOWN",
    });
    return;
  }
  if (status.alreadyReviewed) {
    res
      .status(403)
      .json({ error: "You have already reviewed this tutor.", code: "DUPLICATE" });
    return;
  }

  const ip = clientIp(req);
  const ua = clientUserAgent(req);

  const tier = tierForUser(req.user!);
  const anomaly = await detectAnomaly({
    userId: req.user!.id,
    tutorId,
    ipAddress: ip,
  });

  const reviewStatus: "approved" | "flagged" = anomaly ? "flagged" : "approved";

  // Race-safe insert: the unique index (userId, tutorId) is the source of truth.
  // If two requests slip past the buildContactStatus check above, the second
  // returns no row and we surface a clean 409.
  const inserted = await db
    .insert(reviewsTable)
    .values({
      tutorId,
      userId: req.user!.id,
      reviewerName: req.user!.name,
      reviewerType: body.reviewerType,
      rating: body.rating,
      comment: body.comment,
      trustTier: tier,
      status: reviewStatus,
      ipAddress: ip,
      userAgent: ua,
      flaggedReason: anomaly,
    })
    .onConflictDoNothing({
      target: [reviewsTable.userId, reviewsTable.tutorId],
    })
    .returning();

  const created = inserted[0];
  if (!created) {
    res
      .status(409)
      .json({ error: "You have already reviewed this tutor.", code: "DUPLICATE" });
    return;
  }

  res.status(201).json({
    id: created.id,
    tutorId: created.tutorId,
    reviewerName: created.reviewerName,
    reviewerType: created.reviewerType,
    rating: created.rating,
    comment: created.comment,
    trustTier: created.trustTier,
    status: created.status,
    createdAt: created.createdAt.toISOString(),
    reply: null,
  });
});

// ---------- Tutor's right of reply ----------

router.post("/reviews/:reviewId/reply", requireAuth, async (req, res) => {
  const { reviewId } = ReplyToReviewParams.parse(req.params);
  const body = ReplyToReviewBody.parse(req.body);

  const [review] = await db
    .select({
      review: reviewsTable,
      tutorOwnerId: tutorsTable.ownerUserId,
    })
    .from(reviewsTable)
    .innerJoin(tutorsTable, eq(tutorsTable.id, reviewsTable.tutorId))
    .where(eq(reviewsTable.id, reviewId));
  if (!review) {
    res.status(404).json({ error: "Review not found" });
    return;
  }
  if (review.tutorOwnerId !== req.user!.id) {
    res.status(403).json({
      error: "Only the tutor being reviewed can reply.",
      code: "NOT_OWNER",
    });
    return;
  }

  const [existing] = await db
    .select()
    .from(reviewRepliesTable)
    .where(eq(reviewRepliesTable.reviewId, reviewId));
  if (existing) {
    res
      .status(409)
      .json({ error: "You have already replied to this review.", code: "DUPLICATE" });
    return;
  }

  // Race-safe: review_replies has a unique index on reviewId.
  const insertedReplies = await db
    .insert(reviewRepliesTable)
    .values({
      reviewId,
      tutorId: review.review.tutorId,
      body: body.body,
    })
    .onConflictDoNothing({ target: reviewRepliesTable.reviewId })
    .returning();
  const reply = insertedReplies[0];
  if (!reply) {
    res
      .status(409)
      .json({ error: "You have already replied to this review.", code: "DUPLICATE" });
    return;
  }

  // Touch reviewer name for response (we keep it on the review row)
  // and look it up
  const [author] = await db
    .select({ name: usersTable.name })
    .from(usersTable)
    .where(eq(usersTable.id, review.review.userId ?? -1));

  res.status(201).json({
    id: review.review.id,
    tutorId: review.review.tutorId,
    reviewerName: author?.name ?? review.review.reviewerName,
    reviewerType: review.review.reviewerType,
    rating: review.review.rating,
    comment: review.review.comment,
    trustTier: review.review.trustTier,
    status: review.review.status,
    createdAt: review.review.createdAt.toISOString(),
    reply: { body: reply.body, createdAt: reply.createdAt.toISOString() },
  });
});

export default router;
