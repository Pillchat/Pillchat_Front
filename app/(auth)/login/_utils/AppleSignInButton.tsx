import { FaApple } from "react-icons/fa";
import { Button } from "@/components/ui/button";

export function AppleSignInButton({
  disabled,
  onClick,
}: {
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <Button
      type="button"
      className="min-h-11 w-full border border-black bg-black text-base text-white shadow-none hover:bg-neutral-800"
      disabled={disabled}
      onClick={onClick}
    >
      <FaApple className="!size-5" aria-hidden="true" />
      Apple로 계속하기
    </Button>
  );
}
