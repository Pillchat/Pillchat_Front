import { fetchAPI } from "@/lib/client/fetch";

export type Membership = {
  planName: string;
  passDays?: number | null;
  endDate?: string | null;
  purchaseUserId?: string;
  purchaseEnvironment?: "production" | "sandbox";
  storeProducts?: Record<string, string>;
  purchaseStatus?: "PENDING" | "CONFIRMED" | "REFUNDED";
};

export function isMembershipActive(
  membership: Pick<Membership, "passDays" | "endDate"> | undefined,
  now = Date.now(),
) {
  return (
    Number.isFinite(membership?.passDays) &&
    (membership?.passDays ?? 0) > 0 &&
    !!membership?.endDate &&
    Date.parse(membership.endDate) > now
  );
}

export function readMembership(purchaseId?: number): Promise<Membership> {
  return fetchAPI(
    "/api/subscription/my",
    "GET",
    purchaseId === undefined ? undefined : { purchaseId },
  );
}
