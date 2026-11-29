"use client";

import { useAtom } from "jotai";
import {
  profileImgAtom,
  updateProfileAtom,
  nicknameAtom,
} from "@/store/profile";

import { useState, useRef, ChangeEvent } from "react";
import { PracticeHeader } from "@/components/molecules/PracticeHeader";
import { screenUI } from "@/components/ui/screen-styles";
import { X } from "lucide-react";
import { ProfileImg, SolidButton, Toast } from "@/components/atoms";
import { useRouter } from "next/navigation";
import { uploadProfile } from "@/lib/client/upload";

const EditProfile = () => {
  const [serverProfileImg] = useAtom(profileImgAtom);
  const [serverNickname] = useAtom(nicknameAtom);

  const [tempProfileImg, setTempProfileImg] = useState<string | null>(
    serverProfileImg,
  );
  const [tempNickname, setTempNickname] = useState(serverNickname || "");
  const [, updateProfile] = useAtom(updateProfileAtom);
  const [open, setOpen] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const router = useRouter();

  const handleProfileImgClick = () => fileInputRef.current?.click();

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const imgUrl = URL.createObjectURL(file);
      setTempProfileImg(imgUrl);
    }
  };

  const handleSave = async () => {
    if (tempNickname.trim().length < 2) {
      alert("닉네임은 최소 2자리 이상이어야 합니다.");
      return;
    }

    try {
      const file = fileInputRef.current?.files?.[0];
      await uploadProfile(tempNickname.trim(), file);

      updateProfile({
        nickname: tempNickname.trim(),
        profileImg: tempProfileImg ?? serverProfileImg ?? undefined,
      });

      setOpen(true);
      setTimeout(() => {
        router.push("/mypage");
      }, 1000);
    } catch (err: any) {
      alert(err.message || "프로필 저장 실패");
    }
  };

  return (
    <div className="learning-brand-palette mx-auto flex min-h-dvh w-full max-w-app flex-col bg-background">
      <PracticeHeader title="프로필 편집" separator={false} />

      <div className="mt-7 flex w-full flex-col items-center gap-4">
        <ProfileImg
          src={tempProfileImg}
          className="size-20 rounded-2xl border-0"
        />
        <button
          type="button"
          onClick={handleProfileImgClick}
          className="min-h-11 px-3 text-[13px] font-semibold text-brand focus-visible:rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand"
        >
          프로필 이미지 변경
        </button>
        <input
          type="file"
          accept="image/*"
          ref={fileInputRef}
          onChange={handleFileChange}
          className="hidden"
        />
      </div>

      <div className="mt-7 px-6">
        <label htmlFor="profile-nickname" className={screenUI.sectionLabel}>
          닉네임
        </label>
        <div className="relative mt-3">
          <input
            id="profile-nickname"
            value={tempNickname}
            onChange={(e) => setTempNickname(e.target.value)}
            placeholder="닉네임을 적어주세요"
            className={`${screenUI.input} pr-12`}
          />
          {tempNickname && (
            <button
              type="button"
              aria-label="닉네임 지우기"
              onClick={() => setTempNickname("")}
              className="absolute right-1 top-1/2 flex size-11 -translate-y-1/2 items-center justify-center text-muted-foreground"
            >
              <X aria-hidden="true" className="size-4" />
            </button>
          )}
        </div>
        <p className="mt-2 text-xs leading-5 text-muted-foreground">
          2자 이상으로 입력해 주세요.
        </p>
      </div>

      <div className="mt-auto w-full px-[5%] pb-[calc(2rem+env(safe-area-inset-bottom))] pt-8">
        <SolidButton
          content="변경"
          onClick={handleSave}
          className={`${screenUI.primary} h-12`}
        />
      </div>

      <Toast
        open={open}
        onClose={() => setOpen(false)}
        message="변경이 완료되었습니다."
        duration={2500}
      />
    </div>
  );
};

export default EditProfile;
