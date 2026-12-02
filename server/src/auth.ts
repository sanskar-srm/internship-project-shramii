import {
  createHmac,
  randomBytes,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";
import type { User } from "./types.ts";

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${scryptSync(password, salt, 64).toString("hex")}`;
}
export function checkPassword(password: string, saved: string): boolean {
  const [salt, digest] = saved.split(":");
  const actual = scryptSync(password, salt, 64);
  const expected = Buffer.from(digest, "hex");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
const encode = (value: unknown) =>
  Buffer.from(JSON.stringify(value)).toString("base64url");
const sign = (body: string, secret: string) =>
  createHmac("sha256", secret).update(body).digest("base64url");
export function issueToken(
  user: User,
  secret: string,
  lifetime = 3600,
): string {
  const now = Math.floor(Date.now() / 1000);
  const body = `${encode({ alg: "HS256", typ: "JWT" })}.${encode({ sub: user.id, iat: now, exp: now + lifetime, iss: "shramii" })}`;
  return `${body}.${sign(body, secret)}`;
}
export function verifyToken(token: string, secret: string): number {
  const [head, payload, signature, extra] = token.split(".");
  if (!head || !payload || !signature || extra)
    throw new Error("Invalid token");
  const actual = Buffer.from(signature);
  const expected = Buffer.from(sign(`${head}.${payload}`, secret));
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected))
    throw new Error("Invalid token");
  const header = JSON.parse(Buffer.from(head, "base64url").toString()) as {
    alg?: string;
  };
  const data = JSON.parse(Buffer.from(payload, "base64url").toString()) as {
    sub?: number;
    exp?: number;
    iss?: string;
  };
  if (
    header.alg !== "HS256" ||
    data.iss !== "shramii" ||
    !Number.isSafeInteger(data.sub) ||
    typeof data.exp !== "number" ||
    !Number.isFinite(data.exp) ||
    data.exp <= Date.now() / 1000
  )
    throw new Error("Token expired or invalid");
  return data.sub!;
}
