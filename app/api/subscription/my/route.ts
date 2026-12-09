import { NextResponse, type NextRequest } from "next/server";
import { hasMembershipCheckoutAccess } from "@/lib/server/membershipAccess";
import { backendProxy } from "@/lib/server/backendProxy";

export async function GET(request: NextRequest) {
  if (await hasMembershipCheckoutAccess(request)) {
    const purchaseId = request.nextUrl.searchParams.get("purchaseId");
    if (
      purchaseId !== null &&
      (!/^[1-9]\d*$/.test(purchaseId) ||
        !Number.isSafeInteger(Number(purchaseId)))
    ) {
      return NextResponse.json(
        { message: "유효한 구매 번호가 필요합니다." },
        { status: 400, headers: { "Cache-Control": "no-store" } },
      );
    }
    return backendProxy(request);
  }
  return NextResponse.json(
    {
      code: "MEMBERSHIP_CHECKOUT_DISABLED",
      message: "현재 멤버십 결제를 제공하지 않습니다.",
    },
    { status: 404, headers: { "Cache-Control": "no-store" } },
  );
}
