import type { OAuthProvider } from "./oauthSignup";
import { nachocodeSandbox } from "@/lib/client/nativeApp";

const NACHOCODE_API_KEY = process.env.NEXT_PUBLIC_NACHOCODE_API_KEY || "";

const isBrowser = () => typeof window !== "undefined";

type NativeOAuthOptions = { signal?: AbortSignal };

const abortError = () =>
  Object.assign(new Error("로그인 요청이 취소되었습니다."), {
    name: "AbortError",
  });

export const throwIfNativeOAuthAborted = (signal?: AbortSignal) => {
  if (signal?.aborted) throw abortError();
};

function waitForSdk<T>(
  start: (
    resolve: (value: T) => void,
    reject: (error: unknown) => void,
  ) => void,
  timeoutMs: number,
  timeoutMessage: string,
  signal?: AbortSignal,
) {
  return new Promise<T>((resolve, reject) => {
    if (signal?.aborted) {
      reject(abortError());
      return;
    }
    let settled = false;
    const finish = (error: unknown, value?: T) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
      if (error) reject(error);
      else resolve(value as T);
    };
    const onAbort = () => finish(abortError());
    const timer = setTimeout(
      () => finish(new Error(timeoutMessage)),
      timeoutMs,
    );
    signal?.addEventListener("abort", onAbort, { once: true });
    try {
      start(
        (value) => finish(null, value),
        (error) =>
          finish(
            error ||
              new Error("앱 로그인을 완료하지 못했습니다. 다시 시도해주세요."),
          ),
      );
    } catch (error) {
      finish(
        error ||
          new Error("앱 로그인을 완료하지 못했습니다. 다시 시도해주세요."),
      );
    }
  });
}

export const isNachocodeApp = async ({ signal }: NativeOAuthOptions = {}) => {
  throwIfNativeOAuthAborted(signal);
  if (!isBrowser() || !window.Nachocode) return false;

  if (!NACHOCODE_API_KEY) {
    throw new Error("Nachocode API 키가 설정되지 않았습니다.");
  }

  const sdk = window.Nachocode;
  await waitForSdk<void>(
    (resolve, reject) => {
      sdk
        .initAsync(NACHOCODE_API_KEY, { sandbox: nachocodeSandbox })
        .then(resolve, reject);
    },
    10_000,
    "앱 로그인 준비가 지연되고 있습니다. 잠시 후 다시 시도해주세요.",
    signal,
  );
  throwIfNativeOAuthAborted(signal);
  return sdk.env.isApp();
};

const getSdkErrorMessage = (
  result: NachocodeResult | undefined,
  providerLabel: string,
) =>
  typeof result?.message === "string" && result.message.trim()
    ? result.message
    : `${providerLabel} 네이티브 로그인에 실패했습니다.`;

const getGoogleNativeToken = () =>
  new Promise<string>((resolve, reject) => {
    const google = window.Nachocode?.google;

    if (!google) {
      reject(new Error("Nachocode Google 로그인이 지원되지 않습니다."));
      return;
    }

    google.login((result, idToken) => {
      if (result?.status !== "success") {
        reject(new Error(getSdkErrorMessage(result, "Google")));
        return;
      }

      if (!idToken) {
        reject(new Error("Google 네이티브 ID 토큰이 없습니다."));
        return;
      }

      resolve(idToken);
    });
  });

const getKakaoNativeToken = ({ signal }: NativeOAuthOptions = {}) =>
  waitForSdk<string>(
    (resolve, reject) => {
      const kakao = window.Nachocode?.kakao;

      if (!kakao) {
        reject(new Error("Nachocode 카카오 로그인이 지원되지 않습니다."));
        return;
      }

      kakao.login((result, loginData) => {
        if (result?.status !== "success") {
          reject(new Error(getSdkErrorMessage(result, "카카오")));
          return;
        }

        if (
          typeof loginData?.accessToken !== "string" ||
          !loginData.accessToken.trim()
        ) {
          reject(new Error("카카오 네이티브 access token이 없습니다."));
          return;
        }

        resolve(loginData.accessToken);
      });
    },
    120_000,
    "카카오 로그인 응답이 지연되고 있습니다. 로그인 화면을 닫고 다시 시도해주세요.",
    signal,
  );

export const getNachocodeNativeOAuthToken = (
  provider: OAuthProvider,
  options: NativeOAuthOptions = {},
) => {
  throwIfNativeOAuthAborted(options.signal);
  if (provider === "google") return getGoogleNativeToken();
  return getKakaoNativeToken(options);
};
