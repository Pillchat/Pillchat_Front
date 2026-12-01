const KAKAO_OAUTH_STATE_KEY = "kakao_oauth_state";
const KAKAO_OAUTH_REMEMBER_ME_KEY = "kakao_oauth_remember_me";
const KAKAO_OAUTH_REQUEST_KEY = "kakao_oauth_request";
const REQUEST_MAX_AGE_MS = 30 * 60 * 1000;

const KAKAO_AUTHORIZATION_URL = "https://kauth.kakao.com/oauth/authorize";

const isBrowser = () => typeof window !== "undefined";

const createRandomState = () => {
  if (isBrowser() && window.crypto?.getRandomValues) {
    const values = new Uint8Array(16);
    window.crypto.getRandomValues(values);
    return Array.from(values)
      .map((value) => value.toString(16).padStart(2, "0"))
      .join("");
  }

  throw new Error(
    "안전한 로그인 요청을 만들 수 없습니다. 최신 브라우저에서 다시 시도해주세요.",
  );
};

export const getKakaoOAuthRedirectUri = () => {
  if (!isBrowser()) return "";
  const configuredRedirectUri =
    process.env.NEXT_PUBLIC_KAKAO_REDIRECT_URI?.trim();
  const redirectUri =
    configuredRedirectUri || `${window.location.origin}/login/oauth/kakao`;
  let url: URL;
  try {
    url = new URL(redirectUri);
  } catch {
    throw new Error("카카오 로그인 복귀 주소 설정을 확인해주세요.");
  }
  if (
    url.origin !== window.location.origin ||
    url.pathname !== "/login/oauth/kakao" ||
    url.search ||
    url.hash ||
    url.username ||
    url.password
  ) {
    throw new Error(
      "현재 앱 주소와 카카오 로그인 복귀 주소가 다릅니다. 서비스 관리자에게 문의해주세요.",
    );
  }
  return url.href;
};

export const buildKakaoOAuthUrl = ({ rememberMe }: { rememberMe: boolean }) => {
  const clientId = process.env.NEXT_PUBLIC_KAKAO_REST_API_KEY;
  const redirectUri = getKakaoOAuthRedirectUri();

  if (!clientId) {
    throw new Error("카카오 REST API 키가 설정되지 않았습니다.");
  }

  if (!redirectUri) {
    throw new Error("카카오 OAuth Redirect URI를 만들 수 없습니다.");
  }

  const state = createRandomState();
  try {
    window.sessionStorage.setItem(
      KAKAO_OAUTH_REQUEST_KEY,
      JSON.stringify({
        state,
        redirectUri,
        createdAt: Date.now(),
      }),
    );
    window.sessionStorage.setItem(KAKAO_OAUTH_STATE_KEY, state);
    window.sessionStorage.setItem(
      KAKAO_OAUTH_REMEMBER_ME_KEY,
      String(rememberMe),
    );
  } catch {
    throw new Error(
      "로그인 정보를 임시 저장할 수 없습니다. 브라우저의 사이트 데이터 설정을 확인해주세요.",
    );
  }

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    state,
  });

  return `${KAKAO_AUTHORIZATION_URL}?${params.toString()}`;
};

export const getStoredKakaoOAuthState = () => {
  if (!isBrowser()) return null;
  return window.sessionStorage.getItem(KAKAO_OAUTH_STATE_KEY);
};

export const getStoredKakaoOAuthRememberMe = () => {
  if (!isBrowser()) return false;
  return window.sessionStorage.getItem(KAKAO_OAUTH_REMEMBER_ME_KEY) === "true";
};

export const clearStoredKakaoOAuth = (expectedState?: string) => {
  if (!isBrowser()) return;
  if (expectedState && getStoredKakaoOAuthState() !== expectedState) return;
  window.sessionStorage.removeItem(KAKAO_OAUTH_STATE_KEY);
  window.sessionStorage.removeItem(KAKAO_OAUTH_REMEMBER_ME_KEY);
  window.sessionStorage.removeItem(KAKAO_OAUTH_REQUEST_KEY);
};

/** Consume before exchanging the one-use code, including across reload/remount. */
export const consumeKakaoOAuthRequest = (returnedState: string | null) => {
  const state = getStoredKakaoOAuthState();
  if (!returnedState || !state || returnedState !== state) {
    throw new Error(
      "카카오 로그인 요청이 만료되었거나 이미 처리되었습니다. 다시 로그인해주세요.",
    );
  }
  let redirectUri = getKakaoOAuthRedirectUri();
  const raw = window.sessionStorage.getItem(KAKAO_OAUTH_REQUEST_KEY);
  if (raw) {
    let request;
    try {
      request = JSON.parse(raw);
    } catch {
      clearStoredKakaoOAuth(state);
      throw new Error(
        "카카오 로그인 요청을 확인할 수 없습니다. 다시 로그인해주세요.",
      );
    }
    if (
      request.state !== state ||
      typeof request.createdAt !== "number" ||
      Date.now() - request.createdAt > REQUEST_MAX_AGE_MS ||
      request.createdAt > Date.now() ||
      request.redirectUri !== redirectUri
    ) {
      clearStoredKakaoOAuth(state);
      throw new Error(
        "카카오 로그인 요청이 만료되었거나 앱 주소가 변경되었습니다. 다시 로그인해주세요.",
      );
    }
    redirectUri = request.redirectUri;
  }
  const rememberMe = getStoredKakaoOAuthRememberMe();
  clearStoredKakaoOAuth(state);
  return { redirectUri, rememberMe };
};
