import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { MEMBERSHIP_CHECKOUT_ENABLED } from "./constants/membership";
import {
  iosDeployment,
  iosReviewBackendReady,
} from "./lib/server/iosDeployment";
import {
  accountLinkCallback,
  isPublicPage,
  loginHrefForPage,
} from "./lib/shared/pageAccess";

const LOGIN_NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache, max-age=0, must-revalidate",
  "CDN-Cache-Control": "no-store",
  "Vercel-CDN-Cache-Control": "no-store",
};

const isLoginPath = (pathname: string) =>
  pathname === "/login" || pathname.startsWith("/login/");

export function middleware(request: NextRequest) {
  if (MEMBERSHIP_CHECKOUT_ENABLED && process.env.NODE_ENV !== "development") {
    return verifyIosDeployment(request);
  }
  return handleRequest(request);
}

async function verifyIosDeployment(request: NextRequest) {
  const deployment = iosDeployment({
    NEXT_PUBLIC_MEMBERSHIP_CHECKOUT_ENABLED:
      process.env.NEXT_PUBLIC_MEMBERSHIP_CHECKOUT_ENABLED,
    NEXT_PUBLIC_NACHOCODE_SANDBOX: process.env.NEXT_PUBLIC_NACHOCODE_SANDBOX,
    NEXT_PUBLIC_NACHOCODE_API_KEY: process.env.NEXT_PUBLIC_NACHOCODE_API_KEY,
    NEXT_PUBLIC_API_HOST: process.env.NEXT_PUBLIC_API_HOST,
    NEXT_PUBLIC_APPLE_SIGN_IN_ENABLED:
      process.env.NEXT_PUBLIC_APPLE_SIGN_IN_ENABLED,
    PILLCHAT_IOS_WEB_ORIGIN: process.env.PILLCHAT_IOS_WEB_ORIGIN,
    PILLCHAT_LEGACY_WEB_ORIGIN: process.env.PILLCHAT_LEGACY_WEB_ORIGIN,
    PILLCHAT_LEGACY_API_ORIGIN: process.env.PILLCHAT_LEGACY_API_ORIGIN,
  });
  if (!deployment || new URL(request.url).origin !== deployment.web) {
    return new NextResponse("Not found", {
      status: 404,
      headers: LOGIN_NO_STORE_HEADERS,
    });
  }
  if (deployment.sandbox && !(await iosReviewBackendReady(deployment.api))) {
    return new NextResponse("심사 서버 연결을 확인할 수 없습니다.", {
      status: 503,
      headers: LOGIN_NO_STORE_HEADERS,
    });
  }
  return handleRequest(request);
}

function handleRequest(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname.startsWith("/api/")) return NextResponse.next();
  if (
    !MEMBERSHIP_CHECKOUT_ENABLED &&
    (pathname === "/membership" || pathname.startsWith("/membership/"))
  ) {
    return NextResponse.redirect(new URL("/mypage", request.url));
  }

  // Let the callback recover an expired session on the client. Completion still
  // requires a service Bearer token and the original tab's one-time state.
  if (pathname === accountLinkCallback) {
    const response = NextResponse.next();
    for (const [name, value] of Object.entries(LOGIN_NO_STORE_HEADERS)) {
      response.headers.set(name, value);
    }
    response.headers.set("Referrer-Policy", "no-referrer");
    return response;
  }

  // 공개 경로는 통과
  if (isPublicPage(pathname)) {
    const response = NextResponse.next();

    if (isLoginPath(pathname)) {
      for (const [name, value] of Object.entries(LOGIN_NO_STORE_HEADERS)) {
        response.headers.set(name, value);
      }
    }

    return response;
  }

  // 쿠키에서 토큰 확인
  const token = request.cookies.get("access_token")?.value;

  if (!token) {
    const loginUrl = new URL(
      loginHrefForPage(`${pathname}${request.nextUrl.search}`),
      request.url,
    );
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/|brand/|fonts/|icons/|illustrations/|favicon\\.ico$).*)",
  ],
};
