import { Link } from "wouter";
import { BookOpen, Search } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="flex flex-col items-center justify-center min-h-[70vh] px-4 text-center">
      <div className="bg-primary/10 text-primary p-6 rounded-full mb-6">
        <BookOpen className="h-16 w-16" />
      </div>
      <h1 className="text-4xl md:text-5xl font-bold mb-4">Page not found</h1>
      <p className="text-xl text-muted-foreground max-w-md mb-8">
        We couldn't find the page you were looking for. It might have been moved or deleted.
      </p>
      
      <div className="flex flex-col sm:flex-row gap-4">
        <Button size="lg" asChild>
          <Link href="/">Return Home</Link>
        </Button>
        <Button size="lg" variant="outline" asChild>
          <Link href="/tutors">
            <Search className="mr-2 h-4 w-4" /> Browse Tutors
          </Link>
        </Button>
      </div>
    </div>
  );
}
