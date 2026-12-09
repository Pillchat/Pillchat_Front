type NativeSdk = NonNullable<Window["Nachocode"]> & {
  app?: { getCurrentAppVersion: () => string | void };
};

const productCatalogUrl = "https://app.nachocode.io/api/iap/product";

function adaptIosCatalog(sdk: NativeSdk, productKey: string, userId: string) {
  if (
    !sdk.device?.isIOS() ||
    sdk.app?.getCurrentAppVersion() !== "1.0.4" ||
    sdk.env.isUsingSandbox?.()
  ) {
    return;
  }

  const originalFetch = window.fetch;
  const restore = () => {
    if (window.fetch === fetchCatalog) window.fetch = originalFetch;
  };
  const fetchCatalog: typeof fetch = async (input, options) => {
    const response = originalFetch.call(window, input, options);
    if (
      input !== productCatalogUrl ||
      options?.method !== "POST" ||
      typeof options.body !== "string"
    ) {
      return response;
    }
    let request;
    try {
      request = JSON.parse(options.body);
    } catch {
      return response;
    }
    if (
      request?.os !== "ios" ||
      request.environment !== "production" ||
      request.appUserId !== userId ||
      request.nachoProductId !== productKey
    ) {
      return response;
    }

    restore();
    const catalogResponse = await response;
    if (catalogResponse.ok) {
      const readJson = catalogResponse.json.bind(catalogResponse);
      catalogResponse.json = async () => {
        const catalog = await readJson();
        const id = catalog?.data?.appId;
        // iOS 1.0.4 decodes this field as Int. The catalog can return decimal text.
        if (typeof id === "string" && /^[1-9][0-9]*$/.test(id)) {
          const integer = Number(id);
          if (Number.isSafeInteger(integer)) catalog.data.appId = integer;
        }
        return catalog;
      };
    }
    return catalogResponse;
  };
  window.fetch = fetchCatalog;
  return restore;
}

export function purchaseWithNachocode(
  sdk: NativeSdk,
  productKey: string,
  userId: string,
) {
  return new Promise<NachocodePurchaseResult>((resolve, reject) => {
    void Promise.resolve()
      .then(async () => {
        const restore = adaptIosCatalog(sdk, productKey, userId);
        try {
          await sdk.iap!.purchase(productKey, userId, resolve);
        } finally {
          restore?.();
        }
      })
      .catch(reject);
  });
}
