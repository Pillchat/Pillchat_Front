import type { NextRequest } from "next/server";
import { MEMBERSHIP_CHECKOUT_ENABLED } from "@/constants/membership";
import { serverFetch } from "@/lib/server/fetch";

const sandbox = process.env.NEXT_PUBLIC_NACHOCODE_SANDBOX === "true";
const allowedEmail =
  process.env.MEMBERSHIP_CHECKOUT_ALLOWED_EMAIL?.trim().toLowerCase();

export function canManageMembership(
  profile: { id?: unknown; email?: unknown } | null,
) {
  const id = profile?.id;
  if (
    !MEMBERSHIP_CHECKOUT_ENABLED ||
    typeof id !== "number" ||
    !Number.isSafeInteger(id) ||
    id <= 0
  ) {
    return false;
  }

  // Only sandbox purchases are limited to the designated test account.
  if (!sandbox) return true;
  return (
    !!allowedEmail &&
    typeof profile?.email === "string" &&
    profile.email.trim().toLowerCase() === allowedEmail
  );
}

export async function hasMembershipCheckoutAccess(request: NextRequest) {
  if (!MEMBERSHIP_CHECKOUT_ENABLED || (sandbox && !allowedEmail)) return false;

  try {
    const profile = await serverFetch("/api/profile/me", {
      method: "GET",
      request,
    });
    return canManageMembership(profile);
  } catch {
    return false;
  }
}
