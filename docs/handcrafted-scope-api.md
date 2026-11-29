# 전문검수문제 학습 범위 연동

## 상태

2026-11-28에 현재 연결 서버의 `/v3/api-docs`를 확인했습니다. 현재 배포 명세는 `CatalogSubject.topics[]`만 제공하고, 잔여 문항 조회와 응시 생성 모두 단일 `topicId`만 받습니다. 단원 관계와 복수 주제 필터는 아직 확인되지 않았습니다.

프론트의 단원 → 선택한 단원 태그 → 세부주제 복수 선택 → 문항 수 선택 화면은 실제 `HandcraftedSetup`에 구현했습니다. 아래 확장 필드는 **프론트가 준비한 연동 계약이며 현재 서버가 지원한다는 뜻이 아닙니다.** 서버 작업 후 이 규격에 맞춰 연결해야 합니다.

## 카탈로그 응답 확장

기존 `GET /api/learning/catalog?source=HANDCRAFTED` 응답을 유지하면서 추가합니다.

```json
{
  "capabilities": { "handcraftedMultiTopic": true },
  "subjects": [
    {
      "subjectId": "실제 과목 ID",
      "name": "약물치료학",
      "availableCount": 12,
      "sourceRevisions": [
        { "bankId": "실제 세트 ID", "revisionId": "실제 게시본 ID" }
      ],
      "topics": [
        { "topicId": "실제 주제 ID 1", "name": "고혈압", "availableCount": 5 },
        { "topicId": "실제 주제 ID 2", "name": "부정맥", "availableCount": 7 }
      ],
      "units": [
        {
          "unitId": "실제 단원 ID",
          "name": "심혈관계질환",
          "topicIds": ["실제 주제 ID 1", "실제 주제 ID 2"]
        }
      ]
    }
  ]
}
```

위 값은 계약 설명 예시입니다. 앱의 실제 옵션이나 문제 데이터로 포함하지 않았습니다. 단원과 세부주제 이름·관계는 서버 DB가 제공해야 합니다. `units`가 없으면 프론트는 단원 이름을 추측하지 않고 `전체 범위` 아래에 기존 주제를 표시합니다.

## 조회와 출제 필터

- 과목 전체: 기존처럼 `subjectId`만 전달하고 주제 필터 생략.
- 한 주제: 기존 `topicId` 사용.
- 여러 주제: `topicIds` 배열 사용. `topicId`와 동시에 전송하지 않음.
- 단원 전체: 해당 단원의 모든 주제 ID를 전달. 과목 전체로 확대하지 않음.
- 빈 배열·다른 과목의 주제·삭제된 ID는 오류로 응답. 필터를 무시하고 과목 전체를 출제하면 안 됨.

잔여 문항 조회는 기존 `GET /api/learning/handcrafted/availability`에 반복 쿼리 매개변수를 추가합니다.

```text
?subjectId=실제과목ID&topicIds=실제주제ID1&topicIds=실제주제ID2
```

응시 생성은 기존 `POST /api/learning/handcrafted/attempts`에 아래 본문을 전달합니다.

```json
{
  "subjectId": "실제 과목 ID",
  "topicIds": ["실제 주제 ID 1", "실제 주제 ID 2"],
  "sourceRevisions": [
    { "bankId": "실제 세트 ID", "revisionId": "실제 게시본 ID" }
  ],
  "questionCount": 5,
  "idempotencyKey": "기존 방식의 UUID"
}
```

두 API는 동일한 주제 합집합과 동일한 신규 문항 제외 조건을 적용해야 합니다. 중복 문항은 한 번만 세고, 기존의 이미 푼 문항·진행 중 문항 제외, 최대 30문항, 응시 원자성·멱등성을 유지합니다. 단순한 순차 응시 여러 개 생성으로 대체하지 않습니다.

두 API에서 복수 필터를 실제 지원한 뒤에만 `capabilities.handcraftedMultiTopic=true`를 반환하세요. 이 플래그가 없으면 프론트는 과목 전체와 단일 주제 출제를 유지하고 복수 주제 출제는 차단합니다. 기존 서버가 모르는 `topicIds`를 무시하여 엉뚱한 범위로 출제하는 상황을 막기 위한 조건입니다.

## 검증

`tests/handcrafted-scope.test.mjs`, `tests/handcrafted-subjects.test.mjs`는 필터·단원 변경·복수 선택·선택 복원·미지원 서버 차단을 검증합니다. `cypress/e2e/handcrafted-scope.cy.ts`는 실제 프론트 화면에서 테스트용 API 응답으로 연동 계약을 확인합니다. 서버 배포 후 실제 DB 관계 및 실제 출제 결과 검증은 별도로 필요합니다.
