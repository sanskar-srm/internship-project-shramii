import type { Order, User } from "./types.ts";
export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}
export function text(value: unknown, name: string, min = 1, max = 200): string {
  if (
    typeof value !== "string" ||
    value.trim().length < min ||
    value.trim().length > max
  )
    throw new HttpError(400, `${name} must be ${min}-${max} characters`);
  return value.trim();
}
export function email(value: unknown): string {
  const result = text(value, "Email", 5, 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(result))
    throw new HttpError(400, "Enter a valid email");
  return result;
}
export function positiveId(value: unknown): number {
  if (!/^[1-9]\d*$/.test(String(value)) || !Number.isSafeInteger(Number(value)))
    throw new HttpError(400, "Invalid ID");
  return Number(value);
}
export function canRead(user: User, order: Order): boolean {
  return (
    user.role === "ADMIN" ||
    (user.role === "CUSTOMER" && order.customerId === user.id) ||
    (user.role === "AGENT" && order.agentId === user.id)
  );
}
