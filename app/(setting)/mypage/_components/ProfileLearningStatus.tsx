import Link from "next/link";

export default function ProfileLearningStatus({
  profile,
}: {
  profile: {
    school: string | null;
    studentGrade: string | null;
  };
}) {
  if (profile.school?.trim() && profile.studentGrade?.trim()) return null;
  return (
    <div className="mt-2 w-full">
      {(!profile.school?.trim() || !profile.studentGrade?.trim()) && (
        <Link
          href="/onboarding"
          className="flex min-h-11 items-center justify-between gap-4 py-2 text-xs leading-5 text-muted-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand"
        >
          <span>학교·학년 정보를 등록하고 맞춤형 학습을 준비해요.</span>
          <span className="shrink-0 font-semibold text-brand">
            정보 등록하기
          </span>
        </Link>
      )}
    </div>
  );
}
