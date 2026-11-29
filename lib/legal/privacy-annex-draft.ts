// Internal review only. Do not publish until the operating configuration is confirmed.
export const PRIVACY_ANNEX_READY = false;
export const PRIVACY_ANNEX_DRAFT = `## 별첨. 개인정보 처리 현황 — 검토 초안

이 문서는 실제 서버 소스에서 확인한 사항을 반영한 검토용 초안입니다. 아래 미확정 사항을 운영 설정과 대조하기 전에는 이용자에게 최종 방침으로 게시하지 않습니다.

### AI 분석

필챗은 OpenAI API를 이용해 업로드 자료에서 추출한 내용과 생성 요청을 처리합니다. 서버의 Chat Completions 요청은 store: false로 전송합니다. 필챗 서버의 공통 AI 게이트웨이는 요청 본문·API 키·응답 본문을 로그로 남기지 않고 모델명과 출력 길이를 기록합니다.

OpenAI의 일반 API 정책상 고객 데이터는 별도 동의가 없는 한 모델 학습에 사용되지 않습니다. 다만 store: false만으로 모든 보관이 없어지는 것은 아닙니다. 기본 남용 모니터링 로그는 최대 30일 보관될 수 있습니다. 실제 계약의 예외·데이터 공유 설정·처리 국가·이전받는 법인과 연락처는 운영 계정 확인이 필요합니다.

### 서버·파일·데이터베이스

배포 및 이전 문서에서는 Hetzner 서버, Cloudflare R2 파일 저장소, MySQL 데이터베이스, Upstash Redis를 사용하도록 구성하고 있습니다. 데이터베이스 문서에는 Aiven이 언급됩니다. 실제 운영 중인 각 계약 업체·저장 국가·백업 및 로그 보관기간은 환경변수와 업체 콘솔 확인이 필요합니다. R2의 region: auto 설정만으로 국가를 확정할 수 없습니다.

### 알림·이메일·분석

서버는 Nachocode 알림 전송 시 대상 사용자 식별자, 제목, 내용과 연결 URL 등을 전달합니다. 이메일 설정에는 NAVER SMTP가 사용됩니다. 웹 앱에는 Vercel Analytics가 포함되어 있습니다. 각 업체의 실제 계약 주체, SDK 수집 항목, 국외 이전 여부, 보관기간 및 수집 거부 절차를 확인한 뒤 최종 표에 반영해야 합니다.

### 자료와 로그의 보관·삭제

파일 정리 작업은 연결되지 않은 업로드 중 24시간이 지난 파일을 주기적으로 정리합니다. 학습자료에 연결된 파일 전체가 24시간 후 삭제된다는 의미가 아닙니다. OAuth 가입용 임시 토큰의 기본 유효기간은 10분입니다. OCR 임시자료는 기본 10분 설정이 있으나 운영 설정 확인이 필요합니다.

현재 확인한 탈퇴 처리는 계정을 비활성화하고 식별 정보를 익명화합니다. 연결된 학습자료·업로드 원본·백업·접속 및 오류 로그 전체의 삭제 시점은 코드만으로 확인되지 않습니다. 개인정보 처리방침의 탈퇴 및 목적 달성 후 파기 기준과 운영 삭제 절차를 일치시켜야 합니다.

### 게시 전 확정할 항목

- 업체별 법인명과 연락처, 업무, 위탁·제3자 제공·국외 이전의 구분
- 이전 항목, 국가, 시기와 방법, 근거, 보유기간 및 거부 방법과 영향
- SDK·자동수집 항목, 목적, 보관기간, 설정 변경 및 거부 방법
- 업로드 원본·추출자료·학습자료·로그·백업의 보관기간과 기산점
- 탈퇴·삭제 요청 처리 절차와 실제 삭제 작업

### 확인 근거

[OpenAI API 데이터 관리](https://developers.openai.com/api/docs/guides/your-data)

[Cloudflare R2 데이터 위치](https://developers.cloudflare.com/r2/reference/data-location/)

서버 소스 기준: Yakchat_Server dev-temp b6e86c9, OpenAiChatGateway, FileOrphanCleanupScheduler, OAuthService, UserService, NachocodeService, application.yml 및 hetzner-r2-migration 문서. 운영 비밀값은 이 문서에 포함하지 않습니다.
`;
