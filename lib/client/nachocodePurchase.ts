type NativeSdk = NonNullable<Window["Nachocode"]> & {
  native?: { handleCallback?: (payload: string) => void };
};

const productCatalogUrl = "https://app.nachocode.io/api/iap/product";
type CatalogStage = "unseen" | "requested" | "invalid" | "ready";

function adaptIosCatalog(
  productKey: string,
  userId: string,
  setStage: (stage: CatalogStage) => void,
) {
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
    setStage("requested");
    const catalogResponse = await response;
    if (catalogResponse.ok) {
      const readJson = catalogResponse.json.bind(catalogResponse);
      catalogResponse.json = async () => {
        const catalog = await readJson();
        const data = catalog?.data;
        const id = data?.appId;
        // StoreKit bridge expects an integer. The catalog can return decimal text.
        if (typeof id === "string" && /^[1-9][0-9]*$/.test(id)) {
          const integer = Number(id);
          if (Number.isSafeInteger(integer)) data.appId = integer;
        }
        setStage(
          Number.isSafeInteger(data?.appId) &&
            data.appId > 0 &&
            Number.isSafeInteger(data.iapLogId) &&
            data.iapLogId > 0 &&
            typeof data.productId === "string" &&
            typeof data.productType === "string"
            ? "ready"
            : "invalid",
        );
        return catalog;
      };
    }
    return catalogResponse;
  };
  window.fetch = fetchCatalog;
  return restore;
}

function iosFailureCode(result: NachocodePurchaseResult, stage: CatalogStage) {
  const message = result.status?.error?.message;
  switch (typeof message === "string" ? message.trim() : undefined) {
    case "Invalid purchase data":
      return "IAP-IOS-NATIVE-REQUEST";
    case "Product not found.":
      return "IAP-IOS-STORE-PRODUCT";
    case "In app purchase is still processing. Please try again later.":
      return "IAP-IOS-PREVIOUS-REQUEST";
    default:
      return {
        unseen: "IAP-IOS-CATALOG-UNSEEN",
        requested: "IAP-IOS-CATALOG-RESPONSE",
        invalid: "IAP-IOS-CATALOG-FORMAT",
        ready: "IAP-IOS-NATIVE-RESULT",
      }[stage];
  }
}

function observeIosError(sdk: NativeSdk, receive: (errorCode: string) => void) {
  const bridge = sdk.native;
  const original = bridge?.handleCallback;
  if (!bridge || !original) return;

  const restore = () => {
    clearTimeout(timeout);
    if (bridge.handleCallback === handleCallback)
      bridge.handleCallback = original;
  };
  const handleCallback = (payload: string) => {
    try {
      const event = JSON.parse(payload);
      if (event?.method === "iapPurchase") {
        // v1 can drop the native errorCode outside status.error.
        const code = event.errorCode ?? event.data?.errorCode;
        if (
          typeof code === "string" &&
          /^ERR-(NNI|AB)-[A-Z0-9-]{1,24}$/.test(code)
        ) {
          receive(code);
        }
        restore();
      }
    } catch {
      // Let the SDK handle an unrecognized callback without changing its behavior.
    }
    original.call(bridge, payload);
  };
  const timeout = setTimeout(restore, 125_000);
  bridge.handleCallback = handleCallback;
  return restore;
}

export function purchaseWithNachocode(
  sdk: NativeSdk,
  productKey: string,
  userId: string,
) {
  return new Promise<{
    result: NachocodePurchaseResult;
    iosFailure?: string;
    nativeErrorCode?: string;
  }>((resolve, reject) => {
    void Promise.resolve()
      .then(async () => {
        const ios = sdk.device?.isIOS();
        let stage: CatalogStage = "unseen";
        let nativeErrorCode: string | undefined;
        let stopObserving: (() => void) | undefined;
        // Use the SDK's actual platform and environment in the purchase request.
        const restore = adaptIosCatalog(productKey, userId, (value) => {
          stage = value;
          if (value === "ready") {
            stopObserving = observeIosError(sdk, (code) => {
              nativeErrorCode = code;
            });
          }
        });
        try {
          await sdk.iap!.purchase(productKey, userId, (result) => {
            restore();
            stopObserving?.();
            resolve({
              result,
              nativeErrorCode: result.status?.success
                ? undefined
                : nativeErrorCode,
              iosFailure:
                (ios || result.os === "ios" || stage !== "unseen") &&
                !result.status?.success
                  ? iosFailureCode(result, stage)
                  : undefined,
            });
          });
        } catch (error) {
          stopObserving?.();
          throw error;
        } finally {
          restore();
        }
      })
      .catch(reject);
  });
}
