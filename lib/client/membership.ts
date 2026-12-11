import { fetchAPI } from "@/lib/client/fetch";

export type Membership = {
  planName: string;
  passDays?: number | null;
  endDate?: string | null;
  purchaseUserId?: string;
  purchaseEnvironment?: "production" | "sandbox";
  storeProducts?: Record<string, string>;
  purchaseStatus?: "PENDING" | "CONFIRMED" | "REFUNDED" | "EXPIRED";
};

export function membershipEndTime(endDate: string | null | undefined) {
  if (!endDate) return NaN;
  // Legacy membership responses send the Korean local time without an offset.
  return Date.parse(
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?$/.test(endDate)
      ? `${endDate}+09:00`
      : endDate,
  );
}

export function isMembershipActive(
  membership: Pick<Membership, "passDays" | "endDate"> | undefined,
  now = Date.now(),
) {
  return (
    Number.isFinite(membership?.passDays) &&
    (membership?.passDays ?? 0) > 0 &&
    membershipEndTime(membership?.endDate) > now
  );
}

export function readMembership(
  purchaseId?: number,
  playTest = false,
): Promise<Membership> {
  const query = {
    ...(purchaseId !== undefined && { purchaseId }),
    ...(playTest && { playTest: true }),
  };
  return fetchAPI(
    "/api/subscription/my",
    "GET",
    purchaseId !== undefined || playTest ? query : undefined,
  );
}
