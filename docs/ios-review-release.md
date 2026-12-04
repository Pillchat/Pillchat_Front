# iOS 결제 재심사와 출시

## 주소와 설정

현재 앱은 기존 웹 주소와 운영 API를 사용한다. 새 iOS 출시용 빌드에는 별도 Vercel 프로젝트에 연결된 **고정 HTTPS 웹 주소**를 사용한다. 심사 기간에는 이 프로젝트를 테스트 API에 연결한다. 출시 때 같은 웹 주소에서 운영 API로 바꾼다. 배포마다 바뀌는 Preview URL을 앱 시작 주소로 사용하면 이 전환을 할 수 없다.

| 항목 | 기존 웹 프로젝트 | 새 iOS 심사 프로젝트 | iOS 출시 전 전환 |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_MEMBERSHIP_CHECKOUT_ENABLED` | 미설정 또는 `false` | `true` | `true` |
| `NEXT_PUBLIC_APPLE_SIGN_IN_ENABLED` | 미설정 또는 `false` | `true` | `true` |
| `NEXT_PUBLIC_NACHOCODE_SANDBOX` | 현재 값 | `true` | `false` |
| `NEXT_PUBLIC_API_HOST` | 현재 운영 API | 별도 심사 API | 운영 API |
| `NEXT_PUBLIC_NACHOCODE_API_KEY` | 현재 값 | 필챗 Client SDK API 키 | 같은 키 |
| `PILLCHAT_IOS_WEB_ORIGIN` | 미설정 | 새 iOS 고정 HTTPS 웹 주소 | 심사 때와 같은 주소 |
| `PILLCHAT_LEGACY_WEB_ORIGIN` | 미설정 | 기존 운영 웹 주소 | 기존 운영 웹 주소 |
| `PILLCHAT_LEGACY_API_ORIGIN` | 미설정 | 현재 운영 HTTPS API 주소 | 현재 운영 HTTPS API 주소 |

주소 설정에는 경로를 붙이지 않는다. 새 프로젝트에서 나쵸코드 SDK 키와 해당 도메인 허용 설정을 확인한다. Apple 로그인은 기존 iOS Bundle ID가 유지된 새 나쵸코드 **출시용** 빌드에서 켠다.

나쵸코드의 기존 시작 URL은 그대로 둔다. 기존 웹 배포에 `NEXT_PUBLIC_IOS_REVIEW_SOURCE_ORIGIN`(기존 앱의 HTTPS 주소), `NEXT_PUBLIC_IOS_REVIEW_TARGET_ORIGIN`(고정 심사 웹 주소), `NEXT_PUBLIC_IOS_REVIEW_APP_VERSION`(새 빌드의 앱 버전)을 설정한다. 네이티브 SDK가 해당 버전의 iOS 앱임을 확인하면 심사 주소를 앱 안에서 새 루트로 연다. 앱 버전을 바꾸지 않고 빌드 번호만 올리면 이 방식으로 설치본을 구분할 수 없다. 기존 설치본, Android 앱, 일반 브라우저가 원래 주소에 머무르고 새 빌드에서 심사 화면이 열리는지 확인한다.

심사 프로젝트에 운영 API 주소를 넣으면 배포 검사가 실패한다. 웹은 심사 API가 `GET /api/runtime/ios-review`에서 샌드박스 상태를 확인해 줄 때만 페이지와 API를 연다. 인증과 결제 정보는 심사 API를 통해서만 처리한다.

## 심사 전 검증

1. 필챗 심사 환경에 접근 가능한 일반 테스트 계정과 전문검수문제를 준비한다. 운영 계정과 데이터베이스는 테스트에 사용하지 않는다.
2. 같은 출시용 빌드를 TestFlight에서 iPhone과 iPad로 확인한다. 이메일 가리기를 선택한 Apple 가입과 재로그인이 가능해야 한다.
3. 두 상품은 테스트 거래를 구분할 수 있는 계정에서 각각 확인한다. `마이페이지 → 멤버십 관리 → 15일 또는 30일 이용권 → 구매하기`에서 StoreKit 결제창을 열고, 구매 확인 후 전문검수문제 새 세트를 시작할 수 있는지 확인한다. 웹훅 로그와 앱의 이용권 만료일이 일치하는지도 확인한다.
4. App Store Connect에서 Paid Apps Agreement가 활성 상태인지 확인한다. 대한민국 스토어에서 실제 결제창의 상품 이름과 금액이 15일권 2,900원, 30일권 3,900원으로 표시되는지 대조한다. 새 앱 버전과 두 상품을 같은 제출에 포함하고 앱의 버전 출시는 수동으로 설정한다. 승인 전 실제 판매를 미루려면 두 상품의 판매 설정을 보류한다.
5. 검증한 테스트 계정은 App Store Connect의 앱 심사 정보에 입력한다. 메모에는 구매 경로, 샌드박스 동작, 기기·스토어 제한과 새 빌드에서 Apple 로그인하는 위치를 적는다.

## 출시 전 전환

수동 출시 버튼을 누르기 전에 운영 서버에 Apple 인증을 설정하고, 이용권 정책을 운영에 적용하는 시점을 정한다. 서버의 `PILLCHAT_HANDCRAFTED_PASS_REQUIRED` 설정은 해당 서버로 들어오는 **모든 클라이언트**에 적용된다. 기존 사용자의 그대로 이용할 수 있는 기간은 이 설정을 켜기 전까지다.

새 iOS 웹 주소는 유지한 채 위 표의 출시 설정으로 Vercel을 다시 배포한다. 운영 결제와 검증된 운영 웹훅 경로를 확인하고 두 상품의 판매 지역을 지정한 뒤 수동 출시한다. 심사 계정과 샌드박스 거래는 운영 DB로 옮기지 않는다.

[Apple 샌드박스 검증](https://developer.apple.com/help/app-review/before-submitting-for-review/configure-in-app-purchases) · [상품 판매 설정](https://developer.apple.com/help/app-store-connect/manage-in-app-purchases/set-availability-for-in-app-purchases) · [수동 출시](https://developer.apple.com/help/app-store-connect/manage-your-apps-availability/select-an-app-store-version-release-option) · [나쵸코드 Apple 로그인](https://developer.nachocode.io/docs/sdk/integrations/apple/integrate)
