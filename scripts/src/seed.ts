import {
  db,
  tutorsTable,
  tutorSubjectsTable,
  tutorAvailabilityTable,
  reviewsTable,
} from "@workspace/db";
import { sql } from "drizzle-orm";

type SeedTutor = {
  name: string;
  email: string;
  phone: string;
  headline: string;
  bio: string;
  city: string;
  area: string;
  hourlyRate: number;
  photoUrl: string;
  experienceYears: number;
  qualifications: string;
  lessonTypes: string[];
  subjects: { subject: string; level: string }[];
  availability: { day: string; startTime: string; endTime: string }[];
  reviews: {
    reviewerName: string;
    reviewerType: string;
    rating: number;
    comment: string;
  }[];
};

const TUTORS: SeedTutor[] = [
  {
    name: "Priya Iyer",
    email: "priya.iyer@tutorlink.test",
    phone: "+91 98765 43210",
    headline: "CBSE Maths & Physics — patient, exam-tested coaching",
    bio: "Former IIT-JEE topper turned full-time tutor. I focus on building intuition first, then drilling exam-style problems. I love working with anxious students who think they're not 'a maths person' — they almost always are.",
    city: "Bangalore",
    area: "Indiranagar",
    hourlyRate: 800,
    photoUrl:
      "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=600&h=600&fit=crop",
    experienceYears: 7,
    qualifications: "B.Tech (IIT Madras), M.Sc. Physics (IISc)",
    lessonTypes: ["one_to_one", "home", "online"],
    subjects: [
      { subject: "Mathematics", level: "Secondary" },
      { subject: "Mathematics", level: "Higher Secondary" },
      { subject: "Physics", level: "Higher Secondary" },
    ],
    availability: [
      { day: "monday", startTime: "16:00", endTime: "20:00" },
      { day: "wednesday", startTime: "16:00", endTime: "20:00" },
      { day: "friday", startTime: "16:00", endTime: "20:00" },
      { day: "saturday", startTime: "09:00", endTime: "13:00" },
    ],
    reviews: [
      {
        reviewerName: "Anjali R.",
        reviewerType: "parent",
        rating: 5,
        comment:
          "Priya completely turned my daughter around in maths. Class 10 boards went from a fear to her favourite paper.",
      },
      {
        reviewerName: "Karthik S.",
        reviewerType: "student",
        rating: 5,
        comment:
          "She actually slows down and explains why, not just how. Best tutor I've had.",
      },
      {
        reviewerName: "Meera N.",
        reviewerType: "parent",
        rating: 4,
        comment: "Reliable, calm, and his progress reports each month are very helpful.",
      },
    ],
  },
  {
    name: "Rahul Menon",
    email: "rahul.menon@tutorlink.test",
    phone: "+91 99887 12345",
    headline: "ICSE & IGCSE English Literature — essays that actually argue",
    bio: "I've spent a decade marking school essays and I know exactly what examiners reward. We'll read closely, write often, and rewrite mercilessly. Suitable for students who want a top grade and for those who simply want to enjoy English again.",
    city: "Bangalore",
    area: "Koramangala",
    hourlyRate: 700,
    photoUrl:
      "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=600&h=600&fit=crop",
    experienceYears: 10,
    qualifications: "M.A. English Literature (Delhi University), CELTA",
    lessonTypes: ["one_to_one", "online"],
    subjects: [
      { subject: "English", level: "Secondary" },
      { subject: "English Literature", level: "Higher Secondary" },
    ],
    availability: [
      { day: "tuesday", startTime: "17:00", endTime: "20:00" },
      { day: "thursday", startTime: "17:00", endTime: "20:00" },
      { day: "sunday", startTime: "10:00", endTime: "14:00" },
    ],
    reviews: [
      {
        reviewerName: "Sneha P.",
        reviewerType: "student",
        rating: 5,
        comment:
          "Rahul made me actually love reading Macbeth. My essays jumped two grade bands in one term.",
      },
      {
        reviewerName: "Vikram J.",
        reviewerType: "parent",
        rating: 5,
        comment:
          "Excellent communication. Sends a short summary after every session — feels very professional.",
      },
    ],
  },
  {
    name: "Aisha Khan",
    email: "aisha.khan@tutorlink.test",
    phone: "+91 90909 11122",
    headline: "Primary all-subjects tutor — kind, structured, fun",
    bio: "I work with kids in classes 1–5 across all main subjects. Sessions feel like play but build real foundations: phonics, number sense, handwriting, comprehension. I happily come to your home in HSR and Sarjapur.",
    city: "Bangalore",
    area: "HSR Layout",
    hourlyRate: 500,
    photoUrl:
      "https://images.unsplash.com/photo-1580489944761-15a19d654956?w=600&h=600&fit=crop",
    experienceYears: 5,
    qualifications: "B.El.Ed (Lady Shri Ram College), Montessori certified",
    lessonTypes: ["home", "one_to_one"],
    subjects: [
      { subject: "Mathematics", level: "Primary" },
      { subject: "English", level: "Primary" },
      { subject: "Environmental Studies", level: "Primary" },
    ],
    availability: [
      { day: "monday", startTime: "15:00", endTime: "18:00" },
      { day: "tuesday", startTime: "15:00", endTime: "18:00" },
      { day: "wednesday", startTime: "15:00", endTime: "18:00" },
      { day: "thursday", startTime: "15:00", endTime: "18:00" },
    ],
    reviews: [
      {
        reviewerName: "Reema K.",
        reviewerType: "parent",
        rating: 5,
        comment:
          "Our 7-year-old asks when 'Aisha didi' is coming next. Her reading has visibly improved.",
      },
      {
        reviewerName: "Dinesh M.",
        reviewerType: "parent",
        rating: 4,
        comment: "Warm, punctual, and very patient with my son's attention issues.",
      },
    ],
  },
  {
    name: "Daniel Cherian",
    email: "daniel.cherian@tutorlink.test",
    phone: "+91 98112 33445",
    headline: "Computer Science & Python — projects, not just syllabus",
    bio: "Software engineer by day, tutor by evening. I teach the CBSE/ICSE CS syllabus alongside small real projects (a budget tracker, a Wordle clone) so concepts actually stick. Available online and in-person around Whitefield.",
    city: "Bangalore",
    area: "Whitefield",
    hourlyRate: 900,
    photoUrl:
      "https://images.unsplash.com/photo-1531123897727-8f129e1688ce?w=600&h=600&fit=crop",
    experienceYears: 6,
    qualifications: "B.E. Computer Science (BITS Pilani)",
    lessonTypes: ["online", "one_to_one"],
    subjects: [
      { subject: "Computer Science", level: "Secondary" },
      { subject: "Computer Science", level: "Higher Secondary" },
      { subject: "Python Programming", level: "All levels" },
    ],
    availability: [
      { day: "tuesday", startTime: "19:00", endTime: "22:00" },
      { day: "thursday", startTime: "19:00", endTime: "22:00" },
      { day: "saturday", startTime: "10:00", endTime: "14:00" },
    ],
    reviews: [
      {
        reviewerName: "Aarav T.",
        reviewerType: "student",
        rating: 5,
        comment:
          "We built a real app together. Suddenly my CS practical exam felt like nothing.",
      },
      {
        reviewerName: "Lakshmi V.",
        reviewerType: "parent",
        rating: 5,
        comment:
          "My daughter went from hating CS to picking it as her elective. Worth every rupee.",
      },
      {
        reviewerName: "Sanjay G.",
        reviewerType: "parent",
        rating: 4,
        comment: "Knowledgeable and friendly. Sometimes runs over time, but in a good way.",
      },
    ],
  },
  {
    name: "Neha Bansal",
    email: "neha.bansal@tutorlink.test",
    phone: "+91 90000 99887",
    headline: "Chemistry & Biology for NEET — strategy + kindness",
    bio: "Eight years coaching NEET aspirants. I focus less on rote learning and more on understanding NCERT inside-out. We will build a personal study plan and stick to it — no panic, no all-nighters.",
    city: "Delhi",
    area: "Lajpat Nagar",
    hourlyRate: 1100,
    photoUrl:
      "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=600&h=600&fit=crop",
    experienceYears: 8,
    qualifications: "M.B.B.S. (Maulana Azad Medical College)",
    lessonTypes: ["one_to_one", "online"],
    subjects: [
      { subject: "Chemistry", level: "Higher Secondary" },
      { subject: "Biology", level: "Higher Secondary" },
    ],
    availability: [
      { day: "monday", startTime: "18:00", endTime: "21:00" },
      { day: "wednesday", startTime: "18:00", endTime: "21:00" },
      { day: "saturday", startTime: "08:00", endTime: "12:00" },
      { day: "sunday", startTime: "08:00", endTime: "12:00" },
    ],
    reviews: [
      {
        reviewerName: "Tanvi A.",
        reviewerType: "student",
        rating: 5,
        comment:
          "Cracked NEET in my first attempt. Neha didi's chapter-wise plan is gold.",
      },
      {
        reviewerName: "Harish A.",
        reviewerType: "parent",
        rating: 5,
        comment:
          "Calm, organised, and tracks every chapter. We finally felt in control of NEET prep.",
      },
    ],
  },
  {
    name: "Joseph Mathew",
    email: "joseph.mathew@tutorlink.test",
    phone: "+91 99882 11000",
    headline: "Spoken English & IELTS — confidence first, score second",
    bio: "I help adults and high schoolers stop freezing in English conversation. Mock interviews, IELTS speaking and writing, and weekly homework you can actually finish. Online sessions with detailed audio feedback.",
    city: "Kochi",
    area: "Kakkanad",
    hourlyRate: 600,
    photoUrl:
      "https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=600&h=600&fit=crop",
    experienceYears: 4,
    qualifications: "M.A. ELT, IELTS Trainer (British Council certified)",
    lessonTypes: ["online"],
    subjects: [
      { subject: "Spoken English", level: "All levels" },
      { subject: "IELTS Preparation", level: "All levels" },
    ],
    availability: [
      { day: "monday", startTime: "07:00", endTime: "10:00" },
      { day: "wednesday", startTime: "07:00", endTime: "10:00" },
      { day: "friday", startTime: "19:00", endTime: "22:00" },
      { day: "saturday", startTime: "10:00", endTime: "14:00" },
    ],
    reviews: [
      {
        reviewerName: "Divya R.",
        reviewerType: "student",
        rating: 5,
        comment:
          "Got 8.0 in IELTS speaking. Joseph's mock interviews were the difference.",
      },
      {
        reviewerName: "Mohammed F.",
        reviewerType: "student",
        rating: 4,
        comment:
          "Very approachable. I finally don't dread English calls at work.",
      },
    ],
  },
  {
    name: "Anita Deshmukh",
    email: "anita.deshmukh@tutorlink.test",
    phone: "+91 98220 33445",
    headline: "Hindi, Marathi & Sanskrit — boards specialist",
    bio: "Twelve years preparing students for Maharashtra Board and CBSE language papers. We do grammar drills, comprehension, and beautiful handwriting practice. Home tuition available across central Pune.",
    city: "Pune",
    area: "Shivaji Nagar",
    hourlyRate: 550,
    photoUrl:
      "https://images.unsplash.com/photo-1592621385612-4d7129426394?w=600&h=600&fit=crop",
    experienceYears: 12,
    qualifications: "M.A. Hindi, B.Ed.",
    lessonTypes: ["home", "one_to_one"],
    subjects: [
      { subject: "Hindi", level: "Secondary" },
      { subject: "Marathi", level: "Secondary" },
      { subject: "Sanskrit", level: "Secondary" },
    ],
    availability: [
      { day: "tuesday", startTime: "16:00", endTime: "19:00" },
      { day: "thursday", startTime: "16:00", endTime: "19:00" },
      { day: "saturday", startTime: "09:00", endTime: "13:00" },
    ],
    reviews: [
      {
        reviewerName: "Pooja S.",
        reviewerType: "parent",
        rating: 5,
        comment:
          "Anita ma'am is wonderful with our daughter. Hindi marks went from 62 to 89.",
      },
    ],
  },
  {
    name: "Vikrant Singh",
    email: "vikrant.singh@tutorlink.test",
    phone: "+91 90909 88776",
    headline: "Economics & Business Studies for CUET / Class 12",
    bio: "I keep economics human — case studies from real Indian businesses, not just textbook chapters. CUET-focused mock papers every weekend. Home tutoring across South Delhi.",
    city: "Delhi",
    area: "Greater Kailash",
    hourlyRate: 850,
    photoUrl:
      "https://images.unsplash.com/photo-1607990281513-2c110a25bd8c?w=600&h=600&fit=crop",
    experienceYears: 9,
    qualifications: "M.A. Economics (Delhi School of Economics)",
    lessonTypes: ["home", "one_to_one", "online"],
    subjects: [
      { subject: "Economics", level: "Higher Secondary" },
      { subject: "Business Studies", level: "Higher Secondary" },
    ],
    availability: [
      { day: "monday", startTime: "17:00", endTime: "20:00" },
      { day: "wednesday", startTime: "17:00", endTime: "20:00" },
      { day: "friday", startTime: "17:00", endTime: "20:00" },
    ],
    reviews: [
      {
        reviewerName: "Riya G.",
        reviewerType: "student",
        rating: 5,
        comment:
          "Vikrant sir's case studies made micro and macro click for me. CUET 99 percentile in Economics.",
      },
      {
        reviewerName: "Ashish T.",
        reviewerType: "parent",
        rating: 4,
        comment: "Punctual and prepared. Slightly pricey but you get what you pay for.",
      },
    ],
  },
];

async function main() {
  console.log("Clearing existing seed data...");
  await db.execute(sql`TRUNCATE TABLE tutor_verifications, tutor_invites, reviews, tutor_availability, tutor_subjects, tutors RESTART IDENTITY CASCADE`);

  for (const t of TUTORS) {
    const [tutor] = await db
      .insert(tutorsTable)
      .values({
        name: t.name,
        email: t.email,
        phone: t.phone,
        headline: t.headline,
        bio: t.bio,
        city: t.city,
        area: t.area,
        hourlyRate: String(t.hourlyRate),
        photoUrl: t.photoUrl,
        experienceYears: t.experienceYears,
        qualifications: t.qualifications,
        lessonTypes: t.lessonTypes,
        // Phase-2: tutors default to 'pending' in the schema. Seed fixtures
        // are pre-vetted demo data, so mark them verified so the public
        // listing stays populated after a reseed.
        verificationStatus: "verified",
        verifiedAt: new Date(),
      })
      .returning();
    if (!tutor) continue;

    if (t.subjects.length) {
      await db
        .insert(tutorSubjectsTable)
        .values(t.subjects.map((s) => ({ tutorId: tutor.id, ...s })));
    }
    if (t.availability.length) {
      await db
        .insert(tutorAvailabilityTable)
        .values(t.availability.map((a) => ({ tutorId: tutor.id, ...a })));
    }
    if (t.reviews.length) {
      await db
        .insert(reviewsTable)
        .values(t.reviews.map((r) => ({ tutorId: tutor.id, ...r })));
    }
    console.log(`Seeded ${tutor.name}`);
  }

  console.log("Done.");
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
