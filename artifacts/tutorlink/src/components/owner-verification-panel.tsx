import { useQueryClient } from "@tanstack/react-query";
import {
  Hourglass,
  ShieldCheck,
  AlertCircle,
  Ban,
  FileCheck2,
  XCircle,
  IdCard,
  Loader2,
} from "lucide-react";
import {
  useGetMyTutor,
  useSubmitTutorVerification,
  useStartDigilocker,
  getGetMyTutorQueryKey,
  getGetTutorQueryKey,
  type TutorVerification,
} from "@workspace/api-client-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import {
  DegreeCertUploader,
  type UploadedFile,
} from "@/components/degree-cert-uploader";

/**
 * Banner shown to a signed-in tutor on their own /tutors/:id page (or anywhere
 * else they need to act on their verification status).
 *
 * Loads /api/me/tutor for the source of truth (since the public Tutor payload
 * doesn't expose the verifications list), then renders state-specific copy
 * plus the actions the tutor can take.
 */
export function OwnerVerificationPanel({ tutorId }: { tutorId: number }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const myTutor = useGetMyTutor({
    query: { queryKey: getGetMyTutorQueryKey(), retry: false },
  });

  const submitVerification = useSubmitTutorVerification();
  const startDigilocker = useStartDigilocker();

  if (myTutor.isLoading) {
    return (
      <Card className="border-amber-200 bg-amber-50/50 dark:bg-amber-950/20 dark:border-amber-900">
        <CardContent className="py-6 flex items-center gap-3 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading your verification
          status…
        </CardContent>
      </Card>
    );
  }
  if (!myTutor.data) return null;

  const { tutor, verifications } = myTutor.data;
  const status = tutor.verificationStatus;

  // Sanity guard — only render when this banner belongs to the tutor on screen.
  if (tutor.id !== tutorId) return null;

  function handleUpload(file: UploadedFile) {
    submitVerification.mutate(
      {
        tutorId,
        data: {
          kind: "degree",
          provider: "upload",
          objectPath: file.objectPath,
          fileName: file.fileName,
        },
      },
      {
        onSuccess: () => {
          toast({
            title: "Document submitted",
            description: "An admin will review it shortly.",
          });
          queryClient.invalidateQueries({ queryKey: getGetMyTutorQueryKey() });
          queryClient.invalidateQueries({
            queryKey: getGetTutorQueryKey(tutorId),
          });
        },
        onError: (err: any) => {
          toast({
            title: err?.data?.error ?? "Couldn't submit document",
            variant: "destructive",
          });
        },
      },
    );
  }

  function handleDigilocker() {
    startDigilocker.mutate(undefined, {
      onSuccess: (data) => {
        // In production this would be a hosted authorize URL.
        window.location.href = data.redirectUrl;
      },
      onError: (err: any) => {
        const code = err?.data?.code;
        if (code === "DIGILOCKER_NOT_CONFIGURED") {
          toast({
            title: "DigiLocker is not connected yet",
            description:
              err.data?.error ??
              "An admin will verify your identity manually for now.",
          });
          return;
        }
        toast({
          title: err?.data?.error ?? "Couldn't start DigiLocker flow",
          variant: "destructive",
        });
      },
    });
  }

  return (
    <Card
      className={
        status === "verified"
          ? "border-emerald-200 bg-emerald-50/50 dark:bg-emerald-950/20 dark:border-emerald-900"
          : status === "rejected"
            ? "border-rose-300 bg-rose-50/50 dark:bg-rose-950/20 dark:border-rose-900"
            : status === "suspended"
              ? "border-rose-300 bg-rose-50/60 dark:bg-rose-950/30 dark:border-rose-900"
              : "border-amber-200 bg-amber-50/50 dark:bg-amber-950/20 dark:border-amber-900"
      }
      data-testid={`owner-verification-${status}`}
    >
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          {status === "verified" && (
            <ShieldCheck className="h-5 w-5 text-emerald-600" />
          )}
          {status === "pending" && (
            <Hourglass className="h-5 w-5 text-amber-600" />
          )}
          {status === "rejected" && (
            <XCircle className="h-5 w-5 text-rose-600" />
          )}
          {status === "suspended" && <Ban className="h-5 w-5 text-rose-600" />}
          {status === "verified" && "Your profile is verified and live"}
          {status === "pending" && "Profile pending verification"}
          {status === "rejected" && "Profile rejected"}
          {status === "suspended" && "Profile suspended"}
        </CardTitle>
        <CardDescription>
          {status === "verified" &&
            "Students and parents can find and contact you."}
          {status === "pending" &&
            "An admin will review your degree certificate. Until then your profile is hidden from public search."}
          {status === "rejected" &&
            (tutor as any).rejectionReason
              ? `Reason: ${(tutor as any).rejectionReason}. Upload a new document below to try again.`
              : status === "rejected" &&
                "Your verification was rejected. Upload a new document below to try again."}
          {status === "suspended" &&
            "Your profile has been suspended. Please contact support."}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Existing documents list */}
        {verifications.length > 0 && (
          <div className="space-y-2">
            <div className="text-sm font-semibold">Submitted documents</div>
            <div className="space-y-2">
              {verifications.map((v: TutorVerification) => (
                <DocRow key={v.id} v={v} />
              ))}
            </div>
          </div>
        )}

        {/* Actions: only show when not verified+suspended */}
        {status !== "verified" && status !== "suspended" && (
          <div className="grid md:grid-cols-2 gap-4 pt-2">
            <div className="space-y-2">
              <div className="text-sm font-semibold flex items-center gap-1.5">
                <FileCheck2 className="h-4 w-4 text-primary" />
                Re-upload degree certificate
              </div>
              <DegreeCertUploader onUploaded={handleUpload} />
            </div>

            <div className="space-y-2">
              <div className="text-sm font-semibold flex items-center gap-1.5">
                <IdCard className="h-4 w-4 text-primary" />
                Verify identity (optional)
              </div>
              <p className="text-xs text-muted-foreground">
                Use DigiLocker to instantly verify your government ID. (Coming
                soon — admin will verify manually for now.)
              </p>
              <Button
                variant="outline"
                onClick={handleDigilocker}
                disabled={startDigilocker.isPending}
                data-testid="button-start-digilocker"
              >
                {startDigilocker.isPending ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <IdCard className="h-4 w-4 mr-2" />
                )}
                Verify with DigiLocker
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function DocRow({ v }: { v: TutorVerification }) {
  const badgeClass =
    v.status === "approved"
      ? "border-emerald-300 text-emerald-700 bg-emerald-50"
      : v.status === "rejected"
        ? "border-rose-300 text-rose-700 bg-rose-50"
        : "border-amber-300 text-amber-700 bg-amber-50";
  return (
    <div className="flex items-center justify-between gap-3 rounded-md border bg-background px-3 py-2 text-sm">
      <div className="min-w-0 flex-1">
        <div className="font-medium truncate">
          {v.fileName ?? `${v.kind} verification`}
        </div>
        <div className="text-xs text-muted-foreground">
          {v.kind} · {v.provider} · submitted{" "}
          {new Date(v.createdAt).toLocaleDateString("en-IN")}
        </div>
        {v.decisionNote && (
          <div className="text-xs text-muted-foreground mt-1 flex items-start gap-1">
            <AlertCircle className="h-3 w-3 mt-0.5 shrink-0" />
            <span>{v.decisionNote}</span>
          </div>
        )}
      </div>
      <Badge variant="outline" className={badgeClass}>
        {v.status}
      </Badge>
    </div>
  );
}
