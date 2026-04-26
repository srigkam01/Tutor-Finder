import { Link } from "wouter";
import { MapPin, User, Home, Monitor } from "lucide-react";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { TutorSummary, LessonType } from "@workspace/api-client-react";
import { StarRating } from "./star-rating";

const formatCurrency = (value: number) => 
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(value);

const LessonTypeIcon = ({ type }: { type: LessonType }) => {
  switch (type) {
    case "one_to_one": return <User className="h-3 w-3 mr-1" />;
    case "home": return <Home className="h-3 w-3 mr-1" />;
    case "online": return <Monitor className="h-3 w-3 mr-1" />;
  }
};

const formatLessonType = (type: LessonType) => {
  switch (type) {
    case "one_to_one": return "One-to-one";
    case "home": return "Home tuition";
    case "online": return "Online";
  }
};

export function TutorCard({ tutor }: { tutor: TutorSummary }) {
  return (
    <Link href={`/tutors/${tutor.id}`}>
      <Card className="h-full flex flex-col hover-elevate transition-all duration-300 border-border overflow-hidden group cursor-pointer">
        <CardContent className="p-5 flex-1 flex flex-col gap-4">
          <div className="flex justify-between items-start gap-4">
            <Avatar className="h-16 w-16 border-2 border-background shadow-sm ring-1 ring-border/50">
              <AvatarImage src={tutor.photoUrl || undefined} alt={tutor.name} className="object-cover" />
              <AvatarFallback className="bg-primary/10 text-primary font-medium text-lg">
                {tutor.name.substring(0, 2).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <div className="text-right flex flex-col items-end">
              <span className="font-bold text-xl text-primary">{formatCurrency(tutor.hourlyRate)}</span>
              <span className="text-xs text-muted-foreground uppercase tracking-wider font-semibold">per hour</span>
            </div>
          </div>
          
          <div>
            <h3 className="font-bold text-lg leading-tight group-hover:text-primary transition-colors line-clamp-1">{tutor.name}</h3>
            <p className="text-sm text-muted-foreground line-clamp-1 mt-0.5">{tutor.headline}</p>
          </div>

          <StarRating rating={tutor.averageRating} count={tutor.reviewCount} />

          <div className="flex items-center text-sm text-muted-foreground mt-auto pt-2">
            <MapPin className="h-4 w-4 mr-1.5 shrink-0" />
            <span className="line-clamp-1">{tutor.area}, {tutor.city}</span>
          </div>
        </CardContent>
        
        <CardFooter className="p-5 pt-0 flex flex-col gap-3">
          <div className="flex flex-wrap gap-1.5">
            {tutor.subjects.slice(0, 3).map(subject => (
              <Badge key={subject} variant="secondary" className="bg-secondary/20 hover:bg-secondary/30 text-secondary-foreground font-medium">
                {subject}
              </Badge>
            ))}
            {tutor.subjects.length > 3 && (
              <Badge variant="outline" className="text-muted-foreground border-border/50">
                +{tutor.subjects.length - 3} more
              </Badge>
            )}
          </div>
          
          <div className="flex flex-wrap gap-2 pt-3 border-t border-border/50 w-full">
            {tutor.lessonTypes.map(type => (
              <div key={type} className="flex items-center text-xs font-medium text-muted-foreground bg-muted/50 rounded-md px-2 py-1">
                <LessonTypeIcon type={type} />
                {formatLessonType(type)}
              </div>
            ))}
          </div>
        </CardFooter>
      </Card>
    </Link>
  );
}
