export class OAuthRequestError extends Error {
  constructor(
    message: string,
    readonly code?: string,
  ) {
    super(message);
    this.name = "OAuthRequestError";
  }
}

/** Never retry an OAuth POST automatically: its code or signup token may be consumed. */
export async function requestOAuthJson<T = any>(
  url: string,
  body: unknown,
  options: { signal?: AbortSignal; timeoutMs?: number } = {},
): Promise<T> {
  const controller = new AbortController();
  let rejectStopped: (error: Error) => void = () => {};
  const stopped = new Promise<never>((_, reject) => {
    rejectStopped = reject;
  });
  const cancel = () => {
    controller.abort();
    rejectStopped(
      new OAuthRequestError("로그인 요청이 취소되었습니다.", "OAUTH_ABORTED"),
    );
  };
  if (options.signal?.aborted) cancel();
  else options.signal?.addEventListener("abort", cancel, { once: true });

  const timer = setTimeout(() => {
    controller.abort();
    rejectStopped(
      new OAuthRequestError(
        "로그인 응답이 지연되고 있습니다. 연결 상태를 확인한 뒤 다시 로그인해주세요.",
        "OAUTH_TIMEOUT",
      ),
    );
  }, options.timeoutMs ?? 15_000);

  const request = async () => {
    if (controller.signal.aborted) return stopped;
    let response: Response;
    try {
      response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: controller.signal,
        cache: "no-store",
      });
    } catch {
      if (controller.signal.aborted) return stopped;
      throw new OAuthRequestError(
        "서버에 연결하지 못했습니다. 연결 상태를 확인한 뒤 다시 시도해주세요.",
        "OAUTH_NETWORK_ERROR",
      );
    }
    const result = await response.json().catch(() => null);
    if (controller.signal.aborted) return stopped;
    if (!response.ok || result?.success !== true) {
      const code = typeof result?.code === "string" ? result.code : undefined;
      const message =
        typeof result?.message === "string" && result.message.trim()
          ? result.message
          : "로그인을 완료하지 못했습니다. 잠시 후 다시 시도해주세요.";
      throw new OAuthRequestError(message, code);
    }
    if (!result.data || typeof result.data !== "object") {
      throw new OAuthRequestError(
        "로그인 응답을 확인할 수 없습니다. 다시 로그인해주세요.",
        "OAUTH_INVALID_RESPONSE",
      );
    }
    return result as T;
  };

  try {
    return await Promise.race([stopped, request()]);
  } finally {
    clearTimeout(timer);
    options.signal?.removeEventListener("abort", cancel);
  }
}
