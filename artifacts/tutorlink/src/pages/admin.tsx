import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Loader2,
  Flag,
} from "lucide-react";
import {
  useListReviewsForModeration,
  useModerateReview,
  getListReviewsForModerationQueryKey,
  type ListReviewsForModerationStatus,
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { TrustBadge } from "@/components/trust-badge";
import { StarRating } from "@/components/star-rating";
import type { TrustTier, ReviewerType } from "@workspace/api-client-react";

export default function Admin() {
  const { user, isLoading: authLoading } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<ListReviewsForModerationStatus>("flagged");

  const { data, isLoading } = useListReviewsForModeration(
    { status: filter },
    {
      query: {
        queryKey: getListReviewsForModerationQueryKey({ status: filter }),
        enabled: user?.role === "admin",
      },
    },
  );

  const moderate = useModerateReview();

  if (authLoading) {
    return (
      <div className="container mx-auto px-4 py-16 text-center">
        <Loader2 className="h-8 w-8 animate-spin mx-auto text-muted-foreground" />
      </div>
    );
  }

  if (!user || user.role !== "admin") {
    return (
      <div className="container mx-auto px-4 py-16 max-w-lg text-center">
        <ShieldCheck className="h-16 w-16 text-muted-foreground/50 mx-auto mb-4" />
        <h1 className="text-2xl font-bold mb-2">Admin only</h1>
        <p className="text-muted-foreground">
          {user
            ? "Your account doesn't have moderator access."
            : "Sign in with an admin account to access the moderation queue."}
        </p>
      </div>
    );
  }

  function decide(reviewId: number, decision: "approve" | "reject") {
    moderate.mutate(
      { reviewId, data: { decision } },
      {
        onSuccess: () => {
          toast({
            title: decision === "approve" ? "Review approved" : "Review rejected",
          });
          queryClient.invalidateQueries({
            queryKey: getListReviewsForModerationQueryKey({ status: filter }),
          });
        },
        onError: () => {
          toast({ title: "Couldn't save decision", variant: "destructive" });
        },
      },
    );
  }

  return (
    <div className="container mx-auto px-4 py-10 max-w-5xl">
      <header className="mb-8">
        <h1 className="text-3xl font-bold flex items-center gap-3">
          <ShieldCheck className="h-7 w-7 text-primary" />
          Review moderation
        </h1>
        <p className="text-muted-foreground mt-2">
          Reviews flagged by anomaly detection or held for manual approval.
          Approve to publish them, reject to remove them.
        </p>
      </header>

      <Tabs
        value={filter}
        onValueChange={(v) => setFilter(v as ListReviewsForModerationStatus)}
        className="mb-6"
      >
        <TabsList>
          <TabsTrigger value="flagged" data-testid="tab-flagged">
            <Flag className="h-3.5 w-3.5 mr-1.5" /> Flagged
          </TabsTrigger>
          <TabsTrigger value="pending" data-testid="tab-pending">
            Pending
          </TabsTrigger>
          <TabsTrigger value="all" data-testid="tab-all">
            All
          </TabsTrigger>
        </TabsList>
      </Tabs>

      {isLoading ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Loader2 className="h-6 w-6 animate-spin mx-auto text-muted-foreground" />
          </CardContent>
        </Card>
      ) : !data || data.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center">
            <CheckCircle2 className="h-12 w-12 text-emerald-500 mx-auto mb-3" />
            <p className="font-semibold">Nothing to review</p>
            <p className="text-sm text-muted-foreground mt-1">
              The queue is empty for the selected filter.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {data.map((r) => (
            <Card key={r.id} data-testid={`mod-review-${r.id}`}>
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div>
                    <CardTitle className="text-base">
                      Review for{" "}
                      <span className="text-primary">{r.tutorName}</span>
                    </CardTitle>
                    <div className="text-xs text-muted-foreground mt-1">
                      by {r.reviewerName} ({r.reviewerType as ReviewerType}) ·{" "}
                      {new Date(r.createdAt).toLocaleString()}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <TrustBadge tier={r.trustTier as TrustTier} />
                    <Badge
                      variant="outline"
                      className={
                        r.status === "flagged"
                          ? "border-amber-300 text-amber-700 bg-amber-50"
                          : r.status === "rejected"
                          ? "border-rose-300 text-rose-700 bg-rose-50"
                          : r.status === "approved"
                          ? "border-emerald-300 text-emerald-700 bg-emerald-50"
                          : ""
                      }
                    >
                      {r.status}
                    </Badge>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-3 mb-3">
                  <StarRating rating={r.rating} />
                  <span className="text-sm font-semibold">{r.rating}/5</span>
                </div>
                <p className="text-sm whitespace-pre-wrap mb-4">{r.comment}</p>
                {r.flaggedReason && (
                  <div className="rounded-md border border-amber-200 bg-amber-50 dark:bg-amber-950/40 dark:border-amber-900 p-3 mb-4 text-xs flex items-start gap-2">
                    <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-semibold">Anomaly flag:</span>{" "}
                      <span className="font-mono">{r.flaggedReason}</span>
                      {r.ipAddress && (
                        <span className="ml-2 text-muted-foreground">
                          (IP {r.ipAddress})
                        </span>
                      )}
                    </div>
                  </div>
                )}
                <div className="flex gap-2 justify-end">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => decide(r.id, "reject")}
                    disabled={moderate.isPending}
                    data-testid={`button-reject-${r.id}`}
                  >
                    <XCircle className="h-4 w-4 mr-1.5" /> Reject
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => decide(r.id, "approve")}
                    disabled={moderate.isPending}
                    data-testid={`button-approve-${r.id}`}
                  >
                    <CheckCircle2 className="h-4 w-4 mr-1.5" /> Approve
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
