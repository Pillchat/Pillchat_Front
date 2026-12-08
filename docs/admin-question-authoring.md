# 전문검수문제·CBT 관리자 작성 화면

관리자 마이페이지의 **전문검수문제 · CBT 관리**에서 `/admin/questions`로 들어갑니다. 기존 푸시 관리 메뉴는 유지됩니다. 입력·토글·버튼·삭제 모달은 공통 컴포넌트, 검토 화면의 선택지는 기존 `ChoiceItem`을 사용합니다.

## 현재 지원 범위

- 전문검수문제와 CBT 세트 작성, CBT 교시·시간 설정, 세트·문제 활성 여부
- 문제별 과목·주제·세부 주제, 상황 설명·제시 자료·질문, 2~5개 보기, 단일 정답, 전체·보기별 해설
- 최대 100개 문제의 추가·삭제, 미리보기, 검증 후 JSON 내보내기
- JSON 불러오기와 초안 교체 확인, 사용자별 기기 내 자동 초안 저장
- JSON 구조·길이·개수·정답 참조·ID 중복 검증. 손상된 기존 초안은 덮어쓰지 않습니다.

관리자 메뉴는 현재 인증 저장소의 만료되지 않은 `ROLE_ADMIN` 토큰으로 표시합니다. 작성 화면은 추가로 `GET /api/admin/questions/access`를 통해 기존 서버의 보호된 `GET /api/admin/dashboard`에 권한을 확인합니다. JWT에 관리자라고 적혀 있어도 서버가 거절하면 화면을 열지 않습니다.

## 문제 파일

`docs/examples/admin-question-set.json`을 불러와 형식을 확인할 수 있습니다. 파일은 UTF-8 JSON, 최대 5MB이며 `types/adminQuestion.ts`의 버전 1 구조를 따릅니다. `correctChoiceId`는 같은 문제의 보기 ID를 가리킵니다. ID는 문제 사이에서, 보기 ID는 같은 문제 안에서 유일해야 합니다.

자동 저장은 브라우저 `localStorage`의 `pillchat:admin-question-draft:<userId>` 한 개 초안입니다. 서버에 등록된 데이터가 아니며, 기기나 브라우저를 바꾸면 전달되지 않습니다. 파일 내보내기는 필수 항목을 검증하고 텍스트를 trim하여 정답·해설을 포함한 편집용 파일을 만듭니다.

## 문항 본문과 서버 등록

신규 파일은 상황 설명을 `context`, 병력·검사 수치 등의 제시 자료를 `referenceContent`, 실제 질문을 `prompt`에 사용합니다. 상황 설명이 없어도 `"context": ""`을 넣으면 등록 요청에 구분된 본문이 포함됩니다.

`context`가 빠진 기존 JSON도 등록할 수 있습니다. 서버가 기존 본문을 명확히 구분할 수 있을 때만 구조를 만들며, 구분이 어려우면 풀이 화면에 원문과 별도로 저장된 자료를 표시합니다.

## 검증

`node --test tests/admin-question.test.mjs tests/question-content.test.mjs`는 파일 구조, 등록 요청, 권한 API와 본문 렌더링을 검증합니다.
