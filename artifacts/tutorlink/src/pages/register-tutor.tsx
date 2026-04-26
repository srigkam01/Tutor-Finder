import { useState } from "react";
import { Link, useLocation } from "wouter";
import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { 
  User, BookOpen, MapPin, Clock, Plus, Trash2, 
  GraduationCap, CheckCircle2, Monitor, Home, ChevronRight
} from "lucide-react";
import { motion } from "framer-motion";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { Separator } from "@/components/ui/separator";

import { useCreateTutor, LessonType, DayOfWeek } from "@workspace/api-client-react";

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
  photoUrl: z.string().url("Please enter a valid image URL").optional().or(z.literal('')),
  
  qualifications: z.string().min(2, "Please enter your qualifications"),
  experienceYears: z.coerce.number().min(0, "Experience must be 0 or greater"),
  hourlyRate: z.coerce.number().min(1, "Hourly rate must be greater than 0"),
  
  city: z.string().min(2, "City must be at least 2 characters"),
  area: z.string().min(2, "Area must be at least 2 characters"),
  
  lessonTypes: z.array(z.enum(["one_to_one", "home", "online"])).min(1, "Select at least one lesson type"),
  
  subjects: z.array(z.object({
    subject: z.string().min(1, "Subject is required"),
    level: z.string().min(1, "Level is required")
  })).min(1, "Add at least one subject"),
  
  availability: z.array(z.object({
    day: z.enum(["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"]),
    startTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, "Invalid time format (HH:MM)"),
    endTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, "Invalid time format (HH:MM)")
  })).min(1, "Add at least one availability slot")
});

type FormValues = z.infer<typeof registerSchema>;

export default function RegisterTutor() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const createTutor = useCreateTutor();
  const [step, setStep] = useState(1);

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
      availability: [{ day: "monday", startTime: "09:00", endTime: "17:00" }]
    },
    mode: "onChange"
  });

  const { fields: subjectFields, append: appendSubject, remove: removeSubject } = useFieldArray({
    control: form.control,
    name: "subjects"
  });

  const { fields: availabilityFields, append: appendAvailability, remove: removeAvailability } = useFieldArray({
    control: form.control,
    name: "availability"
  });

  const onSubmit = (data: FormValues) => {
    createTutor.mutate({ data }, {
      onSuccess: (response) => {
        toast({
          title: "Registration successful!",
          description: "Welcome to TutorLink. Your profile is now live.",
        });
        setLocation(`/tutors/${response.id}`);
      },
      onError: (error) => {
        toast({
          title: "Registration failed",
          description: "There was an error creating your profile. Please try again.",
          variant: "destructive"
        });
      }
    });
  };

  const triggerValidationAndNext = async (fieldsToValidate: (keyof FormValues)[]) => {
    const isValid = await form.trigger(fieldsToValidate);
    if (isValid) {
      setStep(step + 1);
      window.scrollTo(0, 0);
    }
  };

  const nextStep = () => {
    if (step === 1) {
      triggerValidationAndNext(["name", "email", "phone", "headline", "bio", "photoUrl", "city", "area"]);
    } else if (step === 2) {
      triggerValidationAndNext(["qualifications", "experienceYears", "hourlyRate", "subjects"]);
    } else {
      setStep(step + 1);
    }
  };

  const prevStep = () => {
    setStep(step - 1);
    window.scrollTo(0, 0);
  };

  return (
    <div className="container mx-auto px-4 py-12 max-w-3xl">
      <div className="text-center mb-10">
        <h1 className="text-3xl md:text-4xl font-bold mb-4">Become a Tutor</h1>
        <p className="text-muted-foreground text-lg">Join our community and start making a difference today.</p>
      </div>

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
            { id: 3, icon: Clock, label: "Availability" }
          ].map((s) => (
            <div key={s.id} className="flex flex-col items-center gap-2">
              <div className={`w-10 h-10 rounded-full flex items-center justify-center border-2 transition-colors ${
                step >= s.id ? "bg-primary border-primary text-primary-foreground" : "bg-card border-muted text-muted-foreground"
              }`}>
                <s.icon className="h-5 w-5" />
              </div>
              <span className={`text-xs font-semibold ${step >= s.id ? "text-primary" : "text-muted-foreground"}`}>
                {s.label}
              </span>
            </div>
          ))}
        </div>
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
          {step === 1 && (
            <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
              <Card className="shadow-sm border-border">
                <CardHeader>
                  <CardTitle>Basic Information</CardTitle>
                  <CardDescription>Tell us a bit about yourself and where you're located.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div className="grid sm:grid-cols-2 gap-6">
                    <FormField control={form.control} name="name" render={({ field }) => (
                      <FormItem><FormLabel>Full Name</FormLabel><FormControl><Input placeholder="Jane Smith" {...field} /></FormControl><FormMessage /></FormItem>
                    )} />
                    <FormField control={form.control} name="email" render={({ field }) => (
                      <FormItem><FormLabel>Email</FormLabel><FormControl><Input placeholder="jane@example.com" type="email" {...field} /></FormControl><FormMessage /></FormItem>
                    )} />
                    <FormField control={form.control} name="phone" render={({ field }) => (
                      <FormItem><FormLabel>Phone Number</FormLabel><FormControl><Input placeholder="+1 234 567 890" {...field} /></FormControl><FormMessage /></FormItem>
                    )} />
                    <FormField control={form.control} name="photoUrl" render={({ field }) => (
                      <FormItem><FormLabel>Photo URL</FormLabel><FormControl><Input placeholder="https://example.com/photo.jpg" {...field} value={field.value || ""} /></FormControl><FormMessage /></FormItem>
                    )} />
                  </div>

                  <Separator />

                  <div className="grid sm:grid-cols-2 gap-6">
                    <FormField control={form.control} name="city" render={({ field }) => (
                      <FormItem><FormLabel>City</FormLabel><FormControl><Input placeholder="London" {...field} /></FormControl><FormMessage /></FormItem>
                    )} />
                    <FormField control={form.control} name="area" render={({ field }) => (
                      <FormItem><FormLabel>Area / Neighborhood</FormLabel><FormControl><Input placeholder="Camden" {...field} /></FormControl><FormMessage /></FormItem>
                    )} />
                  </div>

                  <Separator />

                  <FormField control={form.control} name="headline" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Profile Headline</FormLabel>
                      <FormDescription>A catchy one-liner that appears in search results.</FormDescription>
                      <FormControl><Input placeholder="Passionate Math Tutor with 5+ Years Experience" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />

                  <FormField control={form.control} name="bio" render={({ field }) => (
                    <FormItem>
                      <FormLabel>About Me</FormLabel>
                      <FormDescription>Introduce yourself to potential students.</FormDescription>
                      <FormControl><Textarea placeholder="I've been teaching for..." className="min-h-[150px]" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />

                  <div className="flex justify-end pt-4">
                    <Button type="button" onClick={nextStep} size="lg">Next Step <ChevronRight className="ml-2 h-4 w-4" /></Button>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          )}

          {step === 2 && (
            <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
              <Card className="shadow-sm border-border">
                <CardHeader>
                  <CardTitle>Credentials & Subjects</CardTitle>
                  <CardDescription>What do you teach and what are your qualifications?</CardDescription>
                </CardHeader>
                <CardContent className="space-y-8">
                  <div className="grid sm:grid-cols-2 gap-6">
                    <FormField control={form.control} name="experienceYears" render={({ field }) => (
                      <FormItem><FormLabel>Years of Experience</FormLabel><FormControl><Input type="number" min="0" {...field} /></FormControl><FormMessage /></FormItem>
                    )} />
                    <FormField control={form.control} name="hourlyRate" render={({ field }) => (
                      <FormItem><FormLabel>Hourly Rate (₹)</FormLabel><FormControl><Input type="number" min="1" {...field} /></FormControl><FormMessage /></FormItem>
                    )} />
                  </div>

                  <FormField control={form.control} name="qualifications" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Qualifications</FormLabel>
                      <FormControl><Textarea placeholder="BSc Mathematics, PGCE..." {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />

                  <Separator />

                  <div>
                    <div className="flex items-center justify-between mb-4">
                      <FormLabel className="text-base">Subjects Taught</FormLabel>
                      <Button type="button" variant="outline" size="sm" onClick={() => appendSubject({ subject: "", level: "" })}>
                        <Plus className="mr-2 h-4 w-4" /> Add Subject
                      </Button>
                    </div>
                    {form.formState.errors.subjects?.root && (
                      <p className="text-sm font-medium text-destructive mb-4">{form.formState.errors.subjects.root.message}</p>
                    )}
                    <div className="space-y-4">
                      {subjectFields.map((field, index) => (
                        <div key={field.id} className="flex gap-4 items-start">
                          <FormField control={form.control} name={`subjects.${index}.subject`} render={({ field }) => (
                            <FormItem className="flex-1"><FormControl><Input placeholder="e.g. Mathematics" {...field} /></FormControl><FormMessage /></FormItem>
                          )} />
                          <FormField control={form.control} name={`subjects.${index}.level`} render={({ field }) => (
                            <FormItem className="flex-1"><FormControl><Input placeholder="e.g. GCSE, A-Level" {...field} /></FormControl><FormMessage /></FormItem>
                          )} />
                          <Button type="button" variant="ghost" size="icon" onClick={() => removeSubject(index)} disabled={subjectFields.length === 1} className="shrink-0 text-destructive hover:text-destructive hover:bg-destructive/10">
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="flex justify-between pt-4">
                    <Button type="button" variant="outline" onClick={prevStep} size="lg">Back</Button>
                    <Button type="button" onClick={nextStep} size="lg">Next Step <ChevronRight className="ml-2 h-4 w-4" /></Button>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          )}

          {step === 3 && (
            <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
              <Card className="shadow-sm border-border">
                <CardHeader>
                  <CardTitle>Teaching Logistics</CardTitle>
                  <CardDescription>How and when do you teach?</CardDescription>
                </CardHeader>
                <CardContent className="space-y-8">
                  <FormField control={form.control} name="lessonTypes" render={() => (
                    <FormItem>
                      <div className="mb-4">
                        <FormLabel className="text-base">Lesson Types</FormLabel>
                        <FormDescription>Select all formats you offer.</FormDescription>
                      </div>
                      <div className="grid sm:grid-cols-3 gap-4">
                        {[
                          { id: "one_to_one", label: "One-to-one", icon: User },
                          { id: "home", label: "Home tuition", icon: Home },
                          { id: "online", label: "Online", icon: Monitor },
                        ].map((item) => (
                          <FormField key={item.id} control={form.control} name="lessonTypes" render={({ field }) => {
                            const isChecked = field.value?.includes(item.id as any);
                            return (
                              <FormItem key={item.id} className="flex flex-row items-start space-x-3 space-y-0 rounded-md border p-4 shadow-sm relative cursor-pointer hover:bg-accent/5 transition-colors">
                                <FormControl>
                                  <Checkbox
                                    checked={isChecked}
                                    onCheckedChange={(checked) => {
                                      return checked
                                        ? field.onChange([...field.value, item.id])
                                        : field.onChange(field.value?.filter((value) => value !== item.id));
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
                          }} />
                        ))}
                      </div>
                      <FormMessage />
                    </FormItem>
                  )} />

                  <Separator />

                  <div>
                    <div className="flex items-center justify-between mb-4">
                      <FormLabel className="text-base">Availability</FormLabel>
                      <Button type="button" variant="outline" size="sm" onClick={() => appendAvailability({ day: "monday", startTime: "09:00", endTime: "17:00" })}>
                        <Plus className="mr-2 h-4 w-4" /> Add Slot
                      </Button>
                    </div>
                    {form.formState.errors.availability?.root && (
                      <p className="text-sm font-medium text-destructive mb-4">{form.formState.errors.availability.root.message}</p>
                    )}
                    <div className="space-y-4">
                      {availabilityFields.map((field, index) => (
                        <div key={field.id} className="flex flex-col sm:flex-row gap-4 items-start sm:items-center bg-muted/20 p-4 rounded-lg border">
                          <FormField control={form.control} name={`availability.${index}.day`} render={({ field }) => (
                            <FormItem className="w-full sm:w-[150px]"><FormControl>
                              <Select value={field.value} onValueChange={field.onChange}>
                                <SelectTrigger><SelectValue placeholder="Select day" /></SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="monday">Monday</SelectItem>
                                  <SelectItem value="tuesday">Tuesday</SelectItem>
                                  <SelectItem value="wednesday">Wednesday</SelectItem>
                                  <SelectItem value="thursday">Thursday</SelectItem>
                                  <SelectItem value="friday">Friday</SelectItem>
                                  <SelectItem value="saturday">Saturday</SelectItem>
                                  <SelectItem value="sunday">Sunday</SelectItem>
                                </SelectContent>
                              </Select>
                            </FormControl><FormMessage /></FormItem>
                          )} />
                          
                          <div className="flex items-center gap-2 flex-1 w-full">
                            <FormField control={form.control} name={`availability.${index}.startTime`} render={({ field }) => (
                              <FormItem className="flex-1"><FormControl><Input type="time" {...field} /></FormControl><FormMessage /></FormItem>
                            )} />
                            <span className="text-muted-foreground text-sm font-medium px-2">to</span>
                            <FormField control={form.control} name={`availability.${index}.endTime`} render={({ field }) => (
                              <FormItem className="flex-1"><FormControl><Input type="time" {...field} /></FormControl><FormMessage /></FormItem>
                            )} />
                          </div>
                          
                          <Button type="button" variant="ghost" size="icon" onClick={() => removeAvailability(index)} disabled={availabilityFields.length === 1} className="shrink-0 text-destructive hover:text-destructive hover:bg-destructive/10 self-end sm:self-auto">
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="flex justify-between pt-4">
                    <Button type="button" variant="outline" onClick={prevStep} size="lg">Back</Button>
                    <Button type="submit" size="lg" disabled={createTutor.isPending}>
                      {createTutor.isPending ? "Creating Profile..." : "Complete Registration"} 
                      {!createTutor.isPending && <CheckCircle2 className="ml-2 h-4 w-4" />}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          )}
        </form>
      </Form>
    </div>
  );
}
