import { ApiError, fetchAPI } from "./fetch";

export function isPolicyApiUnavailable(error: unknown): boolean {
  return error instanceof ApiError && error.code === "POLICY_API_NOT_AVAILABLE";
}

// A missing server endpoint is not an empty consent record. Preserve the failure
// and status, but never render the upstream's raw "404 / Not Found" to the user.
async function policyRequest(
  method: "GET" | "POST",
  data?: PolicyUpdate,
): Promise<PolicyPreferences> {
  try {
    return await fetchAPI("/api/policy-preferences", method, data);
  } catch (error) {
    if (error instanceof ApiError && [404, 405].includes(error.status)) {
      throw new ApiError(error.status, {
        code: "POLICY_API_NOT_AVAILABLE",
        message:
          "지금은 확인 내용을 저장할 수 없어요. 잠시 후 다시 시도해 주세요.",
      });
    }
    throw error;
  }
}

export type PolicyPreferences = {
  userId: string | number;
  learningAcknowledged: boolean;
  uploadHideNotice: boolean;
  marketingPersonalInfo: boolean;
  marketingPush: boolean;
  marketingEmail: boolean;
};

export function readPolicyPreferences(): Promise<PolicyPreferences> {
  return policyRequest("GET");
}

export type PolicyUpdate =
  | {
      action: "LEARNING_ACK" | "UPLOAD_ACK";
      confirmed: true;
      hideNotice?: boolean;
    }
  | {
      action: "MARKETING";
      marketingPersonalInfo: boolean;
      marketingPush: boolean;
      marketingEmail: boolean;
    };

export function savePolicyPreferences(
  data: PolicyUpdate,
): Promise<PolicyPreferences> {
  return policyRequest("POST", data);
}
