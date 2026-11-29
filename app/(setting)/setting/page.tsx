"use client";

import {
  HiLifebuoy,
  HiMegaphone,
  HiShieldCheck,
  HiDocumentText,
  HiArrowRightOnRectangle,
  HiUserMinus,
} from "react-icons/hi2";
import { SystemField } from "@/components/atoms/SystemField";
import { PracticeHeader } from "@/components/molecules/PracticeHeader";
import { screenUI } from "@/components/ui/screen-styles";
import { useState } from "react";

import { SelectModal } from "@/components/molecules";
import { useRouter } from "@/lib/navigation";

import { useDelete, useLogout } from "../mypage/_hooks";

type ModalType = "logout" | "withdraw" | null;

export default function SettingPage() {
  const router = useRouter();
  const { onLogout } = useLogout();
  const { onDelete } = useDelete();
  const [openModal, setOpenModal] = useState<ModalType>(null);

  return (
    <div className="learning-brand-palette mx-auto min-h-dvh w-full max-w-app bg-background">
      <PracticeHeader title="전체 설정" separator={false} />

      <main className={screenUI.content}>
        <section className="flex flex-col">
          <SystemField
            icon={<HiLifebuoy />}
            title="고객센터"
            onClick={() => router.push("/support")}
          />
          <SystemField
            icon={<HiMegaphone />}
            title="공지사항"
            onClick={() => router.push("/notices")}
          />
          <SystemField
            icon={<HiShieldCheck />}
            title="개인정보 처리방침"
            onClick={() => router.push("/legal/privacy")}
          />
          <SystemField
            icon={<HiDocumentText />}
            title="서비스 이용약관"
            onClick={() => router.push("/legal/terms")}
          />
        </section>

        <div className="h-7" />

        <section className="flex flex-col">
          <SystemField
            icon={<HiArrowRightOnRectangle />}
            title="로그아웃"
            onClick={() => setOpenModal("logout")}
          />
          <SystemField
            icon={<HiUserMinus />}
            title="계정탈퇴"
            textColor="text-muted-foreground"
            onClick={() => setOpenModal("withdraw")}
          />
        </section>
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
    </div>
  );
}
