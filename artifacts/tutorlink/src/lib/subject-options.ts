export type SubjectOption = { value: string; label: string };

export type SubGroup = {
  id: string;
  label: string;
  options: SubjectOption[];
};

export type Category = {
  id: string;
  label: string;
  /** Direct subject/exam list — used when there is no sub-category. */
  options?: SubjectOption[];
  /** Label for the sub-category dropdown when sub-groups are used (e.g. "Class", "Stream"). */
  subGroupLabel?: string;
  /** Label for the leaf dropdown (e.g. "Subject", "Exam", "Language"). */
  leafLabel?: string;
  /** Cascading sub-categories that each have their own leaf options. */
  subGroups?: SubGroup[];
};

export const CATEGORIES: Category[] = [
  {
    id: "school",
    label: "School Curriculum",
    subGroupLabel: "Class",
    leafLabel: "Subject",
    subGroups: [
      {
        id: "primary",
        label: "Class 1 – 5 (Primary)",
        options: [
          { value: "Mathematics", label: "Mathematics" },
          { value: "English", label: "English" },
          { value: "EVS", label: "EVS" },
          { value: "Hindi", label: "Hindi" },
          { value: "General Knowledge", label: "General Knowledge" },
        ],
      },
      {
        id: "middle",
        label: "Class 6 – 8 (Middle)",
        options: [
          { value: "Mathematics", label: "Mathematics" },
          { value: "Science", label: "Science" },
          { value: "English", label: "English" },
          { value: "Hindi", label: "Hindi" },
          { value: "Sanskrit", label: "Sanskrit" },
          { value: "Social Studies", label: "Social Studies" },
          { value: "Computer", label: "Computer" },
        ],
      },
      {
        id: "secondary",
        label: "Class 9 – 10 (Secondary)",
        options: [
          { value: "Mathematics", label: "Mathematics" },
          { value: "Physics", label: "Physics" },
          { value: "Chemistry", label: "Chemistry" },
          { value: "Biology", label: "Biology" },
          { value: "English", label: "English" },
          { value: "Hindi", label: "Hindi" },
          { value: "Sanskrit", label: "Sanskrit" },
          { value: "History", label: "History" },
          { value: "Geography", label: "Geography" },
          { value: "Civics", label: "Civics" },
          { value: "Economics", label: "Economics" },
          { value: "Computer Science", label: "Computer Science" },
        ],
      },
      {
        id: "higher_secondary",
        label: "Class 11 – 12 (Higher Secondary)",
        options: [
          { value: "Mathematics", label: "Mathematics" },
          { value: "Physics", label: "Physics" },
          { value: "Chemistry", label: "Chemistry" },
          { value: "Biology", label: "Biology" },
          { value: "English", label: "English" },
          { value: "English Literature", label: "English Literature" },
          { value: "Accountancy", label: "Accountancy" },
          { value: "Business Studies", label: "Business Studies" },
          { value: "Economics", label: "Economics" },
          { value: "Computer Science", label: "Computer Science" },
          { value: "Political Science", label: "Political Science" },
          { value: "History", label: "History" },
          { value: "Geography", label: "Geography" },
          { value: "Psychology", label: "Psychology" },
          { value: "Hindi", label: "Hindi" },
        ],
      },
    ],
  },
  {
    id: "engineering_entrance",
    label: "Engineering Entrance",
    leafLabel: "Exam",
    options: [
      { value: "JEE Mains", label: "JEE Mains" },
      { value: "JEE Advanced", label: "JEE Advanced" },
      { value: "BITSAT", label: "BITSAT" },
      { value: "VITEEE", label: "VITEEE" },
      { value: "MHT-CET", label: "MHT-CET" },
      { value: "KCET", label: "KCET" },
      { value: "EAMCET", label: "EAMCET" },
      { value: "WBJEE", label: "WBJEE" },
    ],
  },
  {
    id: "medical_entrance",
    label: "Medical Entrance",
    leafLabel: "Exam",
    options: [
      { value: "NEET-UG", label: "NEET-UG" },
      { value: "NEET-PG", label: "NEET-PG" },
      { value: "AIIMS", label: "AIIMS" },
      { value: "JIPMER", label: "JIPMER" },
    ],
  },
  {
    id: "management_commerce",
    label: "Management & Commerce Entrance",
    leafLabel: "Exam",
    options: [
      { value: "CAT", label: "CAT" },
      { value: "XAT", label: "XAT" },
      { value: "MAT", label: "MAT" },
      { value: "CMAT", label: "CMAT" },
      { value: "CA Foundation", label: "CA Foundation" },
      { value: "CA Intermediate", label: "CA Intermediate" },
      { value: "CA Final", label: "CA Final" },
      { value: "CS Foundation", label: "CS Foundation" },
      { value: "CMA", label: "CMA" },
    ],
  },
  {
    id: "civil_services",
    label: "Civil Services & Government",
    leafLabel: "Exam",
    options: [
      { value: "UPSC CSE", label: "UPSC CSE" },
      { value: "SSC CGL", label: "SSC CGL" },
      { value: "SSC CHSL", label: "SSC CHSL" },
      { value: "Bank PO", label: "Bank PO" },
      { value: "RBI Grade B", label: "RBI Grade B" },
      { value: "State PSC", label: "State PSC" },
      { value: "RRB NTPC", label: "RRB NTPC" },
    ],
  },
  {
    id: "law_entrance",
    label: "Law Entrance",
    leafLabel: "Exam",
    options: [
      { value: "CLAT", label: "CLAT" },
      { value: "AILET", label: "AILET" },
      { value: "LSAT India", label: "LSAT India" },
    ],
  },
  {
    id: "study_abroad",
    label: "Study Abroad Tests",
    leafLabel: "Test",
    options: [
      { value: "IELTS", label: "IELTS" },
      { value: "TOEFL", label: "TOEFL" },
      { value: "PTE", label: "PTE" },
      { value: "GRE", label: "GRE" },
      { value: "GMAT", label: "GMAT" },
      { value: "SAT", label: "SAT" },
      { value: "ACT", label: "ACT" },
      { value: "Duolingo English Test", label: "Duolingo English Test" },
    ],
  },
  {
    id: "languages",
    label: "Languages",
    leafLabel: "Language",
    options: [
      { value: "Spoken English", label: "Spoken English" },
      { value: "French", label: "French" },
      { value: "German", label: "German" },
      { value: "Spanish", label: "Spanish" },
      { value: "Japanese", label: "Japanese" },
      { value: "Mandarin", label: "Mandarin" },
      { value: "Arabic", label: "Arabic" },
      { value: "Hindi", label: "Hindi" },
      { value: "Sanskrit", label: "Sanskrit" },
    ],
  },
  {
    id: "higher_education",
    label: "Higher Education / Degrees",
    subGroupLabel: "Stream",
    leafLabel: "Degree",
    subGroups: [
      {
        id: "engineering",
        label: "Engineering",
        options: [
          { value: "B.Tech / B.E.", label: "B.Tech / B.E." },
          { value: "M.Tech", label: "M.Tech" },
        ],
      },
      {
        id: "science",
        label: "Science",
        options: [
          { value: "B.Sc", label: "B.Sc" },
          { value: "M.Sc", label: "M.Sc" },
        ],
      },
      {
        id: "commerce",
        label: "Commerce",
        options: [
          { value: "B.Com", label: "B.Com" },
          { value: "M.Com", label: "M.Com" },
        ],
      },
      {
        id: "arts",
        label: "Arts",
        options: [
          { value: "B.A.", label: "B.A." },
          { value: "M.A.", label: "M.A." },
        ],
      },
      {
        id: "management",
        label: "Management",
        options: [
          { value: "BBA", label: "BBA" },
          { value: "MBA", label: "MBA" },
        ],
      },
      {
        id: "computing",
        label: "Computer Applications",
        options: [
          { value: "BCA", label: "BCA" },
          { value: "MCA", label: "MCA" },
        ],
      },
      {
        id: "research",
        label: "Research",
        options: [{ value: "PhD Coursework", label: "PhD Coursework" }],
      },
    ],
  },
  {
    id: "skills_hobbies",
    label: "Skills & Hobbies",
    subGroupLabel: "Area",
    leafLabel: "Topic",
    subGroups: [
      {
        id: "tech",
        label: "Tech & Coding",
        options: [
          { value: "Coding & Programming", label: "Coding & Programming" },
          { value: "Web Development", label: "Web Development" },
          { value: "Mobile App Development", label: "Mobile App Development" },
          { value: "Data Science", label: "Data Science" },
          { value: "Machine Learning", label: "Machine Learning" },
        ],
      },
      {
        id: "arts_creativity",
        label: "Arts & Creativity",
        options: [
          { value: "Drawing & Painting", label: "Drawing & Painting" },
          { value: "Music (Vocal)", label: "Music (Vocal)" },
          { value: "Music (Instrumental)", label: "Music (Instrumental)" },
          { value: "Photography", label: "Photography" },
        ],
      },
      {
        id: "personal_development",
        label: "Personal Development",
        options: [
          { value: "Public Speaking", label: "Public Speaking" },
          { value: "Soft Skills", label: "Soft Skills" },
          { value: "Chess", label: "Chess" },
        ],
      },
    ],
  },
];

export function findCategory(id: string | undefined | null): Category | undefined {
  if (!id) return undefined;
  return CATEGORIES.find((c) => c.id === id);
}

export function findSubGroup(
  category: Category | undefined,
  subGroupId: string | undefined | null,
): SubGroup | undefined {
  if (!category || !subGroupId || !category.subGroups) return undefined;
  return category.subGroups.find((g) => g.id === subGroupId);
}

export function getLeafOptions(
  category: Category | undefined,
  subGroup: SubGroup | undefined,
): SubjectOption[] {
  if (!category) return [];
  if (category.subGroups && category.subGroups.length > 0) {
    return subGroup?.options ?? [];
  }
  return category.options ?? [];
}
