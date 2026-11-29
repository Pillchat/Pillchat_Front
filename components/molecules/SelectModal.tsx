"use client";

import { FC, useEffect, useState } from "react";
import { screenUI } from "@/components/ui/screen-styles";
import { ModalSurface } from "./ModalSurface";

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title?: string;
  message?: string;
  checkBox?: boolean;
  checkMessage?: string;
}

export const SelectModal: FC<ModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  checkBox = false,
  checkMessage,
}) => {
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    if (isOpen) setChecked(false);
  }, [isOpen]);

  if (!isOpen) return null;

  const canConfirm = !checkBox || checked;

  return (
    <ModalSurface onClose={onClose} title={title || "확인"}>
      <div className="learning-brand-palette relative max-h-[calc(100dvh-2rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] w-80 max-w-[90%] overflow-y-auto overscroll-contain rounded-2xl bg-background">
        <div className="p-6 text-left">
          {title && <h2 className="mb-2 text-lg font-semibold">{title}</h2>}

          {message && (
            <p className="whitespace-pre-line text-[13px] leading-6 text-muted-foreground">
              {message}
            </p>
          )}

          {checkBox && checkMessage && (
            <label className="mt-4 flex cursor-pointer items-center justify-center gap-2 text-sm text-gray-700">
              <input
                type="checkbox"
                checked={checked}
                onChange={(e) => setChecked(e.target.checked)}
                className="h-4 w-4 shrink-0"
              />
              <span className="min-w-0 whitespace-pre-line">
                {checkMessage}
              </span>
            </label>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3 px-6 pb-6">
          <button
            onClick={onClose}
            className="min-h-11 rounded-[8px] bg-muted py-3 text-center text-[13px] font-semibold text-muted-foreground"
          >
            취소
          </button>
          <button
            onClick={onConfirm}
            disabled={!canConfirm}
            className={screenUI.primary}
          >
            확인
          </button>
        </div>
      </div>
    </ModalSurface>
  );
};
