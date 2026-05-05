import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, usersTable } from "@workspace/db";
import {
  RequestOtpBody,
  VerifyOtpBody,
  CompleteDigilockerBody,
} from "@workspace/api-zod";
import { requestOtp, verifyOtp } from "../lib/otp";
import {
  clientIp,
  clientUserAgent,
  createSession,
  destroySession,
  loadSessionUser,
} from "../lib/session";
import { requireAuth } from "../middlewares/auth";

const router: IRouter = Router();

/**
 * DigiLocker is a Government-of-India e-KYC provider. To wire up production:
 *  1. Register at https://partners.digitallocker.gov.in/, get a CLIENT_ID + CLIENT_SECRET.
 *  2. Set DIGILOCKER_CLIENT_ID and DIGILOCKER_CLIENT_SECRET as env secrets.
 *  3. /digilocker/start should construct the OAuth-2 authorize URL with PKCE
 *     and return the redirect URL + state.
 *  4. /digilocker/callback should exchange the auth code → access token,
 *     fetch e-Aadhaar via the issued-documents API, then mark
 *     usersTable.idVerifiedAt and insert a tutorVerificationsTable row of
 *     kind='identity' provider='digilocker'.
 *
 * Until then both endpoints return 503 with code=DIGILOCKER_NOT_CONFIGURED so
 * the frontend can render a "Coming soon — admin will manually verify" hint.
 */
function digilockerConfigured(): boolean {
  return (
    !!process.env["DIGILOCKER_CLIENT_ID"] &&
    !!process.env["DIGILOCKER_CLIENT_SECRET"]
  );
}

function normalizePhone(raw: string): string {
  // Strip everything except digits and a leading +.
  const trimmed = raw.trim();
  const plus = trimmed.startsWith("+") ? "+" : "";
  const digits = trimmed.replace(/[^0-9]/g, "");
  if (plus) return `+${digits}`;
  // Indian default: 10 digits → assume +91
  if (digits.length === 10) return `+91${digits}`;
  return digits;
}

router.post("/auth/request-otp", async (req, res) => {
  const body = RequestOtpBody.parse(req.body);
  const phone = normalizePhone(body.phone);
  if (phone.length < 8) {
    res.status(400).json({ error: "Invalid phone number" });
    return;
  }

  const result = await requestOtp(phone, clientIp(req));
  if (!result.ok) {
    res
      .status(429)
      .json({ error: "Too many OTPs requested. Try again later.", code: "RATE_LIMITED" });
    return;
  }

  res.json({ ok: true, devCode: result.devCode });
});

router.post("/auth/verify-otp", async (req, res) => {
  const body = VerifyOtpBody.parse(req.body);
  const phone = normalizePhone(body.phone);

  const verify = await verifyOtp(phone, body.code);
  if (!verify.ok) {
    const map: Record<string, string> = {
      no_code: "No active code for this number. Request a new one.",
      expired: "That code has expired. Request a new one.",
      too_many_attempts: "Too many attempts. Request a new code.",
      mismatch: "That code is incorrect.",
    };
    res
      .status(401)
      .json({ error: map[verify.reason] ?? "Verification failed", code: verify.reason });
    return;
  }

  // Find or create the user
  const now = new Date();
  let [user] = await db.select().from(usersTable).where(eq(usersTable.phone, phone));
  if (!user) {
    if (!body.name || body.name.trim().length < 2) {
      res
        .status(400)
        .json({ error: "Name is required for first sign-in", code: "NAME_REQUIRED" });
      return;
    }
    const [created] = await db
      .insert(usersTable)
      .values({
        phone,
        name: body.name.trim(),
        role: body.role ?? "student",
        phoneVerifiedAt: now,
      })
      .returning();
    user = created!;
  } else if (!user.phoneVerifiedAt) {
    await db
      .update(usersTable)
      .set({ phoneVerifiedAt: now })
      .where(eq(usersTable.id, user.id));
  }

  await createSession(res, user!.id, {
    ipAddress: clientIp(req),
    userAgent: clientUserAgent(req),
  });

  // Re-load with computed fields
  const u = await loadSessionUser(req);
  // loadSessionUser depends on cookie; it isn't set on req yet for this request,
  // so just respond from what we know.
  res.json({
    id: user!.id,
    name: user!.name,
    phone: user!.phone,
    role: user!.role,
    email: user!.email ?? null,
    phoneVerified: true,
    idVerified: !!user!.idVerifiedAt,
    schoolVerified: !!user!.schoolVerifiedAt,
    ownedTutorId: u?.ownedTutorId ?? null,
  });
});

router.get("/auth/me", async (req, res) => {
  res.json({ user: req.user ?? null });
});

router.post("/auth/logout", async (req, res) => {
  await destroySession(req, res);
  res.json({ ok: true });
});

router.post("/auth/digilocker/start", requireAuth, async (_req, res) => {
  if (!digilockerConfigured()) {
    res.status(503).json({
      error:
        "DigiLocker integration is not yet configured in this environment. An admin will verify your identity manually for now.",
      code: "DIGILOCKER_NOT_CONFIGURED",
    });
    return;
  }
  // TODO production: build authorize URL with PKCE + nonce + state.
  res.status(503).json({
    error: "DigiLocker production wire-up pending",
    code: "DIGILOCKER_NOT_CONFIGURED",
  });
});

router.post("/auth/digilocker/callback", requireAuth, async (req, res) => {
  // Validate the body even in stub mode so the contract stays honest.
  CompleteDigilockerBody.parse(req.body);
  if (!digilockerConfigured()) {
    res.status(503).json({
      error: "DigiLocker integration is not yet configured in this environment",
      code: "DIGILOCKER_NOT_CONFIGURED",
    });
    return;
  }
  // TODO production: exchange code → token → e-Aadhaar; mark idVerifiedAt.
  res.status(503).json({
    error: "DigiLocker production wire-up pending",
    code: "DIGILOCKER_NOT_CONFIGURED",
  });
});

// Silence "unused" lint for loadSessionUser in stub mode.
void loadSessionUser;

export default router;
