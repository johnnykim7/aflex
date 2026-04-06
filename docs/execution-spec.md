# 실행 지시서: AFLIX

> 설계 버전: 1.0 | 최종 수정: 2026-03-17 | 관련 CR: CR-000

> **프로젝트:** AFLX (Netflix 스타일 비디오 스트리밍 데모 플랫폼)
> **프로젝트 유형:** 풀스택
> **버전:** v1.0
> **최종 갱신:** 2026-03-17
>
> 이 문서는 **실행 지시서**입니다.
> Claude Code는 CLAUDE.md → 이 문서 → 해당 Sprint 참조 파일 순서로 읽습니다.
> 각 산출물의 상세 내용은 개별 파일을 직접 참조하세요.

---

## 0. 프로젝트 개요

AFLIX는 Netflix 스타일 비디오 스트리밍 데모 플랫폼이다.
비디오 업로드, HLS 적응형 스트리밍, Runway AI 비디오 생성, 고급 편집(9개 도구), CREATIVE 퍼블리시 워크플로우를 제공한다.

- **유형:** 풀스택 (FastAPI BE + React FE)
- **모듈:** 9개 | **기능:** 34개 | **비즈니스 규칙:** 10개 | **정책:** 8개
- **핵심 설계 결정:** ffmpeg 기반 미디어 처리, Runway gen4.5 외부 API 연동
- **연관 서비스:** Runway AI API (`https://api.dev.runwayml.com/v1`)

---

## 1. 산출물 맵

### 1단계: 요구사항 분석

| 번호 | 산출물 | 파일명 | 요약 |
|------|--------|--------|------|
| T1-1 | 기능 요구사항 명세서 | `T1-1_기능요구사항_명세서.md` | 9모듈 34기능 |
| T1-2 | 모듈 요약 | `T1-2_모듈_요약.md` | 시스템 구조도 + 의존관계 + 현황표 |
| T1-3 | 비즈니스 규칙 | `T1-3_비즈니스_규칙.md` | 10개 불변 규칙 |
| T1-4 | 정책 정의 | `T1-4_정책_정의.md` | 8개 변경 가능 규칙 |
| T1-5 | FSM 상태 정의 | `T1-5_FSM_상태_정의.md` | RunwayTask + StudioWorkflow + Video |
| T1-6 | 이벤트 계약 | `T1-6_이벤트_계약.md` | 6개 이벤트 (내부 4 + 외부 2) |
| T1-7 | Sprint 구조도 | `T1-7_Sprint_구조도.md` | Sprint 1~5, 전체 완료 |

### 2단계: 아키텍처 설계

| 번호 | 산출물 | 파일명 | 요약 |
|------|--------|--------|------|
| T2-1 | 기술 스택 결정서 | `T2-1_기술스택_결정서.md` | Python/FastAPI/SQLite + React/Vite/hls.js |

### 3단계: 상세 설계

| 번호 | 산출물 | 파일명 | 요약 |
|------|--------|--------|------|
| T3-1 | 데이터 모델 | `T3-1_데이터_모델.md` | Video 엔티티 + 파일 스토리지 + FE 타입 |
| T3-2 | API 설계 | `T3-2_API_설계.md` | 22개 엔드포인트 (REST) |
| T3-3 | 화면/컴포넌트 구조 | `T3-3_화면_컴포넌트_구조.md` | 5페이지 + 컴포넌트 트리 + API 매핑 |

### 관리

| 번호 | 산출물 | 파일명 | 요약 |
|------|--------|--------|------|
| CR | 변경 이력 | `CR_변경_이력.md` | CR-000 Baseline |

---

## 2. 기술 스택 요약

### 백엔드

| 영역 | 선택 | 비고 |
|------|------|------|
| 언어 | Python 3.11 | |
| 프레임워크 | FastAPI | uvicorn ASGI |
| DB | SQLite | 파일 기반, 데모용 |
| 미디어 처리 | ffmpeg / ffprobe | 인코딩, HLS, 썸네일 |
| 외부 API | Runway gen4.5 | 비디오 생성 |
| HTTP 클라이언트 | httpx | Runway 연동 |

### 프론트엔드

| 영역 | 선택 | 비고 |
|------|------|------|
| 프레임워크 | React 19 + TypeScript | |
| 빌드 도구 | Vite 5 | Node 18 호환 |
| 라우팅 | React Router v6 | SPA |
| 스트리밍 | hls.js | HLS 재생 |
| 스타일 | 커스텀 CSS 변수 | 다크 테마 고정 |
| 상태 관리 | React hooks + localStorage | |

---

## 3. 모듈 총괄

| 모듈 | 기능 수 | 책임 | 외부 연동 |
|------|---------|------|----------|
| A. 랜딩 | 3 | 히어로, Continue Watching, 카테고리 진입 | — |
| B. 탐색 | 4 | 카테고리 필터, 그리드, 호버 프리뷰, 상세 모달 | — |
| C. 시청 | 5 | HLS 스트리밍, 퀄리티, 진행률, 이어보기, 추천 | — |
| D. 업로드 | 2 | 파일 업로드, 키 인증 | — |
| E. 비디오 관리 | 3 | 목록 조회, 썸네일, HLS 변환 | ffmpeg |
| F. AI Studio | 3 | Runway 생성, 폴링, 다운로드 | Runway API |
| G. 편집 | 11 | 9개 편집 도구 + 파이프라인 + 정보 조회 | ffmpeg |
| H. 퍼블리시 | 1 | CREATIVE 발행 + HLS 생성 | — |
| I. 인프라 | 2 | 헬스체크, 정적 미디어 서빙 | nginx |

---

## 4. 데이터 모델 요약

> 상세: `docs/T3-1_데이터_모델.md`

- 엔티티 1개: Video (SQLite)
- 파일 스토리지: /data/ (videos, thumbs, hls)
- 단일 테이블 구조. 사용자/인증 없음 (데모).
- 미디어 파일은 DB가 아닌 파일시스템에 저장.

---

## 5. Sprint별 참조 가이드

> 전체 구현 완료 상태. 향후 기능 추가 시 Sprint 참조 가이드로 활용.

### Sprint 1: 프로젝트 세팅 + 비디오 관리

**목표:** BE/FE 프로젝트 초기화, Docker, 비디오 관리 핵심 (목록/썸네일/HLS)
**기능:** 8개 (E. 비디오 관리 + I. 인프라)

| 순서 | 읽을 파일 | 참조 범위 |
|------|----------|----------|
| 1 | `docs/T1-7_Sprint_구조도.md` | Sprint 1 작업 + 검증 기준 |
| 2 | `docs/T3-1_데이터_모델.md` | Video 엔티티 |
| 3 | `docs/T3-2_API_설계.md` | A. 비디오 관리, E. 유틸리티 |
| 4 | `docs/T1-3_비즈니스_규칙.md` | BIZ-001~004, BIZ-009 |

### Sprint 2: 탐색 + 시청

**목표:** 랜딩, Browse, Watch 페이지 구현
**전제:** Sprint 1 완료
**기능:** 12개 (A. 랜딩 + B. 탐색 + C. 시청)

| 순서 | 읽을 파일 | 참조 범위 |
|------|----------|----------|
| 1 | `docs/T1-7_Sprint_구조도.md` | Sprint 2 작업 + 검증 기준 |
| 2 | `docs/T3-3_화면_컴포넌트_구조.md` | Landing, Browse, Watch 페이지 |
| 3 | `docs/T1-4_정책_정의.md` | POL-004, POL-007, POL-008 |
| 4 | `docs/T1-3_비즈니스_규칙.md` | BIZ-009, BIZ-010 |

### Sprint 3: 업로드

**목표:** 비디오 업로드 기능 (BE API + FE 폼)
**전제:** Sprint 1 완료
**기능:** 2개 (D. 업로드)

| 순서 | 읽을 파일 | 참조 범위 |
|------|----------|----------|
| 1 | `docs/T1-7_Sprint_구조도.md` | Sprint 3 작업 + 검증 기준 |
| 2 | `docs/T3-2_API_설계.md` | A. 비디오 관리 POST /api/videos |
| 3 | `docs/T3-3_화면_컴포넌트_구조.md` | Upload 페이지 |
| 4 | `docs/T1-4_정책_정의.md` | POL-001, POL-002 |

### Sprint 4: AI Studio + 편집

**목표:** Runway AI 연동, 9개 편집 도구, Studio 3단계 UI
**전제:** Sprint 2, Sprint 3 완료
**기능:** 15개 (F. AI Studio + G. 편집)

| 순서 | 읽을 파일 | 참조 범위 |
|------|----------|----------|
| 1 | `docs/T1-7_Sprint_구조도.md` | Sprint 4 작업 + 검증 기준 |
| 2 | `docs/T1-5_FSM_상태_정의.md` | RunwayTask, StudioWorkflow FSM |
| 3 | `docs/T3-2_API_설계.md` | B. Runway AI, C. 편집 전체 |
| 4 | `docs/T3-3_화면_컴포넌트_구조.md` | Studio 페이지 |
| 5 | `docs/T1-6_이벤트_계약.md` | RunwayTask*, EditOperation* |
| 6 | `docs/T1-3_비즈니스_규칙.md` | BIZ-003~008 |
| 7 | `docs/T1-4_정책_정의.md` | POL-005, POL-006 |

### Sprint 5: 퍼블리시 + 통합

**목표:** CREATIVE 퍼블리시, E2E 통합 검증
**전제:** Sprint 4 완료
**기능:** 2개 (H. 퍼블리시 + 통합 검증)

| 순서 | 읽을 파일 | 참조 범위 |
|------|----------|----------|
| 1 | `docs/T1-7_Sprint_구조도.md` | Sprint 5 작업 + 검증 기준 |
| 2 | `docs/T3-2_API_설계.md` | D. 퍼블리시 |
| 3 | `docs/T1-5_FSM_상태_정의.md` | Video (uploaded → ready) |
| 4 | `docs/T1-3_비즈니스_규칙.md` | BIZ-005, BIZ-006 |
| 5 | `docs/T1-6_이벤트_계약.md` | VideoPublished |

---

## 6. 핵심 아키텍처 원칙 (Quick Reference)

1. **편집 결과 새 파일 생성** — 원본 비디오 절대 덮어쓰지 않음 (BIZ-003)
2. **H.264+AAC 인코딩 표준** — 모든 편집 출력 동일 포맷 (BIZ-004)
3. **카테고리 3종 고정** — originals, awards, creative (BIZ-001)
4. **CSS 디자인 변경 금지** — CSS 변수 기반 테마 고정 (BIZ-009)
5. **Runway ratio 포맷** — `1280:720` 형식 필수 (BIZ-007)

---

## 7. Sprint 의존관계 다이어그램

```
Sprint 1 (세팅 + 비디오 관리)
    │
    ├──────────────┐
    ▼              ▼
Sprint 2        Sprint 3
(탐색 + 시청)  (업로드)
    │              │
    └──────┬───────┘
           ▼
    Sprint 4 (AI Studio + 편집)
           │
           ▼
    Sprint 5 (퍼블리시 + 통합)
```

---

## 8. 설계 리뷰 시트

### 8-1. 모듈 관계도

```mermaid
flowchart LR
    Landing["A. Landing"]
    Browse["B. Browse"]
    Watch["C. Watch"]
    Upload["D. Upload"]
    VidMgmt["E. Video Mgmt"]
    Studio["F. AI Studio"]
    Edit["G. Editing"]
    Publish["H. Publish"]
    Infra["I. Infra"]
    Runway["Runway AI"]
    FFmpeg["ffmpeg"]
    SQLite[(SQLite)]

    Landing --> VidMgmt
    Browse --> VidMgmt
    Watch --> Infra
    Upload --> VidMgmt
    VidMgmt --> SQLite
    VidMgmt --> FFmpeg
    Studio --> Runway
    Studio --> VidMgmt
    Studio --> Edit
    Edit --> FFmpeg
    Publish --> VidMgmt
    Infra --> FFmpeg
```

### 8-2. 데이터 흐름도

```mermaid
sequenceDiagram
    actor User
    participant FE as React FE
    participant API as FastAPI
    participant DB as SQLite
    participant FF as ffmpeg
    participant RW as Runway AI

    Note over User,RW: 업로드 흐름
    User->>FE: 비디오 업로드
    FE->>API: POST /api/videos
    API->>DB: Video 레코드 생성
    API->>FF: 썸네일 생성 + HLS 변환
    API-->>FE: 업로드 완료

    Note over User,RW: AI Studio 흐름
    User->>FE: 프롬프트 입력 + 생성
    FE->>API: POST /api/runway/generate
    API->>RW: 생성 요청
    RW-->>API: task_id
    FE->>API: GET /api/runway/status/{id} (폴링)
    RW-->>API: SUCCEEDED + output URL
    FE->>API: POST /api/runway/download/{id}
    API->>FF: 파일 다운로드

    Note over User,RW: 편집 + 퍼블리시 흐름
    User->>FE: 편집 작업 (트림, 필터 등)
    FE->>API: POST /api/edit/{operation}
    API->>FF: ffmpeg 처리
    FF-->>API: 편집 파일
    API-->>FE: 결과 파일명
    User->>FE: 퍼블리시
    FE->>API: POST /api/edit/publish
    API->>DB: creative 카테고리 등록
    API->>FF: HLS 변환
    API-->>FE: 퍼블리시 완료
```

### 8-3. 화면 - API 매핑 요약

| 화면 | 주요 API | 비고 |
|------|---------|------|
| Landing (`/`) | `GET /api/videos` | 카테고리별 목록 + localStorage 진행률 |
| Browse (`/browse`) | `GET /api/videos` | 카테고리 필터, 호버 프리뷰 (HLS 360p) |
| Watch (`/watch`) | `GET /api/videos` | HLS.js 스트리밍, 퀄리티 셀렉터 |
| Upload (`/upload`) | `POST /api/videos` | multipart 업로드, 업로드 키 인증 |
| Studio (`/studio`) | `POST /api/runway/*`, `POST /api/edit/*`, `GET /api/edit/*` | 3단계 워크플로우 |

### 8-4. 리뷰 체크리스트

- [x] 모듈 관계도에서 빠진 의존관계가 없는가?
- [x] 데이터 흐름에서 누락된 단계가 없는가?
- [x] 모든 화면이 필요한 API를 호출하고 있는가?
- [x] FSM 상태 전이가 T1-5과 일치하는가?
- [x] 이벤트 발행/수신이 T1-6과 일치하는가?
