import type { NextRequest } from "next/server";
import { MEMBERSHIP_CHECKOUT_ENABLED } from "@/constants/membership";
import { serverFetch } from "@/lib/server/fetch";

const allowedEmail =
  process.env.MEMBERSHIP_CHECKOUT_ALLOWED_EMAIL?.trim().toLowerCase();

export function canManageMembership(profile: { email?: unknown } | null) {
  return (
    MEMBERSHIP_CHECKOUT_ENABLED &&
    !!allowedEmail &&
    typeof profile?.email === "string" &&
    profile.email.trim().toLowerCase() === allowedEmail
  );
}

export async function hasMembershipCheckoutAccess(request: NextRequest) {
  if (!MEMBERSHIP_CHECKOUT_ENABLED || !allowedEmail) return false;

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
