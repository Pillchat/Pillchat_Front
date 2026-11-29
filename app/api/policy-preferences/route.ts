import { NextRequest, NextResponse } from "next/server";
import { POLICY_VERSION } from "@/lib/legal/policy";
import { backendProxy } from "@/lib/server/backendProxy";

type PolicyStatus = {
  userId: string;
  version: string;
  confirmed: ("LEARNING_GUIDE" | "LEARNING_UPLOAD")[];
  marketing: {
    privacyAgreed: boolean;
    pushAgreed: boolean;
    emailAgreed: boolean;
  };
};

const policyPath = "/api/account-policy";

async function preferences(response: Response) {
  if (!response.ok) return response;
  const status: PolicyStatus = await response.json();
  if (status.version !== POLICY_VERSION) {
    return NextResponse.json(
      { message: "안내가 개정됐어요. 앱을 새로 열고 다시 확인해 주세요." },
      { status: 409 },
    );
  }
  return NextResponse.json(
    {
      userId: status.userId,
      learningAcknowledged: status.confirmed.includes("LEARNING_GUIDE"),
      uploadHideNotice: status.confirmed.includes("LEARNING_UPLOAD"),
      marketingPersonalInfo: status.marketing.privacyAgreed,
      marketingPush: status.marketing.pushAgreed,
      marketingEmail: status.marketing.emailAgreed,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function GET(request: NextRequest) {
  return preferences(await backendProxy(request, policyPath));
}

export async function POST(request: NextRequest) {
  const update = await request.json().catch(() => null);
  const forward = (path: string, body: object) =>
    backendProxy(
      new NextRequest(request.url, {
        headers: request.headers,
        method: "PUT",
        body: JSON.stringify({ version: POLICY_VERSION, ...body }),
      }),
      policyPath + path,
    ).then(preferences);

  if (update?.action === "LEARNING_ACK" && update.confirmed === true)
    return forward("/confirmations", { notice: "LEARNING_GUIDE" });
  if (update?.action === "UPLOAD_ACK" && update.confirmed === true) {
    if (update.hideNotice === true)
      return forward("/confirmations", { notice: "LEARNING_UPLOAD" });
    if (update.hideNotice === false || update.hideNotice === undefined)
      return GET(new NextRequest(request.url, { headers: request.headers }));
  }
  if (
    update?.action === "MARKETING" &&
    typeof update.marketingPersonalInfo === "boolean" &&
    typeof update.marketingPush === "boolean" &&
    typeof update.marketingEmail === "boolean"
  ) {
    return forward("/marketing", {
      marketing: {
        privacyAgreed: update.marketingPersonalInfo,
        pushAgreed: update.marketingPush,
        emailAgreed: update.marketingEmail,
      },
    });
  }

  return NextResponse.json(
    { message: "저장할 설정을 확인해 주세요." },
    { status: 400 },
  );
}
