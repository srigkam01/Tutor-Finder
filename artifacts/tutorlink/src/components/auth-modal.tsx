import { useState, useEffect } from "react";
import { Phone, ShieldCheck, Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";

type Stage = "phone" | "code";

const reasonCopy: Record<NonNullable<ReturnType<typeof useAuth>["modal"]["reason"]>, { title: string; subtitle: string }> = {
  default: {
    title: "Sign in to TutorLink",
    subtitle: "Use your phone number — no password needed.",
  },
  contact: {
    title: "Sign in to contact this tutor",
    subtitle:
      "We require sign-in so reviews come from real people who actually contacted the tutor.",
  },
  review: {
    title: "Sign in to leave a review",
    subtitle:
      "Reviews are gated to real, signed-in people who have contacted the tutor.",
  },
};

export function AuthModal() {
  const { modal, closeSignIn, refresh } = useAuth();
  const { toast } = useToast();

  const [stage, setStage] = useState<Stage>("phone");
  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [devCode, setDevCode] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Reset whenever the modal is opened/closed
  useEffect(() => {
    if (!modal.open) {
      setStage("phone");
      setPhone("");
      setName("");
      setCode("");
      setDevCode(null);
      setBusy(false);
    }
  }, [modal.open]);

  const copy = reasonCopy[modal.reason ?? "default"];

  async function requestOtp() {
    if (phone.replace(/\D/g, "").length < 10) {
      toast({ title: "Enter a 10-digit phone number", variant: "destructive" });
      return;
    }
    setBusy(true);
    try {
      const r = await fetch("/api/auth/request-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ phone }),
      });
      if (!r.ok) {
        const err = await r.json().catch(() => ({}));
        toast({
          title: err.error ?? "Couldn't send code",
          variant: "destructive",
        });
        return;
      }
      const data = await r.json();
      setDevCode(data.devCode ?? null);
      setStage("code");
      if (data.devCode) {
        toast({
          title: "Dev code generated",
          description: `Code: ${data.devCode} (auto-filled — production sends this via SMS)`,
        });
        setCode(data.devCode);
      } else {
        toast({ title: "Code sent", description: `Check your phone for the code.` });
      }
    } finally {
      setBusy(false);
    }
  }

  async function verifyOtp() {
    if (code.length < 4) {
      toast({ title: "Enter the code", variant: "destructive" });
      return;
    }
    setBusy(true);
    try {
      const r = await fetch("/api/auth/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          phone,
          code,
          name: name.trim() || undefined,
        }),
      });
      if (!r.ok) {
        const err = await r.json().catch(() => ({}));
        if (err.code === "NAME_REQUIRED") {
          toast({
            title: "First time signing in",
            description: "Please enter your name to create an account.",
          });
        } else {
          toast({ title: err.error ?? "Couldn't verify", variant: "destructive" });
        }
        return;
      }
      refresh();
      toast({ title: "Signed in" });
      closeSignIn();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={modal.open} onOpenChange={(o) => (!o ? closeSignIn() : undefined)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-primary" />
            {copy.title}
          </DialogTitle>
          <DialogDescription>{copy.subtitle}</DialogDescription>
        </DialogHeader>

        {stage === "phone" && (
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="phone">Mobile number</Label>
              <div className="flex">
                <span className="inline-flex items-center px-3 rounded-l-md border border-r-0 bg-muted text-sm font-medium">
                  +91
                </span>
                <Input
                  id="phone"
                  type="tel"
                  inputMode="numeric"
                  placeholder="9876543210"
                  className="rounded-l-none"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  data-testid="input-phone"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="name">Your name</Label>
              <Input
                id="name"
                placeholder="e.g. Priya Sharma (only needed first time)"
                value={name}
                onChange={(e) => setName(e.target.value)}
                data-testid="input-name"
              />
              <p className="text-xs text-muted-foreground">
                If you've signed in before, leave this blank.
              </p>
            </div>
            <Button
              onClick={requestOtp}
              disabled={busy}
              className="w-full"
              data-testid="button-send-otp"
            >
              {busy ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Phone className="h-4 w-4 mr-2" />}
              Send code
            </Button>
          </div>
        )}

        {stage === "code" && (
          <div className="space-y-4">
            <div className="rounded-md bg-muted/50 p-3 text-sm">
              We sent a 6-digit code to{" "}
              <span className="font-semibold">+91 {phone}</span>.
              {devCode && (
                <div className="mt-2 text-xs text-muted-foreground">
                  Dev mode: code <span className="font-mono font-semibold">{devCode}</span> auto-filled.
                </div>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="code">Verification code</Label>
              <Input
                id="code"
                type="text"
                inputMode="numeric"
                maxLength={6}
                placeholder="••••••"
                className="text-center font-mono text-2xl tracking-widest"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                data-testid="input-otp"
              />
            </div>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                className="flex-1"
                onClick={() => setStage("phone")}
                disabled={busy}
              >
                Change number
              </Button>
              <Button
                onClick={verifyOtp}
                disabled={busy}
                className="flex-1"
                data-testid="button-verify-otp"
              >
                {busy ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : null}
                Verify & sign in
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
