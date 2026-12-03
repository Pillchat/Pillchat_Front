import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { MEMBERSHIP_CHECKOUT_ENABLED } from "@/constants/membership";
import { backendProxy } from "@/lib/server/backendProxy";

export const GET = (request: NextRequest) =>
  MEMBERSHIP_CHECKOUT_ENABLED
    ? backendProxy(request)
    : NextResponse.json(
        { code: "MEMBERSHIP_CHECKOUT_DISABLED" },
        { status: 404, headers: { "Cache-Control": "no-store" } },
      );
