import {
  pgTable,
  serial,
  text,
  integer,
  timestamp,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";

/**
 * Users — phone-OTP based identity.
 * One user can act as student, parent, tutor, or admin (role).
 */
export const usersTable = pgTable(
  "users",
  {
    id: serial("id").primaryKey(),
    phone: text("phone").notNull(),
    name: text("name").notNull(),
    /** student | parent | tutor | admin */
    role: text("role").notNull().default("student"),
    email: text("email"),
    /** Linked school once we add the school portal (phase 3). */
    schoolId: integer("school_id").references(() => schoolsTable.id, {
      onDelete: "set null",
    }),
    phoneVerifiedAt: timestamp("phone_verified_at", { withTimezone: true }),
    /** Stub: set once DigiLocker / Aadhaar verification succeeds (phase 2). */
    idVerifiedAt: timestamp("id_verified_at", { withTimezone: true }),
    /** Stub: set once a school admin confirms this user (phase 3). */
    schoolVerifiedAt: timestamp("school_verified_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [uniqueIndex("users_phone_uq").on(t.phone)],
);

/**
 * Schools — stub table for the phase-3 school-partnership portal.
 * Schema lives here now so the foreign keys on users / reviews are valid from day 1.
 */
export const schoolsTable = pgTable("schools", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  city: text("city").notNull(),
  /** pending | approved */
  status: text("status").notNull().default("pending"),
  contactEmail: text("contact_email"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

/**
 * One-time-password codes for phone verification.
 * Code is stored as a SHA-256 hash; we never store the plaintext.
 */
export const otpCodesTable = pgTable(
  "otp_codes",
  {
    id: serial("id").primaryKey(),
    phone: text("phone").notNull(),
    codeHash: text("code_hash").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    attempts: integer("attempts").notNull().default(0),
    consumedAt: timestamp("consumed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    ipAddress: text("ip_address"),
  },
  (t) => [
    index("otp_codes_phone_idx").on(t.phone),
    index("otp_codes_created_idx").on(t.createdAt),
  ],
);

/**
 * Server-side sessions. The session id is held by the client in an
 * httpOnly cookie; the row here is the source of truth.
 */
export const sessionsTable = pgTable(
  "sessions",
  {
    id: text("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    userAgent: text("user_agent"),
    ipAddress: text("ip_address"),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

export type UserRow = typeof usersTable.$inferSelect;
export type SchoolRow = typeof schoolsTable.$inferSelect;
export type OtpCodeRow = typeof otpCodesTable.$inferSelect;
export type SessionRow = typeof sessionsTable.$inferSelect;
