import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, usersTable } from "@workspace/db";
import { RequestOtpBody, VerifyOtpBody } from "@workspace/api-zod";
import { requestOtp, verifyOtp } from "../lib/otp";
import {
  clientIp,
  clientUserAgent,
  createSession,
  destroySession,
  loadSessionUser,
} from "../lib/session";

const router: IRouter = Router();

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

export default router;
