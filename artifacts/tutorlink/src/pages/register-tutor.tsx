import { useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "wouter";
import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import {
  User,
  BookOpen,
  MapPin,
  Clock,
  Plus,
  Trash2,
  CheckCircle2,
  Monitor,
  Home,
  ChevronRight,
  Ticket,
  ShieldCheck,
  AlertTriangle,
  LogIn,
  Loader2,
  FileWarning,
  Hourglass,
} from "lucide-react";
import { motion } from "framer-motion";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Separator } from "@/components/ui/separator";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { useAuth } from "@/hooks/use-auth";
import { useQueryClient } from "@tanstack/react-query";

import {
  useCreateTutor,
  useLookupInvite,
  useSubmitTutorVerification,
  getLookupInviteQueryKey,
  getGetCurrentUserQueryKey,
  LessonType,
} from "@workspace/api-client-react";
import type {
  InvitePublicLookup,
  LookupInviteQueryError,
} from "@workspace/api-client-react";
import type { UseQueryResult } from "@tanstack/react-query";
import {
  DegreeCertUploader,
  type UploadedFile,
} from "@/components/degree-cert-uploader";

// Fallback images for demo purposes
const DEMO_IMAGES = [
  "/images/tutor-1.png",
  "/images/tutor-2.png",
  "/images/tutor-3.png",
  "/images/tutor-4.png",
];

const registerSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  email: z.string().email("Please enter a valid email address"),
  phone: z.string().min(5, "Please enter a valid phone number"),
  headline: z.string().min(4, "Headline must be at least 4 characters"),
  bio: z.string().min(10, "Bio must be at least 10 characters"),
  photoUrl: z
    .string()
    .url("Please enter a valid image URL")
    .optional()
    .or(z.literal("")),

  qualifications: z.string().min(2, "Please enter your qualifications"),
  experienceYears: z.coerce.number().min(0, "Experience must be 0 or greater"),
  hourlyRate: z.coerce.number().min(1, "Hourly rate must be greater than 0"),

  city: z.string().min(2, "City must be at least 2 characters"),
  area: z.string().min(2, "Area must be at least 2 characters"),

  lessonTypes: z
    .array(z.enum(["one_to_one", "home", "online"]))
    .min(1, "Select at least one lesson type"),

  subjects: z
    .array(
      z.object({
        subject: z.string().min(1, "Subject is required"),
        level: z.string().min(1, "Level is required"),
      }),
    )
    .min(1, "Add at least one subject"),

  availability: z
    .array(
      z.object({
        day: z.enum([
          "monday",
          "tuesday",
          "wednesday",
          "thursday",
          "friday",
          "saturday",
          "sunday",
        ]),
        startTime: z
          .string()
          .regex(/^([01]\d|2[0-3]):([0-5]\d)$/, "Invalid time format (HH:MM)"),
        endTime: z
          .string()
          .regex(/^([01]\d|2[0-3]):([0-5]\d)$/, "Invalid time format (HH:MM)"),
      }),
    )
    .min(1, "Add at least one availability slot"),
});

type FormValues = z.infer<typeof registerSchema>;

type Phase = "token" | "signin" | "profile" | "success";

export default function RegisterTutor() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const { user, isLoading: authLoading, openSignIn } = useAuth();
  const queryClient = useQueryClient();

  // ── 1. token from URL ?token=… ────────────────────────────────────────
  const initialToken = useMemo(() => {
    if (typeof window === "undefined") return "";
    const url = new URL(window.location.href);
    return url.searchParams.get("token") ?? "";
  }, []);
  const [tokenInput, setTokenInput] = useState(initialToken);
  const [confirmedToken, setConfirmedToken] = useState<string>(initialToken);

  // ── 2. invite validation ──────────────────────────────────────────────
  const inviteQuery = useLookupInvite(confirmedToken, {
    query: {
      enabled: confirmedToken.length >= 16,
      queryKey: getLookupInviteQueryKey(confirmedToken),
      retry: false,
      staleTime: 30_000,
    },
  });

  // ── 3. phase state machine ────────────────────────────────────────────
  // (separate from form step so we can interleave sign-in)
  const [phase, setPhase] = useState<Phase>(initialToken ? "token" : "token");
  const [step, setStep] = useState(1);
  const [createdTutorId, setCreatedTutorId] = useState<number | null>(null);
  const [degreeCert, setDegreeCert] = useState<UploadedFile | null>(null);

  // Auto-advance from sign-in once user signs in
  useEffect(() => {
    if (phase === "signin" && user) setPhase("profile");
  }, [phase, user]);

  const createTutor = useCreateTutor();
  const submitVerification = useSubmitTutorVerification();

  const form = useForm<FormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      name: "",
      email: "",
      phone: "",
      headline: "",
      bio: "",
      photoUrl: DEMO_IMAGES[Math.floor(Math.random() * DEMO_IMAGES.length)],
      qualifications: "",
      experienceYears: 0,
      hourlyRate: 800,
      city: "",
      area: "",
      lessonTypes: ["online"],
      subjects: [{ subject: "", level: "" }],
      availability: [{ day: "monday", startTime: "09:00", endTime: "17:00" }],
    },
    mode: "onChange",
  });

  // Pre-fill phone from session once we reach the profile phase.
  useEffect(() => {
    if (phase === "profile" && user) {
      if (!form.getValues("phone") && user.phone) {
        form.setValue("phone", user.phone);
      }
      if (!form.getValues("name") && user.name) {
        form.setValue("name", user.name);
      }
      if (!form.getValues("email") && user.email) {
        form.setValue("email", user.email);
      }
    }
  }, [phase, user, form]);

  const {
    fields: subjectFields,
    append: appendSubject,
    remove: removeSubject,
  } = useFieldArray({ control: form.control, name: "subjects" });

  const {
    fields: availabilityFields,
    append: appendAvailability,
    remove: removeAvailability,
  } = useFieldArray({ control: form.control, name: "availability" });

  // ── handlers ─────────────────────────────────────────────────────────
  function confirmToken() {
    const t = tokenInput.trim();
    if (t.length < 16) {
      toast({
        title: "That doesn't look like an invite token",
        description: "Tokens are 64 hex characters long.",
        variant: "destructive",
      });
      return;
    }
    setConfirmedToken(t);
  }

  function proceedFromToken() {
    if (!inviteQuery.data?.valid) return;
    if (user) {
      setPhase("profile");
    } else {
      setPhase("signin");
      openSignIn("default");
    }
  }

  async function onSubmitProfile(data: FormValues) {
    if (!confirmedToken) {
      toast({ title: "Invite token missing", variant: "destructive" });
      return;
    }
    if (!degreeCert) {
      toast({
        title: "Degree certificate required",
        description: "Please upload a scan of your degree before submitting.",
        variant: "destructive",
      });
      return;
    }
    try {
      const created = await createTutor.mutateAsync({
        data: {
          inviteToken: confirmedToken,
          name: data.name,
          email: data.email,
          phone: data.phone,
          headline: data.headline,
          bio: data.bio,
          city: data.city,
          area: data.area,
          hourlyRate: data.hourlyRate,
          photoUrl: data.photoUrl || undefined,
          experienceYears: data.experienceYears,
          qualifications: data.qualifications,
          lessonTypes: data.lessonTypes,
          subjects: data.subjects,
          availability: data.availability,
        },
      });
      // Submit the degree certificate as a verification document (pending).
      await submitVerification.mutateAsync({
        tutorId: created.id,
        data: {
          kind: "degree",
          provider: "upload",
          objectPath: degreeCert.objectPath,
          fileName: degreeCert.fileName,
        },
      });
      // Refresh the session — it now exposes ownedTutorId.
      queryClient.invalidateQueries({ queryKey: getGetCurrentUserQueryKey() });
      setCreatedTutorId(created.id);
      setPhase("success");
      window.scrollTo(0, 0);
    } catch (err: any) {
      const code = err?.data?.code;
      const message =
        err?.data?.error ??
        "There was an error creating your profile. Please try again.";
      if (code === "INVITE_NOT_FOUND" || code === "INVITE_REVOKED") {
        // Send the user back to fix the token.
        setConfirmedToken("");
        setPhase("token");
      }
      toast({
        title: "Registration failed",
        description: message,
        variant: "destructive",
      });
    }
  }

  const triggerValidationAndNext = async (
    fieldsToValidate: (keyof FormValues)[],
  ) => {
    const isValid = await form.trigger(fieldsToValidate);
    if (isValid) {
      setStep(step + 1);
      window.scrollTo(0, 0);
    }
  };

  const nextStep = () => {
    if (step === 1) {
      triggerValidationAndNext([
        "name",
        "email",
        "phone",
        "headline",
        "bio",
        "photoUrl",
        "city",
        "area",
      ]);
    } else if (step === 2) {
      triggerValidationAndNext([
        "qualifications",
        "experienceYears",
        "hourlyRate",
        "subjects",
      ]);
    } else {
      setStep(step + 1);
    }
  };

  const prevStep = () => {
    setStep(step - 1);
    window.scrollTo(0, 0);
  };

  // ── UI ──────────────────────────────────────────────────────────────
  return (
    <div className="container mx-auto px-4 py-12 max-w-3xl">
      <div className="text-center mb-10">
        <h1 className="text-3xl md:text-4xl font-bold mb-4">Become a Tutor</h1>
        <p className="text-muted-foreground text-lg">
          TutorLink is invite-only — paste your admin invite token to get
          started.
        </p>
      </div>

      {phase === "token" && (
        <TokenStep
          tokenInput={tokenInput}
          onChange={setTokenInput}
          onConfirm={confirmToken}
          onProceed={proceedFromToken}
          inviteQuery={inviteQuery}
          confirmedToken={confirmedToken}
        />
      )}

      {phase === "signin" && (
        <Card className="shadow-sm border-border">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <LogIn className="h-5 w-5 text-primary" /> Sign in to continue
            </CardTitle>
            <CardDescription>
              We need to know who's claiming this invite. Sign in with your
              phone number — it'll be linked to your tutor profile.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Alert>
              <ShieldCheck className="h-4 w-4" />
              <AlertTitle>Invite confirmed</AlertTitle>
              <AlertDescription>
                Your invite is valid. Please complete sign-in in the popup. If
                it didn't open, click the button below.
              </AlertDescription>
            </Alert>
            <Button onClick={() => openSignIn("default")} disabled={authLoading}>
              {authLoading ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <LogIn className="h-4 w-4 mr-2" />
              )}
              Open sign-in
            </Button>
          </CardContent>
        </Card>
      )}

      {phase === "profile" && user && (
        <ProfileWizard
          form={form}
          step={step}
          nextStep={nextStep}
          prevStep={prevStep}
          subjectFields={subjectFields}
          appendSubject={() => appendSubject({ subject: "", level: "" })}
          removeSubject={removeSubject}
          availabilityFields={availabilityFields}
          appendAvailability={() =>
            appendAvailability({
              day: "monday",
              startTime: "09:00",
              endTime: "17:00",
            })
          }
          removeAvailability={removeAvailability}
          degreeCert={degreeCert}
          onDegreeUpload={setDegreeCert}
          submitting={createTutor.isPending || submitVerification.isPending}
          onSubmit={onSubmitProfile}
        />
      )}

      {phase === "success" && createdTutorId && (
        <Card className="shadow-sm border-emerald-200 bg-emerald-50/50 dark:bg-emerald-950/20 dark:border-emerald-900">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-emerald-800 dark:text-emerald-200">
              <CheckCircle2 className="h-6 w-6" /> Profile submitted!
            </CardTitle>
            <CardDescription>
              Thanks {user?.name}. Your profile is now in the moderation queue.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-start gap-3 p-4 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 rounded-md">
              <Hourglass className="h-5 w-5 text-amber-700 dark:text-amber-300 shrink-0 mt-0.5" />
              <div className="text-sm">
                <p className="font-semibold text-amber-900 dark:text-amber-100">
                  Pending verification
                </p>
                <p className="text-amber-800 dark:text-amber-200/90 mt-1">
                  Until an admin approves your degree certificate, your profile
                  is hidden from public search results. You can preview it from
                  your dashboard.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-3">
              <Button
                onClick={() => setLocation(`/tutors/${createdTutorId}`)}
                data-testid="button-view-my-profile"
              >
                Preview my profile <ChevronRight className="h-4 w-4 ml-1.5" />
              </Button>
              <Button variant="outline" asChild>
                <Link href="/tutors">Browse other tutors</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

// ── sub-components ────────────────────────────────────────────────────

function TokenStep(props: {
  tokenInput: string;
  onChange: (s: string) => void;
  onConfirm: () => void;
  onProceed: () => void;
  inviteQuery: UseQueryResult<InvitePublicLookup, LookupInviteQueryError>;
  confirmedToken: string;
}) {
  const { tokenInput, onChange, onConfirm, onProceed, inviteQuery, confirmedToken } =
    props;
  const checking = !!confirmedToken && inviteQuery.isFetching;
  const valid = !!inviteQuery.data?.valid;
  const errBody = inviteQuery.error as
    | { data?: { error?: string; code?: string } }
    | null
    | undefined;

  return (
    <Card className="shadow-sm border-border">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Ticket className="h-5 w-5 text-primary" /> Enter your invite token
        </CardTitle>
        <CardDescription>
          You received this token from a TutorLink admin. It's a 64-character
          string.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <label
            htmlFor="invite-token"
            className="text-sm font-medium leading-none"
          >
            Invite token
          </label>
          <Input
            id="invite-token"
            placeholder="Paste your invite token here"
            value={tokenInput}
            onChange={(e) => onChange(e.target.value)}
            autoComplete="off"
            spellCheck={false}
            className="font-mono text-xs"
            data-testid="input-invite-token"
          />
        </div>

        {!confirmedToken && (
          <Button
            onClick={onConfirm}
            disabled={tokenInput.trim().length < 16}
            data-testid="button-check-invite"
          >
            <ShieldCheck className="h-4 w-4 mr-2" /> Check invite
          </Button>
        )}

        {confirmedToken && checking && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> Verifying token…
          </div>
        )}

        {confirmedToken && !checking && valid && inviteQuery.data && (
          <Alert
            className="border-emerald-200 bg-emerald-50 dark:bg-emerald-950/30 dark:border-emerald-900"
            data-testid="invite-valid"
          >
            <ShieldCheck className="h-4 w-4 text-emerald-700 dark:text-emerald-300" />
            <AlertTitle className="text-emerald-900 dark:text-emerald-100">
              Invite valid
            </AlertTitle>
            <AlertDescription className="text-emerald-800 dark:text-emerald-200/90">
              Expires{" "}
              {new Date(inviteQuery.data.expiresAt).toLocaleDateString("en-IN")}
              .{" "}
              {inviteQuery.data.intendedFor && (
                <>
                  Intended for{" "}
                  <span className="font-medium">
                    {inviteQuery.data.intendedFor}
                  </span>
                  .
                </>
              )}
            </AlertDescription>
            <div className="mt-3">
              <Button onClick={onProceed} data-testid="button-proceed-invite">
                Continue <ChevronRight className="h-4 w-4 ml-1.5" />
              </Button>
            </div>
          </Alert>
        )}

        {confirmedToken && !checking && !valid && errBody && (
          <Alert variant="destructive" data-testid="invite-invalid">
            <AlertTriangle className="h-4 w-4" />
            <AlertTitle>Invite not usable</AlertTitle>
            <AlertDescription>
              {errBody.data?.error ??
                "We couldn't find that invite. Double-check the token or ask the admin to issue a new one."}
            </AlertDescription>
          </Alert>
        )}
      </CardContent>
    </Card>
  );
}

interface ProfileWizardProps {
  form: ReturnType<typeof useForm<FormValues>>;
  step: number;
  nextStep: () => void;
  prevStep: () => void;
  subjectFields: { id: string }[];
  appendSubject: () => void;
  removeSubject: (i: number) => void;
  availabilityFields: { id: string }[];
  appendAvailability: () => void;
  removeAvailability: (i: number) => void;
  degreeCert: UploadedFile | null;
  onDegreeUpload: (f: UploadedFile) => void;
  submitting: boolean;
  onSubmit: (v: FormValues) => void;
}

function ProfileWizard({
  form,
  step,
  nextStep,
  prevStep,
  subjectFields,
  appendSubject,
  removeSubject,
  availabilityFields,
  appendAvailability,
  removeAvailability,
  degreeCert,
  onDegreeUpload,
  submitting,
  onSubmit,
}: ProfileWizardProps) {
  return (
    <>
      <div className="mb-8 relative">
        <div className="absolute top-1/2 left-0 w-full h-1 bg-muted -translate-y-1/2 rounded-full overflow-hidden">
          <div
            className="h-full bg-primary transition-all duration-500 ease-in-out"
            style={{ width: `${((step - 1) / 2) * 100}%` }}
          />
        </div>
        <div className="relative flex justify-between z-10">
          {[
            { id: 1, icon: User, label: "Basics" },
            { id: 2, icon: BookOpen, label: "Credentials" },
            { id: 3, icon: Clock, label: "Availability" },
          ].map((s) => (
            <div key={s.id} className="flex flex-col items-center gap-2">
              <div
                className={`w-10 h-10 rounded-full flex items-center justify-center border-2 transition-colors ${
                  step >= s.id
                    ? "bg-primary border-primary text-primary-foreground"
                    : "bg-card border-muted text-muted-foreground"
                }`}
              >
                <s.icon className="h-5 w-5" />
              </div>
              <span
                className={`text-xs font-semibold ${
                  step >= s.id ? "text-primary" : "text-muted-foreground"
                }`}
              >
                {s.label}
              </span>
            </div>
          ))}
        </div>
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
          {step === 1 && (
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
            >
              <Card className="shadow-sm border-border">
                <CardHeader>
                  <CardTitle>Basic Information</CardTitle>
                  <CardDescription>
                    Tell us a bit about yourself and where you're located.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div className="grid sm:grid-cols-2 gap-6">
                    <FormField
                      control={form.control}
                      name="name"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Full Name</FormLabel>
                          <FormControl>
                            <Input placeholder="Jane Smith" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="email"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Email</FormLabel>
                          <FormControl>
                            <Input
                              placeholder="jane@example.com"
                              type="email"
                              {...field}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="phone"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Phone Number</FormLabel>
                          <FormControl>
                            <Input
                              placeholder="+91 98765 43210"
                              {...field}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="photoUrl"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Photo URL</FormLabel>
                          <FormControl>
                            <Input
                              placeholder="https://example.com/photo.jpg"
                              {...field}
                              value={field.value || ""}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <Separator />

                  <div className="grid sm:grid-cols-2 gap-6">
                    <FormField
                      control={form.control}
                      name="city"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>City</FormLabel>
                          <FormControl>
                            <Input placeholder="Bengaluru" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="area"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Area / Neighborhood</FormLabel>
                          <FormControl>
                            <Input placeholder="Indiranagar" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <Separator />

                  <FormField
                    control={form.control}
                    name="headline"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Profile Headline</FormLabel>
                        <FormDescription>
                          A catchy one-liner that appears in search results.
                        </FormDescription>
                        <FormControl>
                          <Input
                            placeholder="Passionate Math Tutor with 5+ Years Experience"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="bio"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>About Me</FormLabel>
                        <FormDescription>
                          Introduce yourself to potential students.
                        </FormDescription>
                        <FormControl>
                          <Textarea
                            placeholder="I've been teaching for..."
                            className="min-h-[150px]"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <div className="flex justify-end pt-4">
                    <Button type="button" onClick={nextStep} size="lg">
                      Next Step <ChevronRight className="ml-2 h-4 w-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          )}

          {step === 2 && (
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
            >
              <Card className="shadow-sm border-border">
                <CardHeader>
                  <CardTitle>Credentials & Subjects</CardTitle>
                  <CardDescription>
                    What do you teach and what are your qualifications?
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-8">
                  <div className="grid sm:grid-cols-2 gap-6">
                    <FormField
                      control={form.control}
                      name="experienceYears"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Years of Experience</FormLabel>
                          <FormControl>
                            <Input type="number" min="0" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="hourlyRate"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Hourly Rate (₹)</FormLabel>
                          <FormControl>
                            <Input type="number" min="1" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <FormField
                    control={form.control}
                    name="qualifications"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Qualifications</FormLabel>
                        <FormControl>
                          <Textarea
                            placeholder="BSc Mathematics, PGCE..."
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <Separator />

                  <div>
                    <div className="flex items-center justify-between mb-4">
                      <Label className="text-base">
                        Subjects Taught
                      </Label>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={appendSubject}
                      >
                        <Plus className="mr-2 h-4 w-4" /> Add Subject
                      </Button>
                    </div>
                    {form.formState.errors.subjects?.root && (
                      <p className="text-sm font-medium text-destructive mb-4">
                        {form.formState.errors.subjects.root.message}
                      </p>
                    )}
                    <div className="space-y-4">
                      {subjectFields.map((field, index) => (
                        <div
                          key={field.id}
                          className="flex gap-4 items-start"
                        >
                          <FormField
                            control={form.control}
                            name={`subjects.${index}.subject`}
                            render={({ field }) => (
                              <FormItem className="flex-1">
                                <FormControl>
                                  <Input
                                    placeholder="e.g. Mathematics"
                                    {...field}
                                  />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                          <FormField
                            control={form.control}
                            name={`subjects.${index}.level`}
                            render={({ field }) => (
                              <FormItem className="flex-1">
                                <FormControl>
                                  <Input
                                    placeholder="e.g. Class 10, JEE"
                                    {...field}
                                  />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => removeSubject(index)}
                            disabled={subjectFields.length === 1}
                            className="shrink-0 text-destructive hover:text-destructive hover:bg-destructive/10"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  </div>

                  <Separator />

                  <div className="space-y-3">
                    <div>
                      <Label className="text-base">
                        Degree certificate
                      </Label>
                      <p className="text-sm text-muted-foreground">
                        Upload a scanned copy of your highest degree (PDF or
                        image, max 10MB). Required for verification — your
                        profile won't go live until an admin reviews this
                        document.
                      </p>
                    </div>
                    <DegreeCertUploader onUploaded={onDegreeUpload} />
                    {!degreeCert && (
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <FileWarning className="h-3.5 w-3.5" />
                        Required to submit
                      </div>
                    )}
                  </div>

                  <div className="flex justify-between pt-4">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={prevStep}
                      size="lg"
                    >
                      Back
                    </Button>
                    <Button type="button" onClick={nextStep} size="lg">
                      Next Step <ChevronRight className="ml-2 h-4 w-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          )}

          {step === 3 && (
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
            >
              <Card className="shadow-sm border-border">
                <CardHeader>
                  <CardTitle>Teaching Logistics</CardTitle>
                  <CardDescription>
                    How and when do you teach?
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-8">
                  <FormField
                    control={form.control}
                    name="lessonTypes"
                    render={() => (
                      <FormItem>
                        <div className="mb-4">
                          <FormLabel className="text-base">
                            Lesson Types
                          </FormLabel>
                          <FormDescription>
                            Select all formats you offer.
                          </FormDescription>
                        </div>
                        <div className="grid sm:grid-cols-3 gap-4">
                          {[
                            { id: "one_to_one", label: "One-to-one", icon: User },
                            { id: "home", label: "Home tuition", icon: Home },
                            { id: "online", label: "Online", icon: Monitor },
                          ].map((item) => (
                            <FormField
                              key={item.id}
                              control={form.control}
                              name="lessonTypes"
                              render={({ field }) => {
                                const isChecked = field.value?.includes(
                                  item.id as LessonType,
                                );
                                return (
                                  <FormItem
                                    key={item.id}
                                    className="flex flex-row items-start space-x-3 space-y-0 rounded-md border p-4 shadow-sm relative cursor-pointer hover:bg-accent/5 transition-colors"
                                  >
                                    <FormControl>
                                      <Checkbox
                                        checked={isChecked}
                                        onCheckedChange={(checked) => {
                                          return checked
                                            ? field.onChange([
                                                ...field.value,
                                                item.id,
                                              ])
                                            : field.onChange(
                                                field.value?.filter(
                                                  (value) => value !== item.id,
                                                ),
                                              );
                                        }}
                                      />
                                    </FormControl>
                                    <div className="space-y-1 leading-none">
                                      <FormLabel className="flex items-center cursor-pointer">
                                        <item.icon className="h-4 w-4 mr-2 text-primary" />
                                        {item.label}
                                      </FormLabel>
                                    </div>
                                  </FormItem>
                                );
                              }}
                            />
                          ))}
                        </div>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <Separator />

                  <div>
                    <div className="flex items-center justify-between mb-4">
                      <Label className="text-base">Availability</Label>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={appendAvailability}
                      >
                        <Plus className="mr-2 h-4 w-4" /> Add Slot
                      </Button>
                    </div>
                    {form.formState.errors.availability?.root && (
                      <p className="text-sm font-medium text-destructive mb-4">
                        {form.formState.errors.availability.root.message}
                      </p>
                    )}
                    <div className="space-y-4">
                      {availabilityFields.map((field, index) => (
                        <div
                          key={field.id}
                          className="flex flex-col sm:flex-row gap-4 items-start sm:items-center bg-muted/20 p-4 rounded-lg border"
                        >
                          <FormField
                            control={form.control}
                            name={`availability.${index}.day`}
                            render={({ field }) => (
                              <FormItem className="w-full sm:w-[150px]">
                                <FormControl>
                                  <Select
                                    value={field.value}
                                    onValueChange={field.onChange}
                                  >
                                    <SelectTrigger>
                                      <SelectValue placeholder="Select day" />
                                    </SelectTrigger>
                                    <SelectContent>
                                      <SelectItem value="monday">
                                        Monday
                                      </SelectItem>
                                      <SelectItem value="tuesday">
                                        Tuesday
                                      </SelectItem>
                                      <SelectItem value="wednesday">
                                        Wednesday
                                      </SelectItem>
                                      <SelectItem value="thursday">
                                        Thursday
                                      </SelectItem>
                                      <SelectItem value="friday">
                                        Friday
                                      </SelectItem>
                                      <SelectItem value="saturday">
                                        Saturday
                                      </SelectItem>
                                      <SelectItem value="sunday">
                                        Sunday
                                      </SelectItem>
                                    </SelectContent>
                                  </Select>
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />

                          <div className="flex items-center gap-2 flex-1 w-full">
                            <FormField
                              control={form.control}
                              name={`availability.${index}.startTime`}
                              render={({ field }) => (
                                <FormItem className="flex-1">
                                  <FormControl>
                                    <Input type="time" {...field} />
                                  </FormControl>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />
                            <span className="text-muted-foreground text-sm font-medium px-2">
                              to
                            </span>
                            <FormField
                              control={form.control}
                              name={`availability.${index}.endTime`}
                              render={({ field }) => (
                                <FormItem className="flex-1">
                                  <FormControl>
                                    <Input type="time" {...field} />
                                  </FormControl>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />
                          </div>

                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => removeAvailability(index)}
                            disabled={availabilityFields.length === 1}
                            className="shrink-0 text-destructive hover:text-destructive hover:bg-destructive/10 self-end sm:self-auto"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  </div>

                  {!degreeCert && (
                    <Alert variant="destructive">
                      <FileWarning className="h-4 w-4" />
                      <AlertTitle>Degree certificate missing</AlertTitle>
                      <AlertDescription>
                        Go back to step 2 and upload your degree before
                        submitting — admin can't approve the profile without
                        it.
                      </AlertDescription>
                    </Alert>
                  )}

                  <div className="flex justify-between pt-4">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={prevStep}
                      size="lg"
                    >
                      Back
                    </Button>
                    <Button
                      type="submit"
                      size="lg"
                      disabled={submitting || !degreeCert}
                      data-testid="button-submit-tutor"
                    >
                      {submitting ? (
                        <>
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                          Submitting…
                        </>
                      ) : (
                        <>
                          Submit for verification{" "}
                          <CheckCircle2 className="ml-2 h-4 w-4" />
                        </>
                      )}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          )}
        </form>
      </Form>
    </>
  );
}
