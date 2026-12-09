type NativeSdk = NonNullable<Window["Nachocode"]> & {
  native?: { handleCallback?: (payload: string) => void };
};

const productCatalogUrl = "https://app.nachocode.io/api/iap/product";
type CatalogStage = "unseen" | "requested" | "invalid" | "ready";

type NativeFailure = { code?: string; message?: string; empty: boolean };

function catalogInteger(value: unknown) {
  if (typeof value === "string" && /^[1-9][0-9]*$/.test(value)) {
    const integer = Number(value);
    if (Number.isSafeInteger(integer)) return integer;
  }
  return value;
}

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
      !["production", "sandbox"].includes(request.environment) ||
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
        // The iOS bridge reads these IDs as integers in both store environments.
        if (data && typeof data === "object") {
          data.appId = catalogInteger(data.appId);
          data.iapLogId = catalogInteger(data.iapLogId);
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

function iosFailureCode(message: unknown, stage: CatalogStage) {
  switch (typeof message === "string" ? message.trim() : undefined) {
    case "Invalid purchase data":
      return "IAP-IOS-NATIVE-REQUEST";
    case "Product not found.":
      return "IAP-IOS-STORE-PRODUCT";
    case "In app purchase is still processing. Please try again later.":
      return "IAP-IOS-PREVIOUS-REQUEST";
  }
  return {
    unseen: "IAP-IOS-CATALOG-UNSEEN",
    requested: "IAP-IOS-CATALOG-RESPONSE",
    invalid: "IAP-IOS-CATALOG-FORMAT",
    ready: "IAP-IOS-NATIVE-RESULT",
  }[stage];
}

export function nachocodeErrorCode(code: unknown) {
  if (typeof code === "string" && /^ERR-[A-Z0-9-]{1,28}$/i.test(code)) {
    return code.toUpperCase();
  }
}

function observeNativeError(
  sdk: NativeSdk,
  receive: (failure: NativeFailure) => void,
) {
  const bridge = sdk.native;
  const original = bridge?.handleCallback;
  if (!bridge || typeof original !== "function") return;

  const restore = () => {
    if (bridge.handleCallback === handleCallback)
      bridge.handleCallback = original;
  };
  const handleCallback = (payload: string) => {
    try {
      const event = JSON.parse(payload);
      if (event?.method === "iapPurchase") {
        // SDK v1 can reduce a native failure to a generic status object.
        const error = event.data?.status?.error;
        const code = [
          error?.code,
          event.data?.errorCode,
          event.errorCode,
          event.statusCode,
          event.code,
        ]
          .map(nachocodeErrorCode)
          .find(Boolean);
        const message = error?.message ?? event.data?.message ?? event.message;
        receive({
          code,
          message: typeof message === "string" ? message : undefined,
          // Android v1 emits only the method when it skips a purchase already in progress.
          empty: Object.keys(event).length === 1,
        });
      }
    } catch {
      // Unrelated or malformed callbacks still go to the original SDK handler.
    }
    original.call(bridge, payload);
  };
  bridge.handleCallback = handleCallback;
  return restore;
}

const activePurchases = new WeakSet<NativeSdk>();

export function purchaseWithNachocode(
  sdk: NativeSdk,
  productKey: string,
  userId: string,
) {
  if (activePurchases.has(sdk)) {
    return Promise.reject(new Error("In app purchase is still processing."));
  }
  return new Promise<{
    result: NachocodePurchaseResult;
    iosFailure?: string;
    nativeFailure?: NativeFailure;
  }>((resolve, reject) => {
    activePurchases.add(sdk);
    let settled = false;
    let stage: CatalogStage = "unseen";
    let nativeFailure: NativeFailure | undefined;
    let restoreNative: (() => void) | undefined;
    let restoreCatalog: (() => void) | undefined;

    function cleanup() {
      settled = true;
      clearTimeout(timeout);
      restoreCatalog?.();
      restoreNative?.();
      activePurchases.delete(sdk);
    }

    function fail(error: unknown) {
      if (settled) return;
      cleanup();
      reject(error);
    }

    const timeout = setTimeout(
      () => fail(new Error("No response from the native purchase request.")),
      125_000,
    );

    void Promise.resolve()
      .then(() => {
        const ios = sdk.device?.isIOS();
        restoreCatalog = adaptIosCatalog(productKey, userId, (value) => {
          stage = value;
        });
        restoreNative = observeNativeError(sdk, (failure) => {
          nativeFailure = failure;
        });
        return sdk.iap!.purchase(productKey, userId, (result) => {
          if (settled) return;
          if (!result || typeof result !== "object") {
            fail(new Error("Invalid native purchase result."));
            return;
          }
          cleanup();
          resolve({
            result,
            nativeFailure: result.status?.success ? undefined : nativeFailure,
            iosFailure:
              (ios || result.os === "ios" || stage !== "unseen") &&
              !result.status?.success
                ? iosFailureCode(
                    nativeFailure?.message ?? result.status?.error?.message,
                    stage,
                  )
                : undefined,
          });
        });
      })
      .then(() => restoreCatalog?.(), fail);
  });
}
