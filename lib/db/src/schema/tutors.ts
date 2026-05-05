import {
  pgTable,
  serial,
  text,
  integer,
  numeric,
  timestamp,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { usersTable } from "./users";

export const tutorsTable = pgTable(
  "tutors",
  {
    id: serial("id").primaryKey(),
    /** Owner of this tutor profile (nullable for tutors created before auth landed). */
    ownerUserId: integer("owner_user_id").references(() => usersTable.id, {
      onDelete: "set null",
    }),
    name: text("name").notNull(),
    email: text("email").notNull(),
    phone: text("phone").notNull(),
    headline: text("headline").notNull(),
    bio: text("bio").notNull(),
    city: text("city").notNull(),
    area: text("area").notNull(),
    hourlyRate: numeric("hourly_rate", { precision: 10, scale: 2 }).notNull(),
    photoUrl: text("photo_url").notNull(),
    experienceYears: integer("experience_years").notNull(),
    qualifications: text("qualifications").notNull(),
    /** Array of LessonType strings: one_to_one | home | online */
    lessonTypes: text("lesson_types").array().notNull(),
    /**
     * Phase-2 verification gate.
     *  - pending  : profile exists but is hidden from public listings
     *  - verified : admin-approved, public
     *  - rejected : admin reviewed and rejected
     *  - suspended: previously verified but later removed by admin
     */
    verificationStatus: text("verification_status")
      .notNull()
      .default("pending"),
    verifiedAt: timestamp("verified_at", { withTimezone: true }),
    verifiedBy: integer("verified_by").references(() => usersTable.id, {
      onDelete: "set null",
    }),
    rejectionReason: text("rejection_reason"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("tutors_city_idx").on(t.city),
    index("tutors_verification_status_idx").on(t.verificationStatus),
  ],
);

export const tutorSubjectsTable = pgTable(
  "tutor_subjects",
  {
    id: serial("id").primaryKey(),
    tutorId: integer("tutor_id")
      .notNull()
      .references(() => tutorsTable.id, { onDelete: "cascade" }),
    subject: text("subject").notNull(),
    level: text("level").notNull(),
  },
  (t) => [
    index("tutor_subjects_tutor_idx").on(t.tutorId),
    index("tutor_subjects_subject_idx").on(t.subject),
  ],
);

export const tutorAvailabilityTable = pgTable(
  "tutor_availability",
  {
    id: serial("id").primaryKey(),
    tutorId: integer("tutor_id")
      .notNull()
      .references(() => tutorsTable.id, { onDelete: "cascade" }),
    /** monday..sunday */
    day: text("day").notNull(),
    /** HH:mm */
    startTime: text("start_time").notNull(),
    endTime: text("end_time").notNull(),
  },
  (t) => [index("tutor_availability_tutor_idx").on(t.tutorId)],
);

/**
 * Records a confirmed expression-of-interest from a user toward a tutor.
 * A row here is the prerequisite for a "booking-verified" review.
 * One row per (user, tutor) — repeated contact does not extend the cooldown.
 */
export const tutorContactsTable = pgTable(
  "tutor_contacts",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    tutorId: integer("tutor_id")
      .notNull()
      .references(() => tutorsTable.id, { onDelete: "cascade" }),
    contactedAt: timestamp("contacted_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("tutor_contacts_user_tutor_uq").on(t.userId, t.tutorId),
    index("tutor_contacts_tutor_idx").on(t.tutorId),
  ],
);

export const reviewsTable = pgTable(
  "reviews",
  {
    id: serial("id").primaryKey(),
    tutorId: integer("tutor_id")
      .notNull()
      .references(() => tutorsTable.id, { onDelete: "cascade" }),
    /** Author of this review. Nullable for legacy/seed reviews; new reviews always have one. */
    userId: integer("user_id").references(() => usersTable.id, {
      onDelete: "set null",
    }),
    /** Display name captured at time of review (for legacy + so renames don't rewrite history). */
    reviewerName: text("reviewer_name").notNull(),
    /** student | parent */
    reviewerType: text("reviewer_type").notNull(),
    rating: integer("rating").notNull(),
    comment: text("comment").notNull(),
    /** anonymous | phone | booking | id | school */
    trustTier: text("trust_tier").notNull().default("anonymous"),
    /** approved | pending | rejected | flagged */
    status: text("status").notNull().default("approved"),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    flaggedReason: text("flagged_reason"),
    moderatedAt: timestamp("moderated_at", { withTimezone: true }),
    moderatedBy: integer("moderated_by").references(() => usersTable.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("reviews_tutor_idx").on(t.tutorId),
    index("reviews_status_idx").on(t.status),
    index("reviews_user_idx").on(t.userId),
    uniqueIndex("reviews_user_tutor_uq").on(t.userId, t.tutorId),
    // Composite indexes for anomaly detection (recent reviews per user / per IP+tutor)
    index("reviews_user_created_idx").on(t.userId, t.createdAt),
    index("reviews_ip_tutor_created_idx").on(
      t.ipAddress,
      t.tutorId,
      t.createdAt,
    ),
  ],
);

/**
 * One reply per review, written by the tutor being reviewed.
 * Visible publicly; gives the tutor a right of response.
 */
export const reviewRepliesTable = pgTable(
  "review_replies",
  {
    id: serial("id").primaryKey(),
    reviewId: integer("review_id")
      .notNull()
      .references(() => reviewsTable.id, { onDelete: "cascade" }),
    tutorId: integer("tutor_id")
      .notNull()
      .references(() => tutorsTable.id, { onDelete: "cascade" }),
    body: text("body").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [uniqueIndex("review_replies_review_uq").on(t.reviewId)],
);

export type TutorRow = typeof tutorsTable.$inferSelect;
export type TutorSubjectRow = typeof tutorSubjectsTable.$inferSelect;
export type TutorAvailabilityRow = typeof tutorAvailabilityTable.$inferSelect;
export type TutorContactRow = typeof tutorContactsTable.$inferSelect;
export type ReviewRow = typeof reviewsTable.$inferSelect;
export type ReviewReplyRow = typeof reviewRepliesTable.$inferSelect;
