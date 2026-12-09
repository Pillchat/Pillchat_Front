// Local UI development is enabled by default. Release builds stay off unless
// their own deployment explicitly opts in; setting false also disables dev.
export const MEMBERSHIP_CHECKOUT_ENABLED =
  process.env.NEXT_PUBLIC_MEMBERSHIP_CHECKOUT_ENABLED === "true" ||
  (process.env.NEXT_PUBLIC_MEMBERSHIP_CHECKOUT_ENABLED !== "false" &&
    process.env.NODE_ENV === "development");

export const MEMBERSHIP_PASSES = [
  { days: 15, price: 2_900, name: "15일 이용권" },
  { days: 30, price: 3_900, name: "30일 이용권" },
] as const;

export type MembershipPass = (typeof MEMBERSHIP_PASSES)[number];
