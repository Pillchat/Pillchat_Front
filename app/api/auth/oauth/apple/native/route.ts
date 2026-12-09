import type { NextRequest } from "next/server";
import { handleNativeOAuthProxy } from "../../_utils";

export const POST = (request: NextRequest) =>
  handleNativeOAuthProxy({
    request,
    provider: "apple",
    providerLabel: "Apple",
    backendPath: "/api/auth/oauth/apple/native",
  });
