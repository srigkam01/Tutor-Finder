import {
  pgTable,
  serial,
  text,
  integer,
  numeric,
  timestamp,
  index,
} from "drizzle-orm/pg-core";

export const tutorsTable = pgTable(
  "tutors",
  {
    id: serial("id").primaryKey(),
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
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("tutors_city_idx").on(t.city)],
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

export const reviewsTable = pgTable(
  "reviews",
  {
    id: serial("id").primaryKey(),
    tutorId: integer("tutor_id")
      .notNull()
      .references(() => tutorsTable.id, { onDelete: "cascade" }),
    reviewerName: text("reviewer_name").notNull(),
    /** student | parent */
    reviewerType: text("reviewer_type").notNull(),
    rating: integer("rating").notNull(),
    comment: text("comment").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("reviews_tutor_idx").on(t.tutorId)],
);

export type TutorRow = typeof tutorsTable.$inferSelect;
export type TutorSubjectRow = typeof tutorSubjectsTable.$inferSelect;
export type TutorAvailabilityRow = typeof tutorAvailabilityTable.$inferSelect;
export type ReviewRow = typeof reviewsTable.$inferSelect;
