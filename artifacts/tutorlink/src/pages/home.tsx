import { useEffect } from "react";
import { Link } from "wouter";
import { Search, ArrowRight, CheckCircle2, Star, Users, MapPin, BookOpen, GraduationCap } from "lucide-react";
import { motion, useAnimation, useInView } from "framer-motion";
import { useRef } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";

import { useGetPlatformStats, useListFeaturedTutors, useListRecentReviews } from "@workspace/api-client-react";
import { TutorCard } from "@/components/tutor-card";
import { StarRating } from "@/components/star-rating";

function FadeIn({ children, delay = 0, className = "" }: { children: React.ReactNode, delay?: number, className?: string }) {
  const ref = useRef(null);
  const isInView = useInView(ref, { once: true, margin: "-100px" });
  const controls = useAnimation();

  useEffect(() => {
    if (isInView) {
      controls.start("visible");
    }
  }, [isInView, controls]);

  return (
    <motion.div
      ref={ref}
      variants={{
        hidden: { opacity: 0, y: 20 },
        visible: { opacity: 1, y: 0 }
      }}
      initial="hidden"
      animate={controls}
      transition={{ duration: 0.5, delay, ease: "easeOut" }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

function AnimatedCounter({ value }: { value: number }) {
  // Simple representation, could be improved with framer-motion if desired
  return <span>{value.toLocaleString()}</span>;
}

export default function Home() {
  const { data: stats } = useGetPlatformStats();
  const { data: featuredTutors } = useListFeaturedTutors();
  const { data: recentReviews } = useListRecentReviews();

  return (
    <div className="flex flex-col min-h-screen">
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-primary/5 pt-20 pb-32 lg:pt-32 lg:pb-48">
        <div className="absolute inset-0 z-0">
          <div className="absolute -top-[20%] -right-[10%] w-[70%] h-[70%] rounded-full bg-primary/10 blur-3xl opacity-50 pointer-events-none" />
          <div className="absolute top-[40%] -left-[10%] w-[50%] h-[50%] rounded-full bg-secondary/10 blur-3xl opacity-50 pointer-events-none" />
        </div>
        
        <div className="container mx-auto px-4 relative z-10">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            <div className="max-w-2xl">
              <FadeIn>
                <Badge className="mb-6 bg-primary/10 text-primary hover:bg-primary/20 border-0 px-3 py-1 text-sm font-medium">
                  Trusted by 10,000+ local families
                </Badge>
                <h1 className="text-5xl lg:text-7xl font-bold tracking-tight text-foreground mb-6 leading-[1.1]">
                  Find the perfect <span className="text-primary relative whitespace-nowrap">
                    tutor
                    <span className="absolute -bottom-2 left-0 w-full h-3 bg-secondary/30 -rotate-1" />
                  </span> near you.
                </h1>
                <p className="text-xl text-muted-foreground mb-8 leading-relaxed max-w-lg">
                  Connect with vetted, passionate educators for one-to-one, home, or online tuition. Boost grades and build confidence.
                </p>
                
                <div className="bg-background rounded-2xl p-2 shadow-xl shadow-primary/5 border border-border/50 max-w-xl flex flex-col sm:flex-row gap-2">
                  <div className="relative flex-1 flex items-center">
                    <Search className="absolute left-4 h-5 w-5 text-muted-foreground" />
                    <Input 
                      placeholder="What do you want to learn?" 
                      className="border-0 shadow-none focus-visible:ring-0 pl-12 h-12 text-base"
                    />
                  </div>
                  <div className="hidden sm:block w-px h-8 bg-border self-center" />
                  <div className="relative flex-1 flex items-center">
                    <MapPin className="absolute left-4 h-5 w-5 text-muted-foreground" />
                    <Input 
                      placeholder="City or postcode" 
                      className="border-0 shadow-none focus-visible:ring-0 pl-12 h-12 text-base"
                    />
                  </div>
                  <Button size="lg" className="h-12 px-8 rounded-xl font-semibold w-full sm:w-auto" asChild>
                    <Link href="/tutors">Search</Link>
                  </Button>
                </div>
              </FadeIn>
            </div>
            
            <FadeIn delay={0.2} className="relative hidden lg:block">
              <div className="relative rounded-3xl overflow-hidden shadow-2xl border-8 border-background bg-muted aspect-[4/3]">
                <img 
                  src="/images/hero.png" 
                  alt="Tutor helping a student" 
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent" />
                <div className="absolute bottom-6 left-6 right-6">
                  <div className="bg-background/95 backdrop-blur rounded-xl p-4 shadow-lg flex items-center gap-4">
                    <div className="bg-green-100 text-green-700 p-2 rounded-full">
                      <CheckCircle2 className="h-6 w-6" />
                    </div>
                    <div>
                      <p className="font-bold text-foreground text-sm">A* in A-Level Maths!</p>
                      <p className="text-xs text-muted-foreground">Thanks to Sarah's tutoring</p>
                    </div>
                  </div>
                </div>
              </div>
            </FadeIn>
          </div>
        </div>
      </section>

      {/* Stats Strip */}
      <section className="border-y bg-card py-10 relative z-20 -mt-10 mx-4 lg:mx-auto max-w-6xl rounded-2xl shadow-sm">
        <div className="container mx-auto px-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 text-center divide-x divide-border">
            <div className="flex flex-col items-center justify-center p-2">
              <div className="text-3xl font-bold text-primary mb-1">
                {stats ? <AnimatedCounter value={stats.tutorCount} /> : "..."}
              </div>
              <div className="text-sm font-medium text-muted-foreground uppercase tracking-wider">Expert Tutors</div>
            </div>
            <div className="flex flex-col items-center justify-center p-2">
              <div className="text-3xl font-bold text-primary mb-1">
                {stats ? <AnimatedCounter value={stats.subjectCount} /> : "..."}
              </div>
              <div className="text-sm font-medium text-muted-foreground uppercase tracking-wider">Subjects</div>
            </div>
            <div className="flex flex-col items-center justify-center p-2">
              <div className="text-3xl font-bold text-primary mb-1">
                {stats ? <AnimatedCounter value={stats.cityCount} /> : "..."}
              </div>
              <div className="text-sm font-medium text-muted-foreground uppercase tracking-wider">Cities</div>
            </div>
            <div className="flex flex-col items-center justify-center p-2">
              <div className="text-3xl font-bold text-primary mb-1 flex items-center gap-1">
                {stats ? stats.averageRating.toFixed(1) : "..."}
                <Star className="h-5 w-5 fill-primary text-primary" />
              </div>
              <div className="text-sm font-medium text-muted-foreground uppercase tracking-wider">Avg Rating</div>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Tutors */}
      <section className="py-24 bg-background">
        <div className="container mx-auto px-4">
          <FadeIn>
            <div className="flex flex-col md:flex-row md:items-end justify-between mb-12 gap-4">
              <div className="max-w-2xl">
                <h2 className="text-3xl font-bold mb-4">Meet our top-rated tutors</h2>
                <p className="text-lg text-muted-foreground">Hand-picked educators who consistently deliver outstanding results and rave reviews from students and parents.</p>
              </div>
              <Button variant="outline" className="shrink-0" asChild>
                <Link href="/tutors">
                  Browse all tutors <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
            </div>
          </FadeIn>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {featuredTutors ? featuredTutors.map((tutor, i) => (
              <FadeIn key={tutor.id} delay={i * 0.1}>
                <TutorCard tutor={tutor} />
              </FadeIn>
            )) : (
              [...Array(4)].map((_, i) => (
                <div key={i} className="h-[300px] bg-muted/50 rounded-xl animate-pulse" />
              ))
            )}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="py-24 bg-muted/30 border-y">
        <div className="container mx-auto px-4">
          <FadeIn className="text-center max-w-3xl mx-auto mb-16">
            <h2 className="text-3xl font-bold mb-4">How TutorLink works</h2>
            <p className="text-lg text-muted-foreground">We've made finding the right tutor and managing lessons as simple as possible.</p>
          </FadeIn>

          <div className="grid md:grid-cols-3 gap-12 max-w-5xl mx-auto">
            <FadeIn delay={0.1} className="relative">
              <div className="bg-background w-16 h-16 rounded-2xl flex items-center justify-center shadow-md mb-6 relative z-10 border border-primary/20">
                <Search className="h-8 w-8 text-primary" />
              </div>
              <h3 className="text-xl font-bold mb-3">1. Search & Filter</h3>
              <p className="text-muted-foreground">Browse our community of verified tutors. Filter by subject, level, location, and price to find your perfect match.</p>
              <div className="hidden md:block absolute top-8 left-20 right-0 h-0.5 bg-gradient-to-r from-primary/30 to-transparent z-0" />
            </FadeIn>
            
            <FadeIn delay={0.2} className="relative">
              <div className="bg-background w-16 h-16 rounded-2xl flex items-center justify-center shadow-md mb-6 relative z-10 border border-primary/20">
                <Users className="h-8 w-8 text-primary" />
              </div>
              <h3 className="text-xl font-bold mb-3">2. Connect & Book</h3>
              <p className="text-muted-foreground">Check their availability calendar, read reviews from other parents, and reach out to book your first session.</p>
              <div className="hidden md:block absolute top-8 left-20 right-0 h-0.5 bg-gradient-to-r from-primary/30 to-transparent z-0" />
            </FadeIn>
            
            <FadeIn delay={0.3}>
              <div className="bg-background w-16 h-16 rounded-2xl flex items-center justify-center shadow-md mb-6 relative z-10 border border-primary/20">
                <GraduationCap className="h-8 w-8 text-primary" />
              </div>
              <h3 className="text-xl font-bold mb-3">3. Learn & Succeed</h3>
              <p className="text-muted-foreground">Meet online, at your home, or in a public space. Track progress and watch confidence and grades improve.</p>
            </FadeIn>
          </div>
        </div>
      </section>

      {/* Recent Reviews */}
      <section className="py-24 bg-background">
        <div className="container mx-auto px-4">
          <FadeIn className="text-center mb-16">
            <h2 className="text-3xl font-bold mb-4">Don't just take our word for it</h2>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto">Real experiences from students and parents in your community.</p>
          </FadeIn>

          <div className="grid md:grid-cols-3 gap-6">
            {recentReviews ? recentReviews.map((review, i) => (
              <FadeIn key={review.id} delay={i * 0.1}>
                <Card className="h-full bg-card hover:shadow-md transition-shadow">
                  <CardContent className="p-6 flex flex-col h-full gap-4">
                    <StarRating rating={review.rating} />
                    <p className="italic text-foreground/90 flex-1 relative z-10">"{review.comment}"</p>
                    <div className="flex items-center gap-3 pt-4 border-t mt-auto">
                      <Avatar className="h-10 w-10 border">
                        <AvatarImage src={review.tutorPhotoUrl} />
                        <AvatarFallback>{review.tutorName.substring(0, 2)}</AvatarFallback>
                      </Avatar>
                      <div className="text-sm">
                        <p className="font-semibold">{review.reviewerName}</p>
                        <p className="text-muted-foreground text-xs">Tutored by {review.tutorName}</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </FadeIn>
            )) : null}
          </div>
        </div>
      </section>

      {/* CTA for Tutors */}
      <section className="py-24 bg-primary text-primary-foreground relative overflow-hidden">
        <div className="absolute inset-0 opacity-10 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-white to-transparent" />
        <div className="container mx-auto px-4 relative z-10">
          <FadeIn className="max-w-3xl mx-auto text-center">
            <BookOpen className="h-16 w-16 mx-auto mb-6 opacity-80" />
            <h2 className="text-3xl md:text-5xl font-bold mb-6">Are you a great teacher?</h2>
            <p className="text-xl opacity-90 mb-10 max-w-2xl mx-auto">
              Join TutorLink to reach more students, manage your schedule easily, and build a thriving tutoring business on your own terms.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Button size="lg" variant="secondary" className="h-14 px-8 text-lg font-semibold" asChild>
                <Link href="/register">Become a Tutor</Link>
              </Button>
              <Button size="lg" variant="outline" className="h-14 px-8 text-lg font-semibold bg-transparent border-primary-foreground/30 hover:bg-primary-foreground/10 text-primary-foreground" asChild>
                <Link href="/tutors">See how others do it</Link>
              </Button>
            </div>
          </FadeIn>
        </div>
      </section>
    </div>
  );
}
