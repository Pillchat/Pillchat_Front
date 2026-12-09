import { NextResponse } from "next/server";

// Do not forward purchase confirmations or product lookups while checkout is paused.
export function GET() {
  return NextResponse.json(
    {
      code: "MEMBERSHIP_CHECKOUT_DISABLED",
      message: "현재 멤버십 결제를 제공하지 않습니다.",
    },
    { status: 404, headers: { "Cache-Control": "no-store" } },
  );
}
