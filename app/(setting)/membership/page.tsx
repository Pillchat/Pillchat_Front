import { redirect } from "next/navigation";
import { MEMBERSHIP_CHECKOUT_ENABLED } from "@/constants/membership";
import MembershipCheckout from "./_components/MembershipCheckout";

export default function MembershipPage() {
  if (!MEMBERSHIP_CHECKOUT_ENABLED) redirect("/mypage");
  return <MembershipCheckout />;
}
