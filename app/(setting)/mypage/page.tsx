"use client";

import { LoadingIndicator } from "@/components/atoms/LoadingIndicator";

import {
  Bell,
  BookOpen,
  ChartColumnBig,
  FileText,
  UserRound,
} from "@/components/home/icons";
import {
  HiCreditCard,
  HiTrophy,
  HiLink,
  HiMegaphone,
  HiLifebuoy,
  HiShieldCheck,
  HiArrowRightOnRectangle,
  HiUserMinus,
} from "react-icons/hi2";
import { useAuthIdentity } from "@/hooks/useAuthIdentity";
import { AppShell } from "@/components/molecules/AppShell";
import { PracticeHeader } from "@/components/molecules/PracticeHeader";
import { screenUI } from "@/components/ui/screen-styles";
import { FC, useEffect, useState } from "react";

import { SystemField } from "@/components/atoms";
import { SelectModal, UserInfoField } from "@/components/molecules";
import { isCurrentUserAdmin } from "@/lib/client/auth";
import { useRouter } from "@/lib/navigation";
import { useDelete, useLogout, useMyProfile } from "./_hooks";
import ProfileLearningStatus from "./_components/ProfileLearningStatus";

const MyPage: FC = () => {
  const router = useRouter();
  const [openModal, setOpenModal] = useState<"logout" | "withdraw" | null>(
    null,
  );
  const { onDelete } = useDelete();
  const { onLogout } = useLogout();
  const { onMyProfile, isLoading, error, profile, membershipCheckoutUserId } =
    useMyProfile();
  const userId = useAuthIdentity();
  const showMembership = userId !== null && membershipCheckoutUserId === userId;
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    onMyProfile();
  }, [onMyProfile]);

  useEffect(() => {
    setIsAdmin(isCurrentUserAdmin());
  }, [isLoading]);

  return (
    <AppShell className="learning-brand-palette">
      <PracticeHeader
        title="마이페이지"
        showBackButton={false}
        separator={false}
      />
      <main className={screenUI.content}>
        <section aria-label="내 프로필">
          {error ? (
            <div role="status" className="py-5">
              <p className={screenUI.rowTitle}>
                프로필 정보를 가져오지 못했어요
              </p>
              <p className={screenUI.rowDescription}>{error}</p>
              <button
                type="button"
                onClick={onMyProfile}
                className="mt-2 min-h-11 text-[13px] font-semibold text-brand"
              >
                다시 시도
              </button>
            </div>
          ) : isLoading ? (
            <LoadingIndicator label="프로필 정보를 불러오는 중..." />
          ) : (
            <UserInfoField
              modern
              onIconClick={() => router.push("/editprofile")}
            />
          )}
          {!isLoading && !error && <ProfileLearningStatus profile={profile} />}
        </section>

        <div className="mt-7">
          <p className={screenUI.sectionLabel}>학습과 계정을 관리해요</p>
          <div className="mt-1">
            {showMembership && (
              <SystemField
                icon={<HiCreditCard />}
                title="멤버십 관리"
                description="전문검수문제 이용권을 확인해요."
                onClick={() => router.push("/membership")}
              />
            )}
            <SystemField
              icon={
                <ChartColumnBig fill="none" className="[&_rect]:fill-current" />
              }
              title="전체 학습 기록"
              description="푼 문제와 정답·오답, 학습 내용을 확인해요."
              onClick={() => router.push("/learning/history")}
            />
            <SystemField
              icon={<HiTrophy />}
              title="승급 조건"
              description="다음 승급을 위한 조건을 알아보세요."
              onClick={() => router.push("/gradeInfo")}
            />

            <SystemField
              icon={<Bell />}
              title="알림 설정"
              description="원하는 알림만 받도록 설정해보세요."
              onClick={() => router.push("/bellSetting")}
            />

            <SystemField
              icon={<UserRound />}
              title="맞춤형 정보 설정"
              description="내가 설정한 항목을 변경할 수 있어요."
              onClick={() => router.push("/onboarding")}
            />
            <SystemField
              icon={<HiLink />}
              title="계정 연결"
              description="소셜 계정을 연결하고 로그인 방식을 관리해요."
              onClick={() => router.push("/settings/account")}
            />
          </div>
        </div>

        {isAdmin && (
          <div className="mt-7">
            <p className={screenUI.sectionLabel}>관리자</p>
            <div className="mt-1">
              <SystemField
                icon={<HiMegaphone />}
                title="공지 작성"
                description="새로운 소식을 작성하고 홈에 게시해요."
                onClick={() => router.push("/admin/notices")}
              />
              <SystemField
                icon={<Bell />}
                title="푸시 알림 관리"
                description="푸시 알림 발송 및 이력을 관리할 수 있어요."
                onClick={() => router.push("/admin")}
              />
              <SystemField
                icon={<BookOpen />}
                title="전문검수문제 · CBT 관리"
                description="문제를 제작하고 등록할 수 있어요."
                onClick={() => router.push("/admin/questions")}
              />
            </div>
          </div>
        )}

        <div className="mt-7">
          <p className={screenUI.sectionLabel}>문의 및 안내</p>
          <div className="mt-1">
            <SystemField
              icon={<HiLifebuoy />}
              title="고객 센터"
              description="궁금한 점이나 불편한 점을 문의해보세요."
              onClick={() => router.push("/support")}
            />

            <SystemField
              icon={<HiMegaphone />}
              title="공지사항"
              description="새로운 소식과 서비스 안내를 확인해요."
              onClick={() => router.push("/notices")}
            />

            <SystemField
              icon={<HiShieldCheck />}
              title="개인정보 처리방침"
              description="개인정보의 수집과 이용 기준을 확인해요."
              onClick={() => router.push("/legal/privacy")}
            />

            <SystemField
              icon={<FileText />}
              title="서비스 이용약관"
              description="서비스 이용에 필요한 내용을 확인해요."
              onClick={() => router.push("/legal/terms")}
            />
          </div>
        </div>

        <div className="mt-7">
          <div className="flex flex-col">
            <SystemField
              icon={<HiArrowRightOnRectangle />}
              title="로그아웃"
              onClick={() => setOpenModal("logout")}
            />

            <SystemField
              icon={<HiUserMinus />}
              title="계정 탈퇴"
              textColor="text-muted-foreground"
              onClick={() => setOpenModal("withdraw")}
            />
          </div>
        </div>
      </main>

      <SelectModal
        isOpen={openModal === "logout"}
        onClose={() => setOpenModal(null)}
        onConfirm={() => {
          onLogout();
          setOpenModal(null);
        }}
        title="로그아웃"
        message="정말로 로그아웃 하시겠습니까?"
      />

      <SelectModal
        isOpen={openModal === "withdraw"}
        onClose={() => setOpenModal(null)}
        onConfirm={() => {
          onDelete();
          setOpenModal(null);
        }}
        title="계정탈퇴"
        message={
          "정말로 계정을 탈퇴하시겠습니까?\n모든 정보가 사라지게 됩니다."
        }
        checkBox
        checkMessage={"위 내용을 충분히 이해하였으며,\n계정 탈퇴에 동의합니다."}
      />
    </AppShell>
  );
};

export default MyPage;
