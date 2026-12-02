import { createHmac, randomBytes, scrypt, timingSafeEqual } from "node:crypto";

const KEY_LENGTH = 64;

function scryptAsync(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, KEY_LENGTH, (error, key) => (error ? reject(error) : resolve(key)));
  });
}

/** Returns "salt:hash" in hex. */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const hash = await scryptAsync(password, salt);
  return `${salt.toString("hex")}:${hash.toString("hex")}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [saltHex, hashHex] = stored.split(":");
  if (!saltHex || !hashHex) return false;
  const expected = Buffer.from(hashHex, "hex");
  const actual = await scryptAsync(password, Buffer.from(saltHex, "hex"));
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

function sign(payload: string, secret: string): string {
  return createHmac("sha256", secret).update(payload).digest("base64url");
}

/** Session token: "<userId>.<sessionVersion>.<expiresAtMs>.<hmac>". */
export function createToken(
  userId: string,
  version: number,
  expiresAt: number,
  secret: string,
): string {
  const payload = `${userId}.${version}.${expiresAt}`;
  return `${payload}.${sign(payload, secret)}`;
}

/** Returns the user id and session version when the token is authentic and unexpired. */
export function readToken(
  token: string,
  secret: string,
  now: number,
): { userId: string; version: number } | null {
  const parts = token.split(".");
  if (parts.length !== 4) return null;
  const [userId, version, expires, signature] = parts as [string, string, string, string];
  if (!safeEqual(sign(`${userId}.${version}.${expires}`, secret), signature)) return null;
  const expiresAt = Number(expires);
  if (!Number.isFinite(expiresAt) || expiresAt <= now) return null;
  return { userId, version: Number(version) };
}

/** Constant-time string comparison. */
export function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export function newId(): string {
  return randomBytes(9).toString("base64url");
}
