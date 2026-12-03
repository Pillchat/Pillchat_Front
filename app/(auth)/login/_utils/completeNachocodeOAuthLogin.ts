import type { OAuthProvider } from "./oauthSignup";
import {
  clearPendingOAuthSignup,
  getOAuthEmail,
  getOAuthName,
  getOAuthRequiresOnboarding,
  getOAuthSignupToken,
  savePendingOAuthSignup,
} from "./oauthSignup";
import {
  getAppleNativeCredentials,
  getNachocodeNativeOAuthToken,
  throwIfNativeOAuthAborted,
} from "./nachocodeNativeOAuth";
import { requestOAuthJson } from "@/lib/client/oauthRequest";
import { clearSignupDraft } from "@/lib/client/signupDraft";

type CompleteNachocodeOAuthLoginParams = {
  provider: OAuthProvider;
  rememberMe: boolean;
  signal?: AbortSignal;
  saveTokensAndSetupRefresh: (
    accessToken: string,
    refreshToken: string,
    rememberMe?: boolean,
  ) => void;
};

type NativeOAuthResult = "authenticated" | "onboarding";

const providerLabels: Record<OAuthProvider, string> = {
  google: "Google",
  kakao: "카카오",
  apple: "Apple",
};

const getAccessToken = (data: any) =>
  data?.access_token ?? data?.accessToken ?? data?.access ?? data?.token;

const getRefreshToken = (data: any) =>
  data?.refresh_token ?? data?.refreshToken ?? data?.refresh;

export const completeNachocodeOAuthLogin = async ({
  provider,
  rememberMe,
  saveTokensAndSetupRefresh,
  signal,
}: CompleteNachocodeOAuthLoginParams): Promise<NativeOAuthResult> => {
  const providerLabel = providerLabels[provider];
  throwIfNativeOAuthAborted(signal);
  const credentials =
    provider === "apple"
      ? await getAppleNativeCredentials({ signal })
      : { token: await getNachocodeNativeOAuthToken(provider, { signal }) };
  throwIfNativeOAuthAborted(signal);
  const result = await requestOAuthJson(
    `/api/auth/oauth/${provider}/native`,
    credentials,
    { signal },
  );
  throwIfNativeOAuthAborted(signal);

  if (getOAuthRequiresOnboarding(result.data)) {
    const oauthSignupToken = getOAuthSignupToken(result.data);

    if (!oauthSignupToken) {
      throw new Error(`${providerLabel} OAuth 임시 가입 토큰이 없습니다.`);
    }

    savePendingOAuthSignup({
      provider,
      oauthSignupToken,
      rememberMe,
      email: getOAuthEmail(result.data),
      name: getOAuthName(result.data),
    });
    if (provider !== "google") clearSignupDraft();

    return "onboarding";
  }

  const accessToken = getAccessToken(result.data);
  const refreshToken = getRefreshToken(result.data);

  if (
    typeof accessToken !== "string" ||
    !accessToken.trim() ||
    typeof refreshToken !== "string" ||
    !refreshToken.trim()
  ) {
    throw new Error(`${providerLabel} 로그인 응답에 토큰 데이터가 없습니다.`);
  }

  saveTokensAndSetupRefresh(accessToken, refreshToken, rememberMe);
  clearSignupDraft();
  clearPendingOAuthSignup();

  return "authenticated";
};
