import { redirect } from "next/navigation";

// Checkout is not shipped in this release. Keep old links safe without loading
// the native purchase SDK or a client-side checkout component.
export default function MembershipPage() {
  redirect("/mypage");
}
