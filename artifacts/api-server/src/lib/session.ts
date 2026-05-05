import type { Request, Response } from "express";
import { randomBytes } from "node:crypto";
import { and, eq, gt } from "drizzle-orm";
import { db, sessionsTable, usersTable, tutorsTable } from "@workspace/db";

const SESSION_COOKIE = "tlsid";
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

export interface SessionUser {
  id: number;
  name: string;
  phone: string;
  role: string;
  email: string | null;
  phoneVerified: boolean;
  idVerified: boolean;
  schoolVerified: boolean;
  ownedTutorId: number | null;
}

function newSessionId(): string {
  return randomBytes(32).toString("hex");
}

export async function createSession(
  res: Response,
  userId: number,
  meta: { ipAddress: string | null; userAgent: string | null },
): Promise<string> {
  const id = newSessionId();
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  await db.insert(sessionsTable).values({
    id,
    userId,
    expiresAt,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  const isProd = process.env["NODE_ENV"] === "production";
  res.cookie(SESSION_COOKIE, id, {
    httpOnly: true,
    sameSite: "lax",
    secure: isProd,
    path: "/",
    maxAge: SESSION_TTL_MS,
  });
  return id;
}

export async function destroySession(req: Request, res: Response): Promise<void> {
  const id = req.cookies?.[SESSION_COOKIE];
  if (id) {
    await db.delete(sessionsTable).where(eq(sessionsTable.id, id));
  }
  res.clearCookie(SESSION_COOKIE, { path: "/" });
}

export async function loadSessionUser(req: Request): Promise<SessionUser | null> {
  const id = req.cookies?.[SESSION_COOKIE];
  if (!id || typeof id !== "string") return null;
  const now = new Date();
  const rows = await db
    .select({
      userId: sessionsTable.userId,
      user: usersTable,
    })
    .from(sessionsTable)
    .innerJoin(usersTable, eq(usersTable.id, sessionsTable.userId))
    .where(and(eq(sessionsTable.id, id), gt(sessionsTable.expiresAt, now)))
    .limit(1);
  if (rows.length === 0) return null;
  const u = rows[0]!.user;

  // Look up whether they own a tutor profile
  const tutorRows = await db
    .select({ id: tutorsTable.id })
    .from(tutorsTable)
    .where(eq(tutorsTable.ownerUserId, u.id))
    .limit(1);

  return {
    id: u.id,
    name: u.name,
    phone: u.phone,
    role: u.role,
    email: u.email ?? null,
    phoneVerified: !!u.phoneVerifiedAt,
    idVerified: !!u.idVerifiedAt,
    schoolVerified: !!u.schoolVerifiedAt,
    ownedTutorId: tutorRows[0]?.id ?? null,
  };
}

export function clientIp(req: Request): string | null {
  const xff = req.headers["x-forwarded-for"];
  if (typeof xff === "string" && xff.length > 0) {
    return xff.split(",")[0]!.trim();
  }
  return req.ip ?? null;
}

export function clientUserAgent(req: Request): string | null {
  const ua = req.headers["user-agent"];
  return typeof ua === "string" ? ua.slice(0, 500) : null;
}
