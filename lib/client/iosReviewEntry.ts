function httpsOrigin(value: string | undefined) {
  if (!value) return;
  try {
    const url = new URL(value);
    if (url.protocol === "https:" && url.href === url.origin + "/") {
      return url.origin;
    }
  } catch {
    return;
  }
}

export function iosReviewEntry() {
  if (process.env.NEXT_PUBLIC_IOS_REVIEW_ROUTING_ENABLED === "false") return;

  const version = process.env.NEXT_PUBLIC_IOS_REVIEW_APP_VERSION;
  if (!version || !/^\d+\.\d+\.\d+$/.test(version)) return;

  const source = httpsOrigin(process.env.NEXT_PUBLIC_IOS_REVIEW_SOURCE_ORIGIN);
  const target = httpsOrigin(process.env.NEXT_PUBLIC_IOS_REVIEW_TARGET_ORIGIN);
  if (
    !source ||
    !target ||
    source === target ||
    window.location.origin !== source
  )
    return;

  return { version, url: target + "/" };
}

export function openIosReview(
  sdk: NonNullable<Window["Nachocode"]>,
  entry: ReturnType<typeof iosReviewEntry>,
) {
  if (!entry || !sdk.navigation) return false;
  try {
    if (
      !sdk.env.isApp() ||
      !sdk.device?.isIOS() ||
      sdk.app?.getCurrentAppVersion() !== entry.version
    ) {
      return false;
    }
    sdk.navigation.resetToRoot(entry.url);
    return true;
  } catch {
    return false;
  }
}
