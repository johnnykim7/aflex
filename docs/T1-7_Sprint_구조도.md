# AFLIX Sprint 구조도

> 설계 버전: 3.0 | 최종 수정: 2026-03-17 | 관련 CR: CR-001 (노드 기반 AI 제작 플랫폼 전환)

> 단계: 1. Requirements | v1 (완료) + v3 신규 Sprint 설계

---

## Sprint 의존관계

```mermaid
flowchart LR
    S1[Sprint 1\n프로젝트 세팅\n+ 비디오 관리] --> S2[Sprint 2\n탐색 + 시청]
    S1 --> S3[Sprint 3\n업로드]
    S2 --> S4[Sprint 4\nAI Studio\n+ 편집]
    S3 --> S4
    S4 --> S5[Sprint 5\n퍼블리시\n+ 통합]

    S5 --> S6[Sprint 6\n프로젝트 CRUD\n+ 대시보드]
    S5 --> S7[Sprint 7\n모델 어댑터]
    S6 --> S8[Sprint 8\n캔버스 코어\n+ React Flow]
    S7 --> S9[Sprint 9\n노드 시스템\n입력+생성]
    S8 --> S9
    S9 --> S10[Sprint 10\n작업 실행\nJob Engine]
    S9 --> S11[Sprint 11\n노드 시스템\n처리+출력]
    S10 --> S12[Sprint 12\n에셋 관리]
    S11 --> S12
    S12 --> S13[Sprint 13\n타임라인 편집\n+ Export]
    S12 --> S14[Sprint 14\nGNB + 통합\n+ 안정화]
    S13 --> S14

    style S1 fill:#1a472a,stroke:#2d8a4e
    style S2 fill:#1a472a,stroke:#2d8a4e
    style S3 fill:#1a472a,stroke:#2d8a4e
    style S4 fill:#1a472a,stroke:#2d8a4e
    style S5 fill:#1a472a,stroke:#2d8a4e
    style S6 fill:#4a1a1a,stroke:#aa4a4a
    style S7 fill:#4a1a1a,stroke:#aa4a4a
    style S8 fill:#4a1a1a,stroke:#aa4a4a
    style S9 fill:#4a1a1a,stroke:#aa4a4a
    style S10 fill:#4a1a1a,stroke:#aa4a4a
    style S11 fill:#4a1a1a,stroke:#aa4a4a
    style S12 fill:#4a1a1a,stroke:#aa4a4a
    style S13 fill:#4a1a1a,stroke:#aa4a4a
    style S14 fill:#4a1a1a,stroke:#aa4a4a
```

> 녹색 = v1 (완료) | 빨강 = v3 (신규)

---

## v1 Sprint (완료)

### Sprint 1~5: 기존 완료 — 변경 없음

> v1 Sprint 상세는 git history v1.0 태그 참조.

- **Sprint 1**: 프로젝트 세팅 + 비디오 관리 (FastAPI + SQLite + React + Vite)
- **Sprint 2**: 탐색 + 시청 (Browse + Watch + HLS)
- **Sprint 3**: 업로드
- **Sprint 4**: AI Studio + 편집 (Runway + 9종 편집)
- **Sprint 5**: 퍼블리시 + 통합

---

## v3 Sprint (신규)

### Sprint 6: 프로젝트 CRUD + 대시보드

> v3 전체의 기반. 프로젝트 단위 작업 개념 도입.

| 기능 ID | 작업 내용 | 의존 관계 | 검증 기준 | 상태 |
|---------|----------|----------|----------|------|
| AFLX-PRJ-001 | 프로젝트 생성 API + UI | Sprint 5 | POST /api/projects → 201 + 프로젝트 레코드 | |
| AFLX-PRJ-002 | 프로젝트 목록 조회 API + UI | AFLX-PRJ-001 | GET /api/projects → 배열 반환 | |
| AFLX-PRJ-003 | 프로젝트 상세 조회 API | AFLX-PRJ-001 | GET /api/projects/{id} → 상세 반환 | |
| AFLX-PRJ-004 | 프로젝트 수정 API | AFLX-PRJ-001 | PUT /api/projects/{id} → 수정 반영 | |
| AFLX-PRJ-005 | 프로젝트 삭제 API | AFLX-PRJ-001 | DELETE /api/projects/{id} → 삭제 확인 | |
| AFLX-DSH-001 | 대시보드 프로젝트 목록 UI | AFLX-PRJ-002 | 프로젝트 카드 그리드 렌더링 | |
| AFLX-DSH-002 | 대시보드 최근 생성물 UI | Sprint 5 | 최근 에셋 카드 표시 (빈 상태 우선) | |
| 작업 6-1 | projects 테이블 + workflows 테이블 | 없음 | DB 마이그레이션 완료 | |

### Sprint 7: 모델 어댑터

> AI 모델 연동의 추상화 레이어. 기존 Runway를 어댑터로 래핑 + OpenAI 추가.

| 기능 ID | 작업 내용 | 의존 관계 | 검증 기준 | 상태 |
|---------|----------|----------|----------|------|
| AFLX-ADP-001 | 어댑터 공통 인터페이스 | Sprint 5 | BaseAdapter ABC 정의 완료 | |
| AFLX-ADP-002 | Runway 어댑터 래핑 | AFLX-ADP-001 | 기존 runway.py → RunwayAdapter로 마이그레이션 | |
| AFLX-ADP-003 | OpenAI 어댑터 | AFLX-ADP-001 | generate_image() → 이미지 파일 생성 | |
| 작업 7-1 | 어댑터 레지스트리 | AFLX-ADP-001 | 모델명으로 어댑터 조회 가능 | |

### Sprint 8: 캔버스 코어 (React Flow)

> 노드 기반 워크플로우 편집의 핵심.

| 기능 ID | 작업 내용 | 의존 관계 | 검증 기준 | 상태 |
|---------|----------|----------|----------|------|
| AFLX-CVS-001 | 무한 캔버스 UI (React Flow) | Sprint 6 | 빈 캔버스 렌더링 + 패닝/줌 동작 | |
| AFLX-CVS-002 | 노드 추가/삭제/이동 | AFLX-CVS-001 | 좌측 패널 드래그 → 캔버스 추가, Delete 삭제 | |
| AFLX-CVS-003 | 노드 간 연결 | AFLX-CVS-001 | 핸들 드래그 → 엣지 생성 + 타입 검증 | |
| AFLX-CVS-004 | 줌 인/아웃 + 팬 | AFLX-CVS-001 | 마우스 휠 줌, 미니맵 동작 | |
| AFLX-CVS-005 | 워크플로우 자동 저장 | AFLX-CVS-001 | 변경 2초 후 자동 저장 → DB 반영 | |
| AFLX-CVS-006 | 워크플로우 불러오기 | AFLX-CVS-005 | 프로젝트 진입 시 저장된 캔버스 복원 | |
| AFLX-CVS-007 | 노드 속성 패널 | AFLX-CVS-002 | 노드 클릭 → 우측 패널 속성 표시 | |
| 작업 8-1 | React Flow 패키지 설치 + 설정 | 없음 | npm install + 기본 구조 셋업 | |

### Sprint 9: 노드 시스템 — 입력 + 생성 노드

> 핵심 노드 타입 구현. P1 기능.

| 기능 ID | 작업 내용 | 의존 관계 | 검증 기준 | 상태 |
|---------|----------|----------|----------|------|
| AFLX-NOD-001 | Text Input 노드 | Sprint 8 | 텍스트 입력 → text 출력 포트 데이터 전달 | |
| AFLX-NOD-002 | Image Upload 노드 | Sprint 8 | 이미지 업로드 → image 출력 포트 | |
| AFLX-NOD-004 | Text to Image 노드 | Sprint 7, 8 | text 입력 → OpenAI 어댑터 → image 출력 | |
| AFLX-NOD-005 | Image to Image 노드 | Sprint 7, 8 | image+text 입력 → 변형 이미지 출력 | |
| AFLX-NOD-006 | Text to Video 노드 | Sprint 7, 8 | text 입력 → Runway 어댑터 → video 출력 | |
| AFLX-NOD-012 | Preview 노드 | Sprint 8 | 입력 포트 데이터 → 인라인 프리뷰 표시 | |
| 작업 9-1 | 노드 타입 레지스트리 + 포트 타입 시스템 | Sprint 8 | 노드 정의 JSON + 타입 검증 로직 | |

### Sprint 10: 작업 실행 (Job Engine)

> DAG 기반 워크플로우 실행의 핵심.

| 기능 ID | 작업 내용 | 의존 관계 | 검증 기준 | 상태 |
|---------|----------|----------|----------|------|
| AFLX-JOB-001 | 워크플로우 실행 (DAG 해석) | Sprint 9 | 실행 버튼 → DAG 분석 → 태스크 생성 | |
| AFLX-JOB-002 | 작업 큐 관리 | AFLX-JOB-001 | 노드 의존 해소 → 순차/병렬 실행 | |
| AFLX-JOB-003 | 진행 상태 표시 | AFLX-JOB-001 | 노드 테두리 색상 실시간 변경 | |
| AFLX-JOB-004 | 결과물 저장 | AFLX-JOB-001 | 생성 완료 → 에셋 자동 저장 | |
| AFLX-JOB-005 | 실패 처리 + 재시도 | AFLX-JOB-001 | 실패 노드 에러 표시 + 재시도 동작 | |
| AFLX-JOB-006 | 작업 취소 | AFLX-JOB-001 | 취소 → CANCELLED 전이 + 결과 유지 | |
| 작업 10-1 | jobs + node_tasks 테이블 | 없음 | DB 마이그레이션 완료 | |

### Sprint 11: 노드 시스템 — 처리 + 출력 노드

> P2 노드 + Export.

| 기능 ID | 작업 내용 | 의존 관계 | 검증 기준 | 상태 |
|---------|----------|----------|----------|------|
| AFLX-NOD-003 | Audio Upload 노드 | Sprint 8 | 오디오 업로드 → audio 출력 포트 | |
| AFLX-NOD-010 | Trim 노드 | Sprint 9 | video/audio 입력 → 구간 추출 | |
| AFLX-NOD-011 | Merge 노드 | Sprint 9 | video 다중 입력 → concat/overlay | |
| AFLX-NOD-013 | Export 노드 | Sprint 9 | 입력 → 에셋 저장 또는 파일 다운로드 | |
| 작업 11-1 | 기존 editing.py API를 노드에서 호출하는 래퍼 | Sprint 9 | trim/concat/audio 기존 로직 재활용 | |

### Sprint 12: 에셋 관리

> 생성 결과물 + 업로드 파일의 통합 관리.

| 기능 ID | 작업 내용 | 의존 관계 | 검증 기준 | 상태 |
|---------|----------|----------|----------|------|
| AFLX-AST-001 | 에셋 라이브러리 UI | Sprint 10 | 에셋 카드 그리드 렌더링 + 타입 필터 | |
| AFLX-AST-002 | 에셋 업로드 | AFLX-AST-001 | 파일 업로드 → 에셋 레코드 생성 | |
| AFLX-AST-003 | 에셋 프리뷰 | AFLX-AST-001 | 클릭 → 타입별 프리뷰 표시 | |
| AFLX-AST-004 | 프로젝트 내 에셋 재사용 | AFLX-AST-001 | 입력 노드에서 에셋 선택 → 연결 | |
| AFLX-AST-005 | 에셋 삭제 | AFLX-AST-001 | 삭제 → 확인 → 물리 삭제 | |
| 작업 12-1 | assets 테이블 + CRUD API | 없음 | DB + API 동작 확인 | |

### Sprint 13: 타임라인 편집 + Export

> 클립 기반 편집 + 최종 Export.

| 기능 ID | 작업 내용 | 의존 관계 | 검증 기준 | 상태 |
|---------|----------|----------|----------|------|
| AFLX-TML-001 | 타임라인 UI | Sprint 12 | 트랙 레인 + 플레이헤드 렌더링 | |
| AFLX-TML-002 | 클립 배치 | AFLX-TML-001 | 에셋 드래그 → 타임라인 배치 | |
| AFLX-TML-003 | 클립 순서 변경 | AFLX-TML-001 | 드래그 앤 드롭 순서 변경 | |
| AFLX-TML-004 | 길이 조절 | AFLX-TML-001 | 핸들 드래그 → in/out 포인트 변경 | |
| AFLX-TML-005 | 오디오 트랙 추가 | AFLX-TML-001 | 오디오 에셋 → 오디오 트랙 배치 | |
| AFLX-TML-006 | 최종 Export | AFLX-TML-001 | Export → ffmpeg 합성 → 에셋 저장 | |

### Sprint 14: GNB + 통합 + 안정화

> v3 전체 통합 검증.

| 기능 ID | 작업 내용 | 의존 관계 | 검증 기준 | 상태 |
|---------|----------|----------|----------|------|
| AFLX-INF-003 | GNB 확장 | Sprint 12 | 대시보드/프로젝트/에셋 메뉴 추가 | |
| 작업 14-1 | E2E 통합 검증 | Sprint 13 | 프로젝트→캔버스→노드→실행→에셋→타임라인→Export 전체 흐름 | |
| 작업 14-2 | 캔버스 성능 최적화 | Sprint 13 | 50+ 노드에서 부드러운 조작 | |
| 작업 14-3 | 에러 처리 점검 | Sprint 13 | 네트워크 실패, API 에러 등 엣지 케이스 | |

---

## Sprint 분리 원칙

1. 의존관계 순서로 배치 (프로젝트 → 어댑터 → 캔버스 → 노드 → Job → 에셋 → 타임라인 → 통합)
2. 1 Sprint = Claude Code 1세션
3. 각 Sprint에 검증 기준 필수
4. Sprint 완료 시 commit
5. v3 Sprint는 v1 완료 상태를 전제로 함 (Sprint 5 이후)
6. Sprint 6(프로젝트)과 Sprint 7(어댑터)은 **병렬 진행 가능**
7. Sprint 10(Job)과 Sprint 11(처리노드)은 **병렬 진행 가능**
8. Sprint 12(에셋)과 Sprint 13(타임라인)은 순차 (에셋이 타임라인의 입력)
