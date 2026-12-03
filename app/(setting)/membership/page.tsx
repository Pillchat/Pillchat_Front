import { redirect } from "next/navigation";
import { MEMBERSHIP_CHECKOUT_ENABLED } from "@/constants/membership";
import MembershipCheckout from "./MembershipCheckout";

export default function MembershipPage() {
  if (!MEMBERSHIP_CHECKOUT_ENABLED) redirect("/mypage");
  return <MembershipCheckout />;
}
