export const POLICY_VERSION = "2026-12-06";
export const POLICY_EFFECTIVE_AT = "2026-12-06T00:00:00+09:00";
export const POLICY_PUBLISHED_AT = "2026-11-29T00:00:00+09:00";

export function policyVersionFor(
  purpose: "signup" | "mypage",
  now: number = Date.now(),
): "2026-02-09" | typeof POLICY_VERSION {
  return purpose === "signup" || now >= Date.parse(POLICY_EFFECTIVE_AT)
    ? POLICY_VERSION
    : "2026-02-09";
}

export const policyNotices = [
  {
    id: "terms-20261129",
    title: "이용약관 개정 안내",
    document: "termsNotice",
  },
  {
    id: "privacy-20261129",
    title: "개인정보 처리방침 개정 안내",
    document: "privacyNotice",
  },
] as const;

export const HANDCRAFTED_REVIEW_NOTICE =
  "AI로 작성하거나 직접 제작한 초안을 검수자가 확인하고 수정한 콘텐츠입니다. 검수 후에도 오류가 있을 수 있으며, 오류로 신고된 내용은 확인 후 수정합니다.";
