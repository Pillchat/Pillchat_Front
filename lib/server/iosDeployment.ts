const healthPath = "/api/runtime/ios-review";

function httpsOrigin(raw: string | undefined, key: string) {
  if (!raw)
    throw new Error(`${key} is required for the iOS checkout deployment`);
  const url = new URL(raw);
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    url.pathname !== "/"
  ) {
    throw new Error(`${key} must be an HTTPS origin without a path`);
  }
  return url.origin;
}

export function iosDeployment(env: Record<string, string | undefined>) {
  const checkout = env.NEXT_PUBLIC_MEMBERSHIP_CHECKOUT_ENABLED === "true";
  const sandbox = env.NEXT_PUBLIC_NACHOCODE_SANDBOX === "true";
  if (!checkout) return null;

  const web = httpsOrigin(
    env.PILLCHAT_IOS_WEB_ORIGIN,
    "PILLCHAT_IOS_WEB_ORIGIN",
  );
  const legacyWeb = httpsOrigin(
    env.PILLCHAT_LEGACY_WEB_ORIGIN,
    "PILLCHAT_LEGACY_WEB_ORIGIN",
  );
  const api = httpsOrigin(env.NEXT_PUBLIC_API_HOST, "NEXT_PUBLIC_API_HOST");
  const productionApi = httpsOrigin(
    env.PILLCHAT_LEGACY_API_ORIGIN,
    "PILLCHAT_LEGACY_API_ORIGIN",
  );
  if (new URL(web).hostname === new URL(legacyWeb).hostname) {
    throw new Error(
      "The iOS checkout must use a different host from the legacy app",
    );
  }
  if (
    sandbox
      ? new URL(api).hostname === new URL(productionApi).hostname
      : api !== productionApi
  ) {
    throw new Error(
      "The iOS checkout backend does not match the selected payment environment",
    );
  }
  if (env.NEXT_PUBLIC_APPLE_SIGN_IN_ENABLED !== "true") {
    throw new Error(
      "Apple login must be enabled on the iOS checkout deployment",
    );
  }
  if (!env.NEXT_PUBLIC_NACHOCODE_API_KEY?.trim()) {
    throw new Error("The iOS checkout requires the nachocode Client SDK API key");
  }
  return { web, api, sandbox };
}

let verifiedApi: { url: string; expires: number } | undefined;

export async function iosReviewBackendReady(api: string, request = fetch) {
  if (verifiedApi?.url === api && verifiedApi.expires > Date.now()) return true;
  try {
    const response = await request(new URL(healthPath, api), {
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(3_000),
    });
    if (response.status !== 200) return false;
    const status = await response.json();
    if (
      status?.channel !== "ios-review" ||
      status.paymentEnvironment !== "sandbox"
    )
      return false;
    verifiedApi = { url: api, expires: Date.now() + 15_000 };
    return true;
  } catch {
    return false;
  }
}
