import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import { and, eq, gt, isNull, sql } from "drizzle-orm";
import { db, otpCodesTable } from "@workspace/db";
import { logger } from "./logger";

const CODE_LENGTH = 6;
const CODE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const MAX_ATTEMPTS = 5;
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const RATE_LIMIT_MAX_PER_PHONE = 5; // max 5 sends per phone per window
const RATE_LIMIT_MAX_PER_IP = 15; // max 15 sends per IP per window (covers shared NATs)

export type OtpRequestResult =
  | { ok: true; devCode: string | null }
  | { ok: false; reason: "rate_limited" };

export type OtpVerifyResult =
  | { ok: true }
  | {
      ok: false;
      reason: "no_code" | "expired" | "too_many_attempts" | "mismatch";
    };

const isDev = process.env["NODE_ENV"] !== "production";

function getOtpSecret(): string {
  const s = process.env["SESSION_SECRET"];
  if (!s || s.length < 16) {
    throw new Error(
      "SESSION_SECRET is required and must be at least 16 chars (used as OTP HMAC key).",
    );
  }
  return s;
}

/**
 * HMAC-SHA256 keyed by SESSION_SECRET. Storing only the keyed digest means a
 * leaked DB cannot be brute-forced offline without also leaking the key.
 */
function hashCode(phone: string, code: string): string {
  return createHmac("sha256", getOtpSecret())
    .update(`${phone}:${code}`)
    .digest("hex");
}

function constantTimeEq(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  return timingSafeEqual(Buffer.from(a), Buffer.from(b));
}

function generateCode(): string {
  let s = "";
  for (let i = 0; i < CODE_LENGTH; i++) s += randomInt(0, 10).toString();
  return s;
}

export async function requestOtp(
  phone: string,
  ipAddress: string | null,
): Promise<OtpRequestResult> {
  const since = new Date(Date.now() - RATE_LIMIT_WINDOW_MS);

  // Per-phone rate limit
  const phoneRow = await db
    .select({ recent: sql<number>`count(*)::int` })
    .from(otpCodesTable)
    .where(and(eq(otpCodesTable.phone, phone), gt(otpCodesTable.createdAt, since)));
  const recentByPhone = phoneRow[0]?.recent ?? 0;
  if (recentByPhone >= RATE_LIMIT_MAX_PER_PHONE) {
    return { ok: false, reason: "rate_limited" };
  }

  // Per-IP rate limit (defends against many-number flooding from one source)
  if (ipAddress) {
    const ipRow = await db
      .select({ recent: sql<number>`count(*)::int` })
      .from(otpCodesTable)
      .where(
        and(
          eq(otpCodesTable.ipAddress, ipAddress),
          gt(otpCodesTable.createdAt, since),
        ),
      );
    const recentByIp = ipRow[0]?.recent ?? 0;
    if (recentByIp >= RATE_LIMIT_MAX_PER_IP) {
      return { ok: false, reason: "rate_limited" };
    }
  }

  const code = generateCode();
  const codeHash = hashCode(phone, code);
  const expiresAt = new Date(Date.now() + CODE_TTL_MS);

  await db.insert(otpCodesTable).values({
    phone,
    codeHash,
    expiresAt,
    ipAddress,
  });

  if (isDev) {
    logger.info({ phone, code }, "[DEV] OTP issued");
    return { ok: true, devCode: code };
  }

  // PRODUCTION: integrate your SMS provider here.
  // Example (MSG91 / Twilio / AWS SNS):
  //   await smsProvider.send(phone, `Your TutorLink code is ${code}`);
  logger.info({ phone }, "OTP issued (production stub — wire in SMS provider)");
  return { ok: true, devCode: null };
}

export async function verifyOtp(
  phone: string,
  code: string,
): Promise<OtpVerifyResult> {
  const codeHash = hashCode(phone, code);
  const now = new Date();

  // Find the most recent unconsumed code for this phone
  const candidates = await db
    .select()
    .from(otpCodesTable)
    .where(and(eq(otpCodesTable.phone, phone), isNull(otpCodesTable.consumedAt)))
    .orderBy(sql`${otpCodesTable.createdAt} DESC`)
    .limit(1);

  if (candidates.length === 0) return { ok: false, reason: "no_code" };
  const row = candidates[0]!;

  if (row.expiresAt < now) return { ok: false, reason: "expired" };
  if (row.attempts >= MAX_ATTEMPTS)
    return { ok: false, reason: "too_many_attempts" };

  if (!constantTimeEq(row.codeHash, codeHash)) {
    await db
      .update(otpCodesTable)
      .set({ attempts: row.attempts + 1 })
      .where(eq(otpCodesTable.id, row.id));
    return { ok: false, reason: "mismatch" };
  }

  await db
    .update(otpCodesTable)
    .set({ consumedAt: now })
    .where(eq(otpCodesTable.id, row.id));

  return { ok: true };
}
