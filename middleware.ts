import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { MEMBERSHIP_CHECKOUT_ENABLED } from "./constants/membership";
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
  const { pathname } = request.nextUrl;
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
    "/((?!api/|_next/|brand/|fonts/|icons/|illustrations/|favicon\\.ico$).*)",
  ],
};
