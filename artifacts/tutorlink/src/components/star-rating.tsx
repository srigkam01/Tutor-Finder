import { Star, StarHalf } from "lucide-react";

export function StarRating({ rating, count, className = "" }: { rating: number; count?: number; className?: string }) {
  const fullStars = Math.floor(rating);
  const hasHalfStar = rating % 1 >= 0.5;
  const emptyStars = 5 - fullStars - (hasHalfStar ? 1 : 0);

  return (
    <div className={`flex items-center gap-1.5 ${className}`}>
      <div className="flex text-amber-500">
        {[...Array(fullStars)].map((_, i) => (
          <Star key={`full-${i}`} className="h-4 w-4 fill-current" />
        ))}
        {hasHalfStar && <StarHalf className="h-4 w-4 fill-current" />}
        {[...Array(emptyStars)].map((_, i) => (
          <Star key={`empty-${i}`} className="h-4 w-4 text-muted-foreground/30" />
        ))}
      </div>
      {count !== undefined && (
        <span className="text-sm text-muted-foreground font-medium">
          {rating.toFixed(1)} ({count})
        </span>
      )}
    </div>
  );
}

export function InteractiveStarRating({ 
  value, 
  onChange 
}: { 
  value: number; 
  onChange: (value: number) => void 
}) {
  return (
    <div className="flex gap-1">
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          onClick={() => onChange(star)}
          className={`p-1 transition-colors hover:text-amber-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm ${
            star <= value ? "text-amber-500" : "text-muted-foreground/30"
          }`}
        >
          <Star className={`h-8 w-8 ${star <= value ? "fill-current" : ""}`} />
        </button>
      ))}
    </div>
  );
}
