import { Fragment, useState, useEffect } from "react";
import { useLocation, useSearch } from "wouter";
import { Search, Filter, SlidersHorizontal, MapPin, BookOpen, Star, User, Home, Monitor } from "lucide-react";
import { motion } from "framer-motion";

import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectSeparator, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Slider } from "@/components/ui/slider";
import { Checkbox } from "@/components/ui/checkbox";

import { useListTutors, useListCities, useListSubjects, ListTutorsLessonType, ListTutorsSort } from "@workspace/api-client-react";
import { TutorCard } from "@/components/tutor-card";
import { SUBJECT_GROUPS } from "@/lib/subject-options";

export default function Tutors() {
  const searchString = useSearch();
  const searchParams = new URLSearchParams(searchString);
  const [, setLocation] = useLocation();

  const initialQ = searchParams.get("q") || "";
  const initialCity = searchParams.get("city") || "";
  const initialSubject = searchParams.get("subject") || "";
  const initialLessonType = (searchParams.get("lessonType") as ListTutorsLessonType) || "";
  const initialMaxRate = searchParams.get("maxRate") ? parseInt(searchParams.get("maxRate")!) : undefined;
  const initialSort = (searchParams.get("sort") as ListTutorsSort) || "top_rated";

  const [q, setQ] = useState(initialQ);
  const [city, setCity] = useState(initialCity);
  const [subject, setSubject] = useState(initialSubject);
  const [lessonType, setLessonType] = useState<ListTutorsLessonType | "">(initialLessonType);
  const [maxRate, setMaxRate] = useState<number | undefined>(initialMaxRate);
  const [sort, setSort] = useState<ListTutorsSort>(initialSort);

  // Sync state to URL
  useEffect(() => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (city) params.set("city", city);
    if (subject) params.set("subject", subject);
    if (lessonType) params.set("lessonType", lessonType);
    if (maxRate) params.set("maxRate", maxRate.toString());
    if (sort && sort !== "top_rated") params.set("sort", sort);
    
    setLocation(`/tutors?${params.toString()}`, { replace: true });
  }, [q, city, subject, lessonType, maxRate, sort, setLocation]);

  const { data: tutors, isLoading } = useListTutors({
    q: q || undefined,
    city: city || undefined,
    subject: subject || undefined,
    lessonType: lessonType || undefined,
    maxRate: maxRate,
    sort: sort
  });

  const { data: cities } = useListCities();
  const { data: subjects } = useListSubjects();

  return (
    <div className="container mx-auto px-4 py-8 flex flex-col lg:flex-row gap-8">
      {/* Sidebar Filters - Desktop */}
      <div className="hidden lg:block w-64 shrink-0 space-y-8">
        <div>
          <h3 className="font-semibold text-lg mb-4 flex items-center"><Filter className="mr-2 h-5 w-5" /> Filters</h3>
          
          <div className="space-y-6">
            <div className="space-y-3">
              <label className="text-sm font-medium">City / Area</label>
              <Select value={city} onValueChange={setCity}>
                <SelectTrigger>
                  <SelectValue placeholder="All Cities" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Cities</SelectItem>
                  {cities?.map(c => (
                    <SelectItem key={c.city} value={c.city}>{c.city} ({c.tutorCount})</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-3">
              <label className="text-sm font-medium">Subject / Course / Exam</label>
              <Select value={subject} onValueChange={setSubject}>
                <SelectTrigger>
                  <SelectValue placeholder="All Subjects" />
                </SelectTrigger>
                <SelectContent className="max-h-[420px]">
                  <SelectItem value="all">All Subjects</SelectItem>
                  {(() => {
                    const knownSet = new Set(
                      SUBJECT_GROUPS.flatMap((g) => g.options.map((o) => o.toLowerCase())),
                    );
                    const extras = (subjects ?? []).filter(
                      (s) => !knownSet.has(s.subject.toLowerCase()),
                    );
                    return (
                      <>
                        {extras.length > 0 && (
                          <>
                            <SelectSeparator />
                            <SelectGroup>
                              <SelectLabel>Available from Tutors</SelectLabel>
                              {extras.map((s) => (
                                <SelectItem key={`x-${s.subject}`} value={s.subject}>
                                  {s.subject} ({s.tutorCount})
                                </SelectItem>
                              ))}
                            </SelectGroup>
                          </>
                        )}
                        {SUBJECT_GROUPS.map((group) => (
                          <Fragment key={group.label}>
                            <SelectSeparator />
                            <SelectGroup>
                              <SelectLabel>{group.label}</SelectLabel>
                              {group.options.map((opt) => (
                                <SelectItem key={`${group.label}-${opt}`} value={opt}>
                                  {opt}
                                </SelectItem>
                              ))}
                            </SelectGroup>
                          </Fragment>
                        ))}
                      </>
                    );
                  })()}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-3">
              <label className="text-sm font-medium">Lesson Type</label>
              <Select value={lessonType} onValueChange={(val) => setLessonType(val as any)}>
                <SelectTrigger>
                  <SelectValue placeholder="Any Type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Any Type</SelectItem>
                  <SelectItem value="one_to_one">One-to-one</SelectItem>
                  <SelectItem value="home">Home tuition</SelectItem>
                  <SelectItem value="online">Online</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-3">
              <div className="flex justify-between items-center">
                <label className="text-sm font-medium">Max Hourly Rate</label>
                <span className="text-sm text-muted-foreground">{maxRate ? `₹${maxRate}` : "Any"}</span>
              </div>
              <Slider
                value={[maxRate || 3000]}
                min={200}
                max={3000}
                step={100}
                onValueChange={([val]) => setMaxRate(val === 3000 ? undefined : val)}
              />
            </div>
            
            <Button variant="outline" className="w-full" onClick={() => {
              setQ(""); setCity(""); setSubject(""); setLessonType(""); setMaxRate(undefined);
            }}>
              Clear Filters
            </Button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 space-y-6">
        <div className="flex flex-col sm:flex-row gap-4 justify-between items-start sm:items-center">
          <div className="relative w-full sm:max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input 
              placeholder="Search by name or keyword..." 
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="pl-10"
            />
          </div>
          
          <div className="flex items-center gap-2 w-full sm:w-auto">
            {/* Mobile Filters Trigger */}
            <Sheet>
              <SheetTrigger asChild>
                <Button variant="outline" className="lg:hidden shrink-0">
                  <Filter className="h-4 w-4 mr-2" /> Filters
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="w-[80vw] sm:w-[350px] overflow-y-auto">
                <SheetHeader>
                  <SheetTitle>Filters</SheetTitle>
                </SheetHeader>
                <div className="space-y-6 py-6">
                  {/* Duplicate filters for mobile */}
                  <div className="space-y-3">
                    <label className="text-sm font-medium">City / Area</label>
                    <Select value={city} onValueChange={setCity}>
                      <SelectTrigger>
                        <SelectValue placeholder="All Cities" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Cities</SelectItem>
                        {cities?.map(c => (
                          <SelectItem key={c.city} value={c.city}>{c.city} ({c.tutorCount})</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  
                  {/* Add other filters similar to desktop */}
                </div>
              </SheetContent>
            </Sheet>

            <Select value={sort} onValueChange={(val) => setSort(val as any)}>
              <SelectTrigger className="w-full sm:w-[180px]">
                <SelectValue placeholder="Sort by" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="top_rated">Top Rated</SelectItem>
                <SelectItem value="lowest_price">Lowest Price</SelectItem>
                <SelectItem value="most_reviewed">Most Reviewed</SelectItem>
                <SelectItem value="newest">Newest</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Results */}
        <div>
          {isLoading ? (
            <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-6">
              {[...Array(6)].map((_, i) => (
                <div key={i} className="h-[300px] bg-muted/50 rounded-xl animate-pulse" />
              ))}
            </div>
          ) : tutors && tutors.length > 0 ? (
            <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-6">
              {tutors.map((tutor, i) => (
                <motion.div
                  key={tutor.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.05 }}
                >
                  <TutorCard tutor={tutor} />
                </motion.div>
              ))}
            </div>
          ) : (
            <div className="text-center py-20 bg-muted/20 rounded-2xl border border-dashed">
              <Search className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
              <h3 className="text-lg font-bold mb-2">No tutors found</h3>
              <p className="text-muted-foreground max-w-sm mx-auto mb-6">
                We couldn't find any tutors matching your current filters. Try adjusting your search criteria.
              </p>
              <Button variant="outline" onClick={() => {
                setQ(""); setCity(""); setSubject(""); setLessonType(""); setMaxRate(undefined);
              }}>
                Clear all filters
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
