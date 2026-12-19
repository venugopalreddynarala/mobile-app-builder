import { apiError } from "@/lib/api-route";
import { errorCode, friendlyError } from "@/lib/errors";

const STATUS: Record<string, number> = { FORBIDDEN: 403, ALREADY_PAID: 409, REQUEST_PENDING: 409, NO_ONLINE_PAYMENT: 409, BILL_CHANGED: 409 };

// Turns a database rule failure into a status and a sentence the phone can show as is.
export function check(error: { message: string } | null): void {
  if (!error) return;
  const code = errorCode(error.message);
  if (!code) throw error;
  throw apiError(STATUS[code] ?? (code.endsWith("_NOT_FOUND") ? 404 : 400), friendlyError(error.message));
}
