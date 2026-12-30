import "server-only";

import { createHash, randomInt, randomUUID } from "node:crypto";

export const OTP_LENGTH = 4;

export function generateReferenceCode(): string {
  return randomUUID().replace(/-/g, "").slice(0, 6);
}

export function generateCompletionOtp(): string {
  return String(randomInt(0, 10 ** OTP_LENGTH)).padStart(OTP_LENGTH, "0");
}

export function hashCompletionOtp(otp: string, referenceCode: string): string {
  return createHash("sha256").update(`${otp}:${referenceCode}`).digest("hex");
}
