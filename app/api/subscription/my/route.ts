import { NextResponse, type NextRequest } from "next/server";
import { MEMBERSHIP_CHECKOUT_ENABLED } from "@/constants/membership";
import { backendProxy } from "@/lib/server/backendProxy";

export function GET(request: NextRequest) {
  if (MEMBERSHIP_CHECKOUT_ENABLED) {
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
