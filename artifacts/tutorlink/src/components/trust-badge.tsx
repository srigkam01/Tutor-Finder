import { ShieldCheck, BadgeCheck, GraduationCap, Phone, User as UserIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { TrustTier } from "@workspace/api-client-react";

interface TrustBadgeProps {
  tier: TrustTier;
  size?: "sm" | "md";
  className?: string;
}

const config: Record<
  TrustTier,
  {
    label: string;
    short: string;
    description: string;
    icon: typeof ShieldCheck;
    classes: string;
  }
> = {
  anonymous: {
    label: "Unverified",
    short: "Unverified",
    description:
      "This reviewer is not signed in or verified. Their rating does NOT count toward the public average.",
    icon: UserIcon,
    classes: "bg-muted text-muted-foreground border-border",
  },
  phone: {
    label: "Phone-verified",
    short: "Phone",
    description:
      "Reviewer's phone number is verified, but they didn't book this tutor. Their rating does NOT count toward the public average.",
    icon: Phone,
    classes:
      "bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-950 dark:text-blue-200 dark:border-blue-900",
  },
  booking: {
    label: "Booking-verified",
    short: "Verified booking",
    description:
      "This reviewer signed in with their phone AND contacted this tutor. Counts toward the public rating.",
    icon: BadgeCheck,
    classes:
      "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950 dark:text-emerald-200 dark:border-emerald-900",
  },
  id: {
    label: "ID-verified",
    short: "ID verified",
    description:
      "This reviewer's identity is verified via DigiLocker / Aadhaar. Counts toward the public rating.",
    icon: ShieldCheck,
    classes:
      "bg-violet-100 text-violet-800 border-violet-200 dark:bg-violet-950 dark:text-violet-200 dark:border-violet-900",
  },
  school: {
    label: "School-verified",
    short: "School verified",
    description:
      "This reviewer was vouched for by their registered school. Highest trust tier.",
    icon: GraduationCap,
    classes:
      "bg-amber-100 text-amber-900 border-amber-200 dark:bg-amber-950 dark:text-amber-100 dark:border-amber-900",
  },
};

export function TrustBadge({ tier, size = "sm", className }: TrustBadgeProps) {
  const c = config[tier];
  const Icon = c.icon;

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          className={cn(
            "inline-flex items-center gap-1 rounded-full border font-semibold",
            size === "sm" ? "px-2 py-0.5 text-[10px]" : "px-2.5 py-1 text-xs",
            c.classes,
            className,
          )}
          data-testid={`trust-badge-${tier}`}
        >
          <Icon className={size === "sm" ? "h-3 w-3" : "h-3.5 w-3.5"} />
          {c.short}
        </span>
      </TooltipTrigger>
      <TooltipContent className="max-w-xs">{c.description}</TooltipContent>
    </Tooltip>
  );
}
