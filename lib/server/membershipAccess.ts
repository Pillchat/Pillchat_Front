import type { NextRequest } from "next/server";
import { MEMBERSHIP_CHECKOUT_ENABLED } from "@/constants/membership";
import { serverFetch } from "@/lib/server/fetch";

const allowedEmail =
  process.env.MEMBERSHIP_CHECKOUT_ALLOWED_EMAIL?.trim().toLowerCase();
const sandboxTesterEmail =
  process.env.NEXT_PUBLIC_NACHOCODE_SANDBOX === "true"
    ? process.env.MEMBERSHIP_SANDBOX_TESTER_EMAIL?.trim().toLowerCase()
    : undefined;

export function canManageMembership(profile: { email?: unknown } | null) {
  const email =
    typeof profile?.email === "string" ? profile.email.trim().toLowerCase() : "";
  return (
    MEMBERSHIP_CHECKOUT_ENABLED &&
    !!email &&
    (email === allowedEmail || email === sandboxTesterEmail)
  );
}

export async function hasMembershipCheckoutAccess(request: NextRequest) {
  if (!MEMBERSHIP_CHECKOUT_ENABLED || (!allowedEmail && !sandboxTesterEmail))
    return false;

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
