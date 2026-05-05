import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Loader2,
  Flag,
  Ticket,
  FileCheck2,
  Copy,
  Plus,
  ClipboardCheck,
  Ban,
  ExternalLink,
  Eye,
} from "lucide-react";
import {
  useListReviewsForModeration,
  useModerateReview,
  getListReviewsForModerationQueryKey,
  useListInvites,
  useCreateInvite,
  useRevokeInvite,
  getListInvitesQueryKey,
  useListTutorVerificationsForModeration,
  useDecideTutorVerification,
  useDecideTutorVerificationStatus,
  getListTutorVerificationsForModerationQueryKey,
  type ListReviewsForModerationStatus,
  type ListTutorVerificationsForModerationStatus,
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { TrustBadge } from "@/components/trust-badge";
import { StarRating } from "@/components/star-rating";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import type { TrustTier, ReviewerType } from "@workspace/api-client-react";

export default function Admin() {
  const { user, isLoading: authLoading } = useAuth();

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

  return (
    <div className="container mx-auto px-4 py-10 max-w-5xl">
      <header className="mb-8">
        <h1 className="text-3xl font-bold flex items-center gap-3">
          <ShieldCheck className="h-7 w-7 text-primary" />
          Admin console
        </h1>
        <p className="text-muted-foreground mt-2">
          Moderate reviews, mint tutor invites, and approve tutor verifications.
        </p>
      </header>

      <Tabs defaultValue="invites" className="space-y-6">
        <TabsList>
          <TabsTrigger value="invites" data-testid="tab-invites">
            <Ticket className="h-3.5 w-3.5 mr-1.5" /> Invites
          </TabsTrigger>
          <TabsTrigger value="verifications" data-testid="tab-verifications">
            <FileCheck2 className="h-3.5 w-3.5 mr-1.5" /> Tutor verifications
          </TabsTrigger>
          <TabsTrigger value="reviews" data-testid="tab-reviews">
            <ClipboardCheck className="h-3.5 w-3.5 mr-1.5" /> Reviews
          </TabsTrigger>
        </TabsList>

        <TabsContent value="invites">
          <InvitesTab />
        </TabsContent>
        <TabsContent value="verifications">
          <VerificationsTab />
        </TabsContent>
        <TabsContent value="reviews">
          <ReviewsTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}

// ── Invites tab ──────────────────────────────────────────────────────

function InvitesTab() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const list = useListInvites({
    query: { queryKey: getListInvitesQueryKey() },
  });
  const create = useCreateInvite();
  const revoke = useRevokeInvite();

  const [intendedFor, setIntendedFor] = useState("");
  const [notes, setNotes] = useState("");
  const [ttlDays, setTtlDays] = useState(14);
  const [lastIssued, setLastIssued] = useState<{
    token: string;
    inviteUrl: string;
  } | null>(null);

  function onCreate() {
    create.mutate(
      {
        data: {
          intendedFor: intendedFor.trim() || undefined,
          notes: notes.trim() || undefined,
          ttlDays,
        },
      },
      {
        onSuccess: (data) => {
          setLastIssued({ token: data.token, inviteUrl: data.inviteUrl });
          setIntendedFor("");
          setNotes("");
          queryClient.invalidateQueries({
            queryKey: getListInvitesQueryKey(),
          });
          toast({ title: "Invite created — copy the link below" });
        },
        onError: (err: any) => {
          toast({
            title: err?.data?.error ?? "Couldn't create invite",
            variant: "destructive",
          });
        },
      },
    );
  }

  function onRevoke(id: number) {
    if (!confirm("Revoke this invite? This cannot be undone.")) return;
    revoke.mutate(
      { inviteId: id },
      {
        onSuccess: () => {
          toast({ title: "Invite revoked" });
          queryClient.invalidateQueries({
            queryKey: getListInvitesQueryKey(),
          });
        },
        onError: (err: any) => {
          toast({
            title: err?.data?.error ?? "Couldn't revoke",
            variant: "destructive",
          });
        },
      },
    );
  }

  function copy(text: string, label: string) {
    void navigator.clipboard.writeText(text).then(
      () => toast({ title: `${label} copied` }),
      () => toast({ title: "Copy failed", variant: "destructive" }),
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Plus className="h-5 w-5 text-primary" /> Issue a new invite
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="invite-intended">
                Intended for <span className="text-muted-foreground">(optional)</span>
              </Label>
              <Input
                id="invite-intended"
                placeholder="e.g. priya@example.com or +91 98765…"
                value={intendedFor}
                onChange={(e) => setIntendedFor(e.target.value)}
                data-testid="input-invite-intended"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="invite-ttl">Valid for (days)</Label>
              <Input
                id="invite-ttl"
                type="number"
                min={1}
                max={365}
                value={ttlDays}
                onChange={(e) => setTtlDays(parseInt(e.target.value || "14"))}
                data-testid="input-invite-ttl"
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="invite-notes">
              Notes <span className="text-muted-foreground">(optional, admin-only)</span>
            </Label>
            <Textarea
              id="invite-notes"
              placeholder="Internal note about this invite"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              data-testid="input-invite-notes"
            />
          </div>
          <Button
            onClick={onCreate}
            disabled={create.isPending}
            data-testid="button-create-invite"
          >
            {create.isPending ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <Plus className="h-4 w-4 mr-2" />
            )}
            Create invite
          </Button>

          {lastIssued && (
            <div
              className="rounded-md border-2 border-emerald-300 bg-emerald-50 dark:bg-emerald-950/30 dark:border-emerald-900 p-4 space-y-3"
              data-testid="invite-just-issued"
            >
              <div className="text-sm font-semibold text-emerald-900 dark:text-emerald-100 flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4" /> Share this link with the
                tutor — it's only shown once.
              </div>
              <div className="flex items-center gap-2">
                <Input
                  readOnly
                  value={lastIssued.inviteUrl}
                  className="font-mono text-xs"
                  data-testid="text-invite-url"
                />
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => copy(lastIssued.inviteUrl, "Invite link")}
                  data-testid="button-copy-invite-url"
                >
                  <Copy className="h-3.5 w-3.5" />
                </Button>
              </div>
              <div className="flex items-center gap-2">
                <Input
                  readOnly
                  value={lastIssued.token}
                  className="font-mono text-xs"
                  data-testid="text-invite-token"
                />
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => copy(lastIssued.token, "Token")}
                >
                  <Copy className="h-3.5 w-3.5" /> Token
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">All invites</CardTitle>
        </CardHeader>
        <CardContent>
          {list.isLoading ? (
            <div className="py-8 text-center">
              <Loader2 className="h-5 w-5 animate-spin mx-auto text-muted-foreground" />
            </div>
          ) : !list.data || list.data.length === 0 ? (
            <p className="text-sm text-muted-foreground py-6 text-center">
              No invites yet. Issue one above.
            </p>
          ) : (
            <div className="space-y-2">
              {list.data.map((inv) => (
                <div
                  key={inv.id}
                  className="flex flex-wrap items-center gap-3 border rounded-md px-3 py-2"
                  data-testid={`invite-row-${inv.id}`}
                >
                  <Badge
                    variant="outline"
                    className={
                      inv.status === "active"
                        ? "border-emerald-300 text-emerald-700 bg-emerald-50"
                        : inv.status === "redeemed"
                          ? "border-sky-300 text-sky-700 bg-sky-50"
                          : inv.status === "expired"
                            ? "border-amber-300 text-amber-700 bg-amber-50"
                            : "border-rose-300 text-rose-700 bg-rose-50"
                    }
                  >
                    {inv.status}
                  </Badge>
                  <div className="text-sm font-medium min-w-0 flex-1">
                    {inv.intendedFor ?? <span className="text-muted-foreground italic">Unaddressed</span>}
                    {inv.notes && (
                      <div className="text-xs text-muted-foreground truncate">
                        {inv.notes}
                      </div>
                    )}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {inv.status === "redeemed" && inv.redeemedAt
                      ? `Redeemed ${new Date(inv.redeemedAt).toLocaleDateString("en-IN")}`
                      : `Expires ${new Date(inv.expiresAt).toLocaleDateString("en-IN")}`}
                  </div>
                  {inv.status === "active" && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => onRevoke(inv.id)}
                      disabled={revoke.isPending}
                      data-testid={`button-revoke-${inv.id}`}
                    >
                      <Ban className="h-3.5 w-3.5 mr-1" /> Revoke
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

// ── Verifications tab ────────────────────────────────────────────────

function VerificationsTab() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [filter, setFilter] =
    useState<ListTutorVerificationsForModerationStatus>("pending");

  const list = useListTutorVerificationsForModeration(
    { status: filter },
    {
      query: {
        queryKey: getListTutorVerificationsForModerationQueryKey({
          status: filter,
        }),
      },
    },
  );
  const decide = useDecideTutorVerification();
  const decideTutor = useDecideTutorVerificationStatus();

  function invalidate() {
    queryClient.invalidateQueries({
      queryKey: getListTutorVerificationsForModerationQueryKey({
        status: filter,
      }),
    });
  }

  function onDecide(id: number, decision: "approved" | "rejected") {
    const note =
      decision === "rejected"
        ? prompt("Rejection note (visible to the tutor):", "Please re-upload a clearer scan.") ?? undefined
        : undefined;
    decide.mutate(
      { verificationId: id, data: { decision, decisionNote: note } },
      {
        onSuccess: () => {
          toast({
            title:
              decision === "approved"
                ? "Document approved — tutor profile auto-marked verified if it was pending"
                : "Document rejected",
          });
          invalidate();
        },
        onError: (err: any) => {
          toast({
            title: err?.data?.error ?? "Couldn't save decision",
            variant: "destructive",
          });
        },
      },
    );
  }

  function onSuspend(tutorId: number) {
    const reason = prompt("Reason for suspending this tutor?")?.trim();
    if (!reason) return;
    decideTutor.mutate(
      {
        tutorId,
        data: { status: "suspended", rejectionReason: reason },
      },
      {
        onSuccess: () => {
          toast({ title: "Tutor suspended — no longer visible to public" });
          invalidate();
        },
        onError: (err: any) => {
          toast({
            title: err?.data?.error ?? "Couldn't suspend",
            variant: "destructive",
          });
        },
      },
    );
  }

  return (
    <div className="space-y-4">
      <Tabs
        value={filter}
        onValueChange={(v) =>
          setFilter(v as ListTutorVerificationsForModerationStatus)
        }
      >
        <TabsList>
          <TabsTrigger value="pending" data-testid="vfilter-pending">
            Pending
          </TabsTrigger>
          <TabsTrigger value="approved" data-testid="vfilter-approved">
            Approved
          </TabsTrigger>
          <TabsTrigger value="rejected" data-testid="vfilter-rejected">
            Rejected
          </TabsTrigger>
          <TabsTrigger value="all" data-testid="vfilter-all">
            All
          </TabsTrigger>
        </TabsList>
      </Tabs>

      {list.isLoading ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Loader2 className="h-6 w-6 animate-spin mx-auto text-muted-foreground" />
          </CardContent>
        </Card>
      ) : !list.data || list.data.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center">
            <CheckCircle2 className="h-12 w-12 text-emerald-500 mx-auto mb-3" />
            <p className="font-semibold">Nothing to review</p>
            <p className="text-sm text-muted-foreground mt-1">
              The {filter === "all" ? "" : filter + " "}queue is empty.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {list.data.map((v) => (
            <Card key={v.id} data-testid={`verification-${v.id}`}>
              <CardHeader className="pb-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <CardTitle className="text-base">
                      {v.tutorName}{" "}
                      <span className="text-sm font-normal text-muted-foreground">
                        — {v.tutorCity}
                      </span>
                    </CardTitle>
                    <div className="text-xs text-muted-foreground mt-1">
                      Submitted {new Date(v.createdAt).toLocaleString("en-IN")}{" "}
                      · tutor status{" "}
                      <Badge variant="outline" className="ml-1">
                        {v.tutorVerificationStatus}
                      </Badge>
                    </div>
                  </div>
                  <Badge
                    variant="outline"
                    className={
                      v.status === "approved"
                        ? "border-emerald-300 text-emerald-700 bg-emerald-50"
                        : v.status === "rejected"
                          ? "border-rose-300 text-rose-700 bg-rose-50"
                          : "border-amber-300 text-amber-700 bg-amber-50"
                    }
                  >
                    {v.status}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="text-sm">
                  <span className="font-semibold capitalize">{v.kind}</span> via{" "}
                  <span className="capitalize">{v.provider}</span>
                  {v.fileName && <> · {v.fileName}</>}
                </div>
                {v.objectPath && (
                  <a
                    href={`/api/storage${v.objectPath}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-sm text-primary hover:underline"
                    data-testid={`view-doc-${v.id}`}
                  >
                    <Eye className="h-3.5 w-3.5" /> View document{" "}
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
                {v.note && (
                  <p className="text-xs text-muted-foreground italic">
                    Tutor's note: {v.note}
                  </p>
                )}
                {v.decisionNote && (
                  <p className="text-xs text-muted-foreground">
                    Prior decision note: {v.decisionNote}
                  </p>
                )}
                <div className="flex flex-wrap gap-2 justify-end pt-1">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => onSuspend(v.tutorId)}
                    disabled={decideTutor.isPending}
                    data-testid={`button-suspend-${v.id}`}
                  >
                    <Ban className="h-4 w-4 mr-1.5" /> Suspend tutor
                  </Button>
                  {v.status !== "rejected" && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => onDecide(v.id, "rejected")}
                      disabled={decide.isPending}
                      data-testid={`button-reject-doc-${v.id}`}
                    >
                      <XCircle className="h-4 w-4 mr-1.5" /> Reject
                    </Button>
                  )}
                  {v.status !== "approved" && (
                    <Button
                      size="sm"
                      onClick={() => onDecide(v.id, "approved")}
                      disabled={decide.isPending}
                      data-testid={`button-approve-doc-${v.id}`}
                    >
                      <CheckCircle2 className="h-4 w-4 mr-1.5" /> Approve
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Reviews tab (unchanged from previous behavior) ───────────────────

function ReviewsTab() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<ListReviewsForModerationStatus>("flagged");

  const { data, isLoading } = useListReviewsForModeration(
    { status: filter },
    {
      query: {
        queryKey: getListReviewsForModerationQueryKey({ status: filter }),
      },
    },
  );

  const moderate = useModerateReview();

  function decide(reviewId: number, decision: "approve" | "reject") {
    moderate.mutate(
      { reviewId, data: { decision } },
      {
        onSuccess: () => {
          toast({
            title:
              decision === "approve" ? "Review approved" : "Review rejected",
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
    <>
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
    </>
  );
}
