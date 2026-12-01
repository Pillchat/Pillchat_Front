export class OAuthBackendUnavailableError extends Error {}

/** One attempt only: a provider code may have been consumed even if the response is lost. */
export async function postOAuthBackend(url: string, body: unknown) {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout>;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new OAuthBackendUnavailableError());
    }, 12_000);
  });
  try {
    return await Promise.race([
      deadline,
      (async () => {
        const response = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
          signal: controller.signal,
          cache: "no-store",
        });
        const data = await response.json().catch(() => null);
        return { response, data };
      })(),
    ]);
  } catch {
    throw new OAuthBackendUnavailableError();
  } finally {
    clearTimeout(timer!);
  }
}

export const oauthBackendUnavailable = {
  success: false,
  code: "OAUTH_PROVIDER_UNAVAILABLE",
  message: "로그인 서버에 연결하지 못했습니다. 잠시 후 다시 로그인해주세요.",
};

export function oauthFailureMessage(
  code: string | undefined,
  providerLabel = "소셜",
) {
  switch (code) {
    case "ALREADY_EXIST_EMAIL":
      return providerLabel === "카카오"
        ? "이미 가입된 이메일입니다. 기존 방식으로 로그인한 뒤 마이페이지의 계정 연결에서 카카오를 연결해주세요."
        : "이미 사용 중인 이메일입니다. 기존에 가입한 계정과 로그인 방식을 확인해주세요.";
    case "INVALID_OAUTH_TOKEN":
      return `${providerLabel} 인증이 만료되었거나 이미 처리되었습니다. 로그인을 다시 시작해주세요.`;
    case "OAUTH_PROVIDER_UNAVAILABLE":
      return `${providerLabel} 로그인을 지금 완료할 수 없습니다. 잠시 후 다시 시도해주세요.`;
    case "OAUTH_EMAIL_REQUIRED":
      return `${providerLabel} 계정의 이메일 제공 동의가 필요합니다. 동의 내용을 확인한 뒤 다시 로그인해주세요.`;
    case "EXPIRED_OAUTH_SIGNUP_TOKEN":
      return "가입 인증이 만료되었거나 이미 처리되었습니다. 로그인을 다시 시작해주세요.";
    default:
      return undefined;
  }
}
