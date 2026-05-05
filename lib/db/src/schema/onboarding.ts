import { sql } from "drizzle-orm";
import {
  pgTable,
  serial,
  text,
  integer,
  timestamp,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { usersTable } from "./users";
import { tutorsTable } from "./tutors";

/**
 * Phase-2 invite-only tutor onboarding.
 *
 * An admin issues a unique opaque token (single-use) which a prospective tutor
 * must present in order to call POST /tutors. Tokens have an expiry, can be
 * revoked, and may include a free-form note + intended-recipient hint so the
 * admin can tell which invite is which.
 */
export const tutorInvitesTable = pgTable(
  "tutor_invites",
  {
    id: serial("id").primaryKey(),
    /** Opaque token, ~32 random bytes hex-encoded. The user pastes this into /register. */
    token: text("token").notNull(),
    /** Admin user who issued the invite (audit trail). */
    createdBy: integer("created_by")
      .notNull()
      .references(() => usersTable.id, { onDelete: "restrict" }),
    /** Optional human-readable note (e.g. "Maths tutor referred by school A"). */
    notes: text("notes"),
    /** Optional contact hint (phone or email) — purely for admin display. */
    intendedFor: text("intended_for"),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    /** Set when a user redeems the invite via POST /tutors. Single-use. */
    redeemedBy: integer("redeemed_by").references(() => usersTable.id, {
      onDelete: "set null",
    }),
    redeemedAt: timestamp("redeemed_at", { withTimezone: true }),
    /** The tutor profile that was created from this invite (nullable until redeemed). */
    redeemedTutorId: integer("redeemed_tutor_id").references(
      () => tutorsTable.id,
      { onDelete: "set null" },
    ),
    /** Set when an admin revokes the invite before redemption. */
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    revokedBy: integer("revoked_by").references(() => usersTable.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("tutor_invites_token_uq").on(t.token),
    index("tutor_invites_created_by_idx").on(t.createdBy),
    index("tutor_invites_redeemed_by_idx").on(t.redeemedBy),
  ],
);

/**
 * Verification documents/events attached to a tutor profile.
 *
 * Two kinds matter for phase-2 onboarding:
 *  - degree   : a degree certificate / qualification doc uploaded by the tutor
 *  - identity : DigiLocker / Aadhaar e-KYC result (currently a stub — see
 *               routes/auth.ts and the README for production wire-up notes)
 *
 * Each row goes through admin moderation:
 *  - status=pending  : tutor uploaded; queued for admin review
 *  - status=approved : admin verified the doc as authentic
 *  - status=rejected : admin rejected (e.g. fake / unreadable)
 *
 * A tutor profile becomes verificationStatus=verified once the admin explicitly
 * approves it (typically after at least one approved degree doc has landed).
 */
export const tutorVerificationsTable = pgTable(
  "tutor_verifications",
  {
    id: serial("id").primaryKey(),
    tutorId: integer("tutor_id")
      .notNull()
      .references(() => tutorsTable.id, { onDelete: "cascade" }),
    /** degree | identity */
    kind: text("kind").notNull(),
    /** upload | digilocker | manual */
    provider: text("provider").notNull().default("upload"),
    /**
     * For uploads: the object-storage objectPath returned by
     * POST /storage/uploads/request-url (e.g. "/objects/uploads/<uuid>").
     * For DigiLocker / manual: nullable.
     */
    objectPath: text("object_path"),
    /** Original file name as supplied by the user (display only). */
    fileName: text("file_name"),
    /** Free-form provider-specific metadata as JSON text (e.g. DigiLocker doc id). */
    providerData: text("provider_data"),
    /** Free-form notes from the tutor at submission. */
    note: text("note"),
    /** pending | approved | rejected */
    status: text("status").notNull().default("pending"),
    reviewedBy: integer("reviewed_by").references(() => usersTable.id, {
      onDelete: "set null",
    }),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    /** Admin's decision note, visible to the tutor. */
    decisionNote: text("decision_note"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("tutor_verifications_tutor_idx").on(t.tutorId),
    index("tutor_verifications_status_idx").on(t.status),
    index("tutor_verifications_kind_idx").on(t.kind),
    // Each uploaded object can be claimed by at most one verification row.
    // Without this, a malicious tutor that learns another tutor's objectPath
    // could submit the same path on their own profile, creating a duplicate
    // row that the storage ACL's LIMIT 1 lookup might match — granting them
    // read access to a file they don't own. Partial unique so DigiLocker /
    // manual rows (objectPath NULL) don't conflict with each other.
    uniqueIndex("tutor_verifications_object_path_uq")
      .on(t.objectPath)
      .where(sql`${t.objectPath} IS NOT NULL`),
  ],
);

export type TutorInviteRow = typeof tutorInvitesTable.$inferSelect;
export type TutorVerificationRow = typeof tutorVerificationsTable.$inferSelect;
