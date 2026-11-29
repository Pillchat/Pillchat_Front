import { POLICY_VERSION } from "./policy";

export type SignupConsents = {
  version: string;
  age14: boolean;
  terms: boolean;
  privacy: boolean;
  marketingPersonalInfo: boolean;
  marketingPush: boolean;
  marketingEmail: boolean;
};
export function emptySignupConsents(): SignupConsents {
  return {
    version: POLICY_VERSION,
    age14: false,
    terms: false,
    privacy: false,
    marketingPersonalInfo: false,
    marketingPush: false,
    marketingEmail: false,
  };
}
export function validSignupConsents(value: unknown): value is SignupConsents {
  if (!value || typeof value !== "object") return false;
  const v = value as SignupConsents;
  return (
    v.version === POLICY_VERSION &&
    v.age14 === true &&
    v.terms === true &&
    v.privacy === true &&
    [v.marketingPersonalInfo, v.marketingPush, v.marketingEmail].every(
      (item) => typeof item === "boolean",
    ) &&
    (!(v.marketingPush || v.marketingEmail) || v.marketingPersonalInfo)
  );
}

export function toAccountPolicyConsent(consent: SignupConsents) {
  return {
    version: consent.version,
    termsAccepted: consent.terms,
    privacyAccepted: consent.privacy,
    ageConfirmed: consent.age14,
    marketing: {
      privacyAgreed: consent.marketingPersonalInfo,
      pushAgreed: consent.marketingPush,
      emailAgreed: consent.marketingEmail,
    },
  };
}
