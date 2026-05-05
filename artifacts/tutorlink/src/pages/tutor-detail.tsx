import { useState } from "react";
import { useRoute, Link } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useQueryClient } from "@tanstack/react-query";
import {
  MapPin, Clock, Calendar, CheckCircle2, Star, User, Home, Monitor,
  ArrowLeft, GraduationCap, BookOpen, MessageSquare, AlertCircle,
  ShieldCheck, Lock, Reply, Loader2,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Alert, AlertDescription } from "@/components/ui/alert";

import {
  useGetTutor,
  useListTutorReviews,
  useCreateTutorReview,
  useGetContactStatus,
  useContactTutor,
  useReplyToReview,
  getGetTutorQueryKey,
  getListTutorReviewsQueryKey,
  getListTutorsQueryKey,
  getGetPlatformStatsQueryKey,
  getGetContactStatusQueryKey,
  LessonType,
} from "@workspace/api-client-react";
import type { TrustTier } from "@workspace/api-client-react";
import { StarRating, InteractiveStarRating } from "@/components/star-rating";
import { TrustBadge } from "@/components/trust-badge";
import { useAuth } from "@/hooks/use-auth";
import { OwnerVerificationPanel } from "@/components/owner-verification-panel";

const formatCurrency = (value: number) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(value);

const formatLessonType = (type: LessonType) => {
  switch (type) {
    case "one_to_one": return "One-to-one";
    case "home": return "Home tuition";
    case "online": return "Online";
  }
};

const reviewSchema = z.object({
  reviewerType: z.enum(["student", "parent"]),
  rating: z.number().min(1).max(5),
  comment: z.string().min(10, "Tell us a little more — at least 10 characters."),
});

function formatRemaining(ms: number): string {
  if (ms <= 0) return "now";
  const days = Math.ceil(ms / (24 * 60 * 60 * 1000));
  if (days === 1) return "in less than a day";
  return `in ${days} days`;
}

export default function TutorDetail() {
  const [, params] = useRoute("/tutors/:id");
  const tutorId = params?.id ? parseInt(params.id) : 0;
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { user, openSignIn } = useAuth();

  const { data: tutor, isLoading: isLoadingTutor, error: tutorError } = useGetTutor(tutorId, {
    query: { enabled: !!tutorId, queryKey: getGetTutorQueryKey(tutorId) }
  });

  const { data: reviews, isLoading: isLoadingReviews } = useListTutorReviews(tutorId, {
    query: { enabled: !!tutorId, queryKey: getListTutorReviewsQueryKey(tutorId) }
  });

  const { data: contactStatus, refetch: refetchContact } = useGetContactStatus(tutorId, {
    query: {
      enabled: !!tutorId,
      queryKey: getGetContactStatusQueryKey(tutorId),
    },
  });

  const createReview = useCreateTutorReview();
  const contactTutor = useContactTutor();
  const replyMutation = useReplyToReview();
  const [replyOpen, setReplyOpen] = useState<number | null>(null);
  const [replyText, setReplyText] = useState("");

  const isOwner = !!user && !!tutor && user.ownedTutorId === tutor.id;

  const form = useForm<z.infer<typeof reviewSchema>>({
    resolver: zodResolver(reviewSchema),
    defaultValues: {
      reviewerType: "student",
      rating: 5,
      comment: "",
    }
  });

  const onSubmitReview = (values: z.infer<typeof reviewSchema>) => {
    createReview.mutate({
      tutorId,
      data: values
    }, {
      onSuccess: (created) => {
        toast({
          title: "Review submitted",
          description: created.status === "flagged"
            ? "Thanks! Our moderators will review and publish it shortly."
            : "Thank you for your feedback!",
        });
        form.reset();
        queryClient.invalidateQueries({ queryKey: getGetTutorQueryKey(tutorId) });
        queryClient.invalidateQueries({ queryKey: getListTutorReviewsQueryKey(tutorId) });
        queryClient.invalidateQueries({ queryKey: getListTutorsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetPlatformStatsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetContactStatusQueryKey(tutorId) });
      },
      onError: (err: any) => {
        toast({
          title: err?.data?.error ?? "Failed to submit review",
          variant: "destructive"
        });
      }
    });
  };

  const onContact = () => {
    if (!user) {
      openSignIn("contact");
      return;
    }
    if (isOwner) {
      toast({ title: "That's your own profile.", variant: "destructive" });
      return;
    }
    contactTutor.mutate({ tutorId }, {
      onSuccess: (status) => {
        const days = status.cooldownDays;
        toast({
          title: status.hasContacted ? "Contact recorded" : "Contact recorded",
          description: `You can leave a verified review ${formatRemaining(status.cooldownRemainingMs)} (${days}-day cooldown).`,
        });
        refetchContact();
      },
      onError: () => {
        toast({ title: "Couldn't record contact", variant: "destructive" });
      }
    });
  };

  const submitReply = (reviewId: number) => {
    if (replyText.trim().length < 4) {
      toast({ title: "Reply is too short", variant: "destructive" });
      return;
    }
    replyMutation.mutate({ reviewId, data: { body: replyText.trim() } }, {
      onSuccess: () => {
        toast({ title: "Reply posted" });
        setReplyOpen(null);
        setReplyText("");
        queryClient.invalidateQueries({ queryKey: getListTutorReviewsQueryKey(tutorId) });
      },
      onError: (err: any) => {
        toast({
          title: err?.data?.error ?? "Couldn't post reply",
          variant: "destructive",
        });
      }
    });
  };

  if (tutorError) {
    return (
      <div className="container mx-auto px-4 py-16 flex flex-col items-center justify-center text-center">
        <AlertCircle className="h-16 w-16 text-destructive mb-4" />
        <h2 className="text-2xl font-bold mb-2">Tutor Not Found</h2>
        <p className="text-muted-foreground mb-6">The tutor you're looking for doesn't exist or has been removed.</p>
        <Button asChild>
          <Link href="/tutors">Back to search</Link>
        </Button>
      </div>
    );
  }

  if (isLoadingTutor || !tutor) {
    return (
      <div className="container mx-auto px-4 py-8 max-w-6xl animate-pulse">
        <div className="h-8 w-32 bg-muted/50 rounded mb-8" />
        <div className="grid lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-8">
            <div className="flex gap-6">
              <div className="h-32 w-32 rounded-full bg-muted/50" />
              <div className="space-y-4 flex-1">
                <div className="h-10 w-2/3 bg-muted/50 rounded" />
                <div className="h-6 w-full bg-muted/50 rounded" />
                <div className="h-6 w-1/2 bg-muted/50 rounded" />
              </div>
            </div>
            <div className="h-64 w-full bg-muted/50 rounded-xl" />
          </div>
          <div className="h-96 w-full bg-muted/50 rounded-xl" />
        </div>
      </div>
    );
  }

  // Calculate review distribution from approved reviews
  const reviewDistribution = [5, 4, 3, 2, 1].map(stars => {
    const count = reviews?.filter(r => r.rating === stars).length || 0;
    const percentage = reviews?.length ? (count / reviews.length) * 100 : 0;
    return { stars, count, percentage };
  });

  const eligible = !!contactStatus?.eligibleToReview;
  const hasContacted = !!contactStatus?.hasContacted;
  const alreadyReviewed = !!contactStatus?.alreadyReviewed;
  const remaining = contactStatus?.cooldownRemainingMs ?? 0;

  return (
    <div className="bg-muted/10 min-h-screen pb-20">
      {/* Owner verification banner — only renders for the signed-in owner */}
      {isOwner && (
        <div className="container mx-auto px-4 max-w-6xl pt-6">
          <OwnerVerificationPanel tutorId={tutor.id} />
        </div>
      )}

      {/* Header Block */}
      <div className="bg-background border-b pt-8 pb-12">
        <div className="container mx-auto px-4 max-w-6xl">
          <Link href="/tutors" className="inline-flex items-center text-sm font-medium text-muted-foreground hover:text-primary transition-colors mb-8">
            <ArrowLeft className="mr-2 h-4 w-4" /> Back to search results
          </Link>

          <div className="flex flex-col md:flex-row gap-8 items-start">
            <Avatar className="h-32 w-32 border-4 border-background shadow-lg ring-1 ring-border/50">
              <AvatarImage src={tutor.photoUrl || undefined} alt={tutor.name} className="object-cover" />
              <AvatarFallback className="bg-primary/10 text-primary font-bold text-4xl">
                {tutor.name.substring(0, 2).toUpperCase()}
              </AvatarFallback>
            </Avatar>

            <div className="flex-1">
              <h1 className="text-3xl md:text-4xl font-bold text-foreground mb-2">{tutor.name}</h1>
              <p className="text-xl text-muted-foreground mb-4 font-medium">{tutor.headline}</p>

              <div className="flex flex-wrap items-center gap-y-3 gap-x-6 text-sm text-muted-foreground">
                <div className="flex items-center text-foreground font-medium bg-amber-100 text-amber-800 px-2 py-1 rounded-md">
                  <Star className="h-4 w-4 fill-current mr-1.5" />
                  {tutor.averageRating.toFixed(1)} ({tutor.reviewCount} verified)
                </div>
                <div className="flex items-center">
                  <MapPin className="h-4 w-4 mr-1.5 text-primary" />
                  {tutor.area}, {tutor.city}
                </div>
                <div className="flex items-center">
                  <Clock className="h-4 w-4 mr-1.5 text-primary" />
                  {tutor.experienceYears} years experience
                </div>
              </div>
            </div>

            <div className="md:text-right flex flex-col md:items-end w-full md:w-auto bg-primary/5 p-4 rounded-xl border border-primary/10">
              <div className="text-sm font-medium text-muted-foreground mb-1 uppercase tracking-wider">Hourly Rate</div>
              <div className="text-4xl font-bold text-primary mb-4">{formatCurrency(tutor.hourlyRate)}</div>
              {isOwner ? (
                <Badge variant="outline" className="self-end">This is your profile</Badge>
              ) : hasContacted ? (
                <Button size="lg" variant="outline" className="w-full md:w-auto px-8 font-semibold" disabled>
                  <CheckCircle2 className="h-4 w-4 mr-2 text-emerald-600" /> Contacted
                </Button>
              ) : (
                <Button
                  size="lg"
                  className="w-full md:w-auto px-8 font-semibold shadow-md shadow-primary/20"
                  onClick={onContact}
                  disabled={contactTutor.isPending}
                  data-testid="button-contact-tutor"
                >
                  {contactTutor.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : null}
                  Contact Tutor
                </Button>
              )}
              {!isOwner && hasContacted && !alreadyReviewed && (
                <div className="text-xs text-muted-foreground mt-2 max-w-[200px] text-right">
                  {eligible
                    ? "You can post a verified review now."
                    : `Verified review opens ${formatRemaining(remaining)}.`}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 max-w-6xl mt-8">
        <div className="grid lg:grid-cols-3 gap-8 items-start">
          <div className="lg:col-span-2">
            <Tabs defaultValue="about" className="w-full">
              <TabsList className="w-full justify-start border-b rounded-none h-12 bg-transparent p-0 space-x-6">
                <TabsTrigger value="about" className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:shadow-none data-[state=active]:bg-transparent px-0 text-base font-medium h-12">
                  About
                </TabsTrigger>
                <TabsTrigger value="subjects" className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:shadow-none data-[state=active]:bg-transparent px-0 text-base font-medium h-12">
                  Subjects & Methods
                </TabsTrigger>
                <TabsTrigger value="availability" className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:shadow-none data-[state=active]:bg-transparent px-0 text-base font-medium h-12">
                  Availability
                </TabsTrigger>
                <TabsTrigger value="reviews" className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:shadow-none data-[state=active]:bg-transparent px-0 text-base font-medium h-12">
                  Reviews ({tutor.reviewCount})
                </TabsTrigger>
              </TabsList>

              <div className="mt-8 space-y-8">
                <TabsContent value="about" className="space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-300">
                  <section>
                    <h2 className="text-2xl font-bold mb-4 flex items-center">
                      <User className="mr-2 h-6 w-6 text-primary" /> About Me
                    </h2>
                    <div className="prose prose-slate max-w-none prose-p:leading-relaxed text-muted-foreground bg-card p-6 md:p-8 rounded-2xl border shadow-sm">
                      {tutor.bio.split('\n').map((paragraph, i) => (
                        <p key={i} className="mb-4 last:mb-0">{paragraph}</p>
                      ))}
                    </div>
                  </section>

                  <section>
                    <h2 className="text-2xl font-bold mb-4 flex items-center">
                      <GraduationCap className="mr-2 h-6 w-6 text-primary" /> Qualifications & Experience
                    </h2>
                    <Card className="shadow-sm border-border overflow-hidden">
                      <CardContent className="p-0">
                        <div className="grid md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-border">
                          <div className="p-6 md:p-8 bg-muted/10">
                            <div className="text-sm font-medium text-muted-foreground uppercase tracking-wider mb-2">Qualifications</div>
                            <div className="font-medium whitespace-pre-wrap">{tutor.qualifications}</div>
                          </div>
                          <div className="p-6 md:p-8 bg-muted/10">
                            <div className="text-sm font-medium text-muted-foreground uppercase tracking-wider mb-2">Experience</div>
                            <div className="font-medium">{tutor.experienceYears} years of professional teaching/tutoring experience</div>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </section>
                </TabsContent>

                <TabsContent value="subjects" className="space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-300">
                  <section>
                    <h2 className="text-2xl font-bold mb-4 flex items-center">
                      <BookOpen className="mr-2 h-6 w-6 text-primary" /> Subjects Taught
                    </h2>
                    <Card className="shadow-sm border-border">
                      <CardContent className="p-6">
                        <div className="flex flex-wrap gap-3">
                          {tutor.subjects.map((sub, i) => (
                            <div key={i} className="bg-secondary/10 border border-secondary/20 rounded-xl px-4 py-3 flex flex-col">
                              <span className="font-bold text-foreground">{sub.subject}</span>
                              <span className="text-sm text-secondary-foreground font-medium">{sub.level}</span>
                            </div>
                          ))}
                        </div>
                      </CardContent>
                    </Card>
                  </section>

                  <section>
                    <h2 className="text-2xl font-bold mb-4 flex items-center">
                      <MapPin className="mr-2 h-6 w-6 text-primary" /> Teaching Methods
                    </h2>
                    <div className="grid sm:grid-cols-3 gap-4">
                      {["one_to_one", "home", "online"].map((type) => {
                        const isOffered = tutor.lessonTypes.includes(type as LessonType);
                        return (
                          <Card key={type} className={`shadow-sm ${isOffered ? 'border-primary/20 bg-primary/5' : 'bg-muted/30 border-dashed opacity-60'}`}>
                            <CardContent className="p-6 flex flex-col items-center text-center gap-3">
                              <div className={`p-3 rounded-full ${isOffered ? 'bg-primary/20 text-primary' : 'bg-muted text-muted-foreground'}`}>
                                {type === "one_to_one" && <User className="h-6 w-6" />}
                                {type === "home" && <Home className="h-6 w-6" />}
                                {type === "online" && <Monitor className="h-6 w-6" />}
                              </div>
                              <div>
                                <div className={`font-bold ${isOffered ? 'text-foreground' : 'text-muted-foreground'}`}>
                                  {formatLessonType(type as LessonType)}
                                </div>
                                {isOffered ? (
                                  <div className="text-xs font-medium text-primary mt-1 flex items-center justify-center">
                                    <CheckCircle2 className="h-3 w-3 mr-1" /> Offered
                                  </div>
                                ) : (
                                  <div className="text-xs font-medium text-muted-foreground mt-1">Not offered</div>
                                )}
                              </div>
                            </CardContent>
                          </Card>
                        );
                      })}
                    </div>
                  </section>
                </TabsContent>

                <TabsContent value="availability" className="animate-in fade-in slide-in-from-bottom-2 duration-300">
                  <section>
                    <h2 className="text-2xl font-bold mb-4 flex items-center">
                      <Calendar className="mr-2 h-6 w-6 text-primary" /> Typical Availability
                    </h2>
                    <Card className="shadow-sm border-border overflow-hidden">
                      <div className="divide-y divide-border">
                        {tutor.availability.length > 0 ? (
                          tutor.availability.map((slot, i) => (
                            <div key={i} className="flex flex-col sm:flex-row sm:items-center justify-between p-4 md:px-6 md:py-5 hover:bg-muted/30 transition-colors">
                              <div className="font-semibold text-lg capitalize mb-2 sm:mb-0 w-32">
                                {slot.day}
                              </div>
                              <div className="flex items-center text-muted-foreground bg-background border rounded-lg px-4 py-2 shadow-sm">
                                <Clock className="h-4 w-4 mr-2 text-primary" />
                                <span className="font-medium">{slot.startTime} &mdash; {slot.endTime}</span>
                              </div>
                            </div>
                          ))
                        ) : (
                          <div className="p-8 text-center text-muted-foreground">
                            No typical availability specified. Contact the tutor to arrange times.
                          </div>
                        )}
                      </div>
                    </Card>
                  </section>
                </TabsContent>

                <TabsContent value="reviews" className="space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-300">
                  <div className="grid md:grid-cols-12 gap-8">
                    <div className="md:col-span-5 bg-card p-6 md:p-8 rounded-2xl border shadow-sm h-fit sticky top-24">
                      <h3 className="text-xl font-bold mb-2">Verified rating</h3>
                      <p className="text-xs text-muted-foreground mb-6 flex items-start gap-1.5">
                        <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
                        <span>Only reviews from people who actually contacted this tutor count toward the public average.</span>
                      </p>
                      <div className="flex items-center gap-4 mb-8">
                        <div className="text-5xl font-bold text-foreground">{tutor.averageRating.toFixed(1)}</div>
                        <div>
                          <StarRating rating={tutor.averageRating} className="mb-1" />
                          <div className="text-sm text-muted-foreground font-medium">Based on {tutor.reviewCount} verified review{tutor.reviewCount === 1 ? "" : "s"}</div>
                        </div>
                      </div>

                      <div className="space-y-3">
                        {reviewDistribution.map((dist) => (
                          <div key={dist.stars} className="flex items-center gap-3 text-sm">
                            <div className="w-12 text-muted-foreground font-medium flex items-center justify-end">
                              {dist.stars} <Star className="h-3 w-3 ml-1" />
                            </div>
                            <div className="flex-1 h-2.5 bg-muted rounded-full overflow-hidden">
                              <div
                                className="h-full bg-amber-400 rounded-full"
                                style={{ width: `${dist.percentage}%` }}
                              />
                            </div>
                            <div className="w-8 text-right text-muted-foreground font-medium">{dist.count}</div>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="md:col-span-7 space-y-8">
                      <ReviewFormGate
                        signedIn={!!user}
                        isOwner={isOwner}
                        hasContacted={hasContacted}
                        eligible={eligible}
                        alreadyReviewed={alreadyReviewed}
                        remainingMs={remaining}
                        cooldownDays={contactStatus?.cooldownDays ?? 5}
                        onSignInClick={() => openSignIn("review")}
                        onContactClick={onContact}
                      >
                        <Card className="shadow-sm border-border bg-card">
                          <CardHeader className="bg-muted/30 border-b pb-4">
                            <CardTitle className="text-lg flex items-center gap-2">
                              <ShieldCheck className="h-5 w-5 text-emerald-600" />
                              Write a verified review
                            </CardTitle>
                            <CardDescription>
                              Posting as <span className="font-semibold">{user?.name}</span> · You'll get a "Booking-verified" badge.
                            </CardDescription>
                          </CardHeader>
                          <CardContent className="pt-6">
                            <Form {...form}>
                              <form onSubmit={form.handleSubmit(onSubmitReview)} className="space-y-5">
                                <FormField
                                  control={form.control}
                                  name="reviewerType"
                                  render={({ field }) => (
                                    <FormItem>
                                      <FormLabel>I am a...</FormLabel>
                                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                                        <FormControl>
                                          <SelectTrigger data-testid="select-reviewer-type">
                                            <SelectValue placeholder="Select type" />
                                          </SelectTrigger>
                                        </FormControl>
                                        <SelectContent>
                                          <SelectItem value="student">Student</SelectItem>
                                          <SelectItem value="parent">Parent</SelectItem>
                                        </SelectContent>
                                      </Select>
                                      <FormMessage />
                                    </FormItem>
                                  )}
                                />

                                <FormField
                                  control={form.control}
                                  name="rating"
                                  render={({ field }) => (
                                    <FormItem>
                                      <FormLabel>Rating</FormLabel>
                                      <FormControl>
                                        <InteractiveStarRating
                                          value={field.value}
                                          onChange={field.onChange}
                                        />
                                      </FormControl>
                                      <FormMessage />
                                    </FormItem>
                                  )}
                                />

                                <FormField
                                  control={form.control}
                                  name="comment"
                                  render={({ field }) => (
                                    <FormItem>
                                      <FormLabel>Review</FormLabel>
                                      <FormControl>
                                        <Textarea
                                          placeholder="How was your experience?"
                                          className="resize-none min-h-[100px]"
                                          {...field}
                                          data-testid="input-review-comment"
                                        />
                                      </FormControl>
                                      <FormMessage />
                                    </FormItem>
                                  )}
                                />

                                <Button
                                  type="submit"
                                  disabled={createReview.isPending}
                                  className="w-full sm:w-auto"
                                  data-testid="button-submit-review"
                                >
                                  {createReview.isPending ? "Submitting..." : "Submit Review"}
                                </Button>
                              </form>
                            </Form>
                          </CardContent>
                        </Card>
                      </ReviewFormGate>

                      <div className="space-y-4">
                        <h3 className="text-xl font-bold mb-6 flex items-center">
                          <MessageSquare className="mr-2 h-5 w-5 text-primary" /> All Reviews
                        </h3>
                        {isLoadingReviews ? (
                          <div className="space-y-4">
                            {[1, 2].map(i => (
                              <div key={i} className="h-32 bg-card rounded-xl border animate-pulse" />
                            ))}
                          </div>
                        ) : reviews && reviews.length > 0 ? (
                          <div className="space-y-4">
                            {reviews.map((review) => (
                              <Card key={review.id} className="shadow-sm border-border" data-testid={`review-${review.id}`}>
                                <CardContent className="p-6">
                                  <div className="flex justify-between items-start mb-4 gap-3">
                                    <div className="min-w-0">
                                      <div className="flex items-center gap-2 mb-1 flex-wrap">
                                        <span className="font-bold">{review.reviewerName}</span>
                                        <Badge variant="outline" className="text-[10px] uppercase tracking-wider bg-muted">
                                          {review.reviewerType}
                                        </Badge>
                                        <TrustBadge tier={review.trustTier as TrustTier} />
                                      </div>
                                      <div className="text-sm text-muted-foreground">
                                        {new Date(review.createdAt).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}
                                      </div>
                                    </div>
                                    <StarRating rating={review.rating} />
                                  </div>
                                  <p className="text-foreground/90 whitespace-pre-wrap">{review.comment}</p>

                                  {review.reply && (
                                    <div className="mt-4 ml-4 border-l-2 border-primary/30 pl-4 py-2 bg-primary/5 rounded-r-lg">
                                      <div className="text-xs font-semibold text-primary mb-1 flex items-center gap-1.5">
                                        <Reply className="h-3 w-3" /> {tutor.name} replied
                                      </div>
                                      <p className="text-sm whitespace-pre-wrap">{review.reply.body}</p>
                                      <div className="text-xs text-muted-foreground mt-1">
                                        {new Date(review.reply.createdAt).toLocaleDateString()}
                                      </div>
                                    </div>
                                  )}

                                  {isOwner && !review.reply && (
                                    <div className="mt-4">
                                      {replyOpen === review.id ? (
                                        <div className="space-y-2">
                                          <Textarea
                                            value={replyText}
                                            onChange={(e) => setReplyText(e.target.value)}
                                            placeholder="Write a public reply..."
                                            className="min-h-[80px]"
                                            data-testid={`reply-input-${review.id}`}
                                          />
                                          <div className="flex gap-2 justify-end">
                                            <Button
                                              size="sm"
                                              variant="outline"
                                              onClick={() => {
                                                setReplyOpen(null);
                                                setReplyText("");
                                              }}
                                            >
                                              Cancel
                                            </Button>
                                            <Button
                                              size="sm"
                                              onClick={() => submitReply(review.id)}
                                              disabled={replyMutation.isPending}
                                              data-testid={`reply-submit-${review.id}`}
                                            >
                                              Post reply
                                            </Button>
                                          </div>
                                        </div>
                                      ) : (
                                        <Button
                                          size="sm"
                                          variant="ghost"
                                          onClick={() => {
                                            setReplyOpen(review.id);
                                            setReplyText("");
                                          }}
                                          data-testid={`reply-button-${review.id}`}
                                        >
                                          <Reply className="h-3.5 w-3.5 mr-1.5" /> Reply
                                        </Button>
                                      )}
                                    </div>
                                  )}
                                </CardContent>
                              </Card>
                            ))}
                          </div>
                        ) : (
                          <div className="text-center py-12 bg-card rounded-xl border border-dashed">
                            <MessageSquare className="h-12 w-12 mx-auto text-muted-foreground/30 mb-3" />
                            <p className="text-muted-foreground font-medium">No reviews yet. Be the first!</p>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </TabsContent>
              </div>
            </Tabs>
          </div>

          {/* Right Column - Quick Info Sidebar */}
          <div className="hidden lg:block space-y-6 sticky top-24">
            <Card className="shadow-md border-border overflow-hidden border-t-4 border-t-primary">
              <CardHeader className="bg-muted/10 pb-4">
                <CardTitle className="text-xl">Quick Overview</CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <div className="divide-y divide-border">
                  <div className="p-5 flex items-center gap-4 hover:bg-muted/30 transition-colors">
                    <div className="bg-primary/10 p-3 rounded-xl text-primary">
                      <MapPin className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="text-sm text-muted-foreground font-medium mb-0.5">Location</div>
                      <div className="font-semibold">{tutor.area}, {tutor.city}</div>
                    </div>
                  </div>
                  <div className="p-5 flex items-center gap-4 hover:bg-muted/30 transition-colors">
                    <div className="bg-secondary/10 p-3 rounded-xl text-secondary">
                      <BookOpen className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="text-sm text-muted-foreground font-medium mb-0.5">Subjects</div>
                      <div className="font-semibold">{tutor.subjects.length} subjects offered</div>
                    </div>
                  </div>
                  <div className="p-5 flex items-center gap-4 hover:bg-muted/30 transition-colors">
                    <div className="bg-accent/10 p-3 rounded-xl text-accent-foreground">
                      <GraduationCap className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="text-sm text-muted-foreground font-medium mb-0.5">Experience</div>
                      <div className="font-semibold">{tutor.experienceYears} years</div>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Alert className="bg-primary/5 border-primary/20 text-primary-foreground/90">
              <ShieldCheck className="h-4 w-4 text-primary" />
              <AlertDescription className="text-sm text-foreground">
                Reviews are gated to real users who contacted this tutor — no anonymous fakes.
              </AlertDescription>
            </Alert>
          </div>
        </div>
      </div>
    </div>
  );
}

interface ReviewFormGateProps {
  signedIn: boolean;
  isOwner: boolean;
  hasContacted: boolean;
  eligible: boolean;
  alreadyReviewed: boolean;
  remainingMs: number;
  cooldownDays: number;
  onSignInClick: () => void;
  onContactClick: () => void;
  children: React.ReactNode;
}

function ReviewFormGate(props: ReviewFormGateProps) {
  const {
    signedIn, isOwner, hasContacted, eligible, alreadyReviewed,
    remainingMs, cooldownDays, onSignInClick, onContactClick, children,
  } = props;

  if (isOwner) {
    return (
      <Card className="border-dashed">
        <CardContent className="py-8 text-center text-sm text-muted-foreground">
          You can't review your own profile.
        </CardContent>
      </Card>
    );
  }

  if (!signedIn) {
    return (
      <GateNotice
        icon={<Lock className="h-5 w-5 text-primary" />}
        title="Sign in to leave a review"
        body="To keep ratings honest, only signed-in users who have contacted this tutor can post a review."
        cta={{ label: "Sign in", onClick: onSignInClick }}
      />
    );
  }

  if (alreadyReviewed) {
    return (
      <GateNotice
        icon={<CheckCircle2 className="h-5 w-5 text-emerald-600" />}
        title="You've already reviewed this tutor"
        body="Each user can leave one review per tutor."
      />
    );
  }

  if (!hasContacted) {
    return (
      <GateNotice
        icon={<MessageSquare className="h-5 w-5 text-primary" />}
        title="Contact this tutor first"
        body={`We only count reviews from people who actually reached out. Tap Contact Tutor, then come back after ${cooldownDays} days to leave a verified review.`}
        cta={{ label: "Contact this tutor", onClick: onContactClick }}
      />
    );
  }

  if (!eligible) {
    return (
      <GateNotice
        icon={<Clock className="h-5 w-5 text-primary" />}
        title="Cooldown in progress"
        body={`Your verified-review window opens ${formatRemaining(remainingMs)}. This cooldown ensures reviews reflect real experience.`}
      />
    );
  }

  return <>{children}</>;
}

function GateNotice({
  icon, title, body, cta,
}: {
  icon: React.ReactNode;
  title: string;
  body: string;
  cta?: { label: string; onClick: () => void };
}) {
  return (
    <Card className="border-dashed bg-muted/30" data-testid="review-gate">
      <CardContent className="py-8 px-6 flex flex-col sm:flex-row items-start gap-4">
        <div className="rounded-full bg-background border p-2.5 shrink-0">{icon}</div>
        <div className="flex-1">
          <div className="font-semibold mb-1">{title}</div>
          <p className="text-sm text-muted-foreground">{body}</p>
        </div>
        {cta && (
          <Button onClick={cta.onClick} className="shrink-0" data-testid="review-gate-cta">
            {cta.label}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
