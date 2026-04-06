# 원본 요구사항: AI 콘텐츠 제작 플랫폼 (v3)

> 원본 보관일: 2026-03-17
> 출처: 프로젝트 오너 기획안
> 상태: 원문 전체 보관 (정제하지 않음)

---

## 서비스 한 줄 정의

사용자가 노드 기반 캔버스에서 여러 AI 모델을 연결해 이미지, 영상, 오디오 생성 및 편집 워크플로우를 구성하고, 결과물을 프로젝트 단위로 관리할 수 있는 웹 기반 플랫폼.

## 개발 목적

기존 생성형 AI 서비스는 기능이 분절되어 있어
- 이미지 생성 따로
- 영상 생성 따로
- 오디오 생성 따로
- 편집 따로

인 경우가 많습니다.

이 서비스는 이를 하나로 묶어, 사용자가 프로젝트 단위로 생성 → 연결 → 편집 → 내보내기까지 할 수 있게 하는 것이 목적입니다.

## 핵심 사용자

1) 콘텐츠 제작자 — 유튜브 쇼츠, 광고 영상, 뮤직비디오, 제품 홍보물 제작
2) 마케팅팀 / 에이전시 — 캠페인별 시안 생성, 배리에이션 생성, 빠른 반복 제작
3) 디자이너 / 영상 편집자 — AI 초안 생성 후 수동 보정 및 타임라인 편집
4) 일반 실무자 — 프롬프트를 잘 몰라도 템플릿 기반으로 콘텐츠 생성

## 제품 핵심 가치

1) 하나의 프로젝트 공간 — 이미지, 영상, 사운드, 프롬프트, 생성 이력을 프로젝트 단위로 관리
2) 노드 기반 제작 — 블록처럼 기능을 연결해 복잡한 생성 흐름을 시각적으로 구성
3) 멀티모달 생성 — 텍스트 / 이미지 / 비디오 / 오디오를 한 플랫폼에서 처리
4) 반복 제작 최적화 — 배리에이션 생성, 재실행, 파라미터 변경, 버전 관리 지원
5) 결과물 편집 — 생성만 하는 것이 아니라 타임라인에서 컷 편집, 순서 조정, 오디오 합성까지 가능

## MVP 범위

MVP 목표: "사용자가 프로젝트를 만들고, 캔버스에서 노드를 연결해 이미지 또는 짧은 영상 생성 워크플로우를 실행하고, 결과물을 저장/재사용할 수 있는 수준"

## MVP 핵심 기능

### A. 인증 / 계정 (2차 개발)
- 이메일 회원가입 / 로그인
- 소셜 로그인(구글 정도 우선)
- 사용자 프로필
- 사용량/크레딧 확인

### B. 워크스페이스 / 프로젝트
- 프로젝트 생성
- 프로젝트 목록 조회
- 최근 작업 보기
- 프로젝트 검색
- 프로젝트 썸네일 표시
- 마지막 수정일 기준 정렬

### C. 캔버스
- 무한 캔버스 UI
- 노드 추가 / 삭제 / 이동
- 노드 간 연결
- 줌 인/아웃
- 워크플로우 저장 / 불러오기

### D. 노드 시스템

#### 입력 노드
- Text Input
- Image Upload
- Audio Upload

#### 생성 노드
- Text to Image
- Image to Image
- Text to Video
- Text to Audio / SFX

#### 처리 노드
- Prompt Enhancer
- Upscale
- Trim / Duration 설정
- Merge / Combine

#### 출력 노드
- Preview
- Export

### E. AI 실행
- 노드별 입력값 검증
- 실행 버튼
- 작업 큐 생성
- 진행 상태 표시
- 결과물 저장
- 실패 시 에러 메시지 표시

### F. 에셋 관리
- 생성 결과 이미지 저장
- 생성 결과 영상 저장
- 업로드 파일 저장
- 프로젝트 내 에셋 재사용

### G. 기본 편집
- 타임라인에 결과물 배치
- 클립 순서 변경
- 길이 조절
- 오디오 추가
- 최종 Export

### H. 크레딧 / 사용량 (2차 개발)
- 기능별 크레딧 차감
- 작업 전 예상 소모량 표시
- 사용 이력 조회

## 화면 구조

1) 로그인/회원가입 (2차)
2) 대시보드 — 프로젝트 리스트, 새 프로젝트 생성, 최근 생성물
3) 프로젝트 화면 — 좌측: 노드 패널 / 중앙: 캔버스 / 우측: 속성 패널 / 하단: 결과물·타임라인·로그
4) 에셋 라이브러리 — 업로드 파일, 생성 결과물, 즐겨찾기 / 최근 사용
5) 결제/크레딧 페이지 (2차)

## 주요 사용자 플로우

### 플로우 1: 이미지 생성
사용자가 프로젝트 생성 → 캔버스에서 Text Input 노드 추가 → Text to Image 노드 연결 → Preview 노드 연결 → 실행 → 결과 이미지 확인 및 저장

### 플로우 2: 영상 생성
프롬프트 입력 → Text to Video 노드 연결 → 결과 확인 → 타임라인에 추가 → 배경음 또는 효과음 추가 → 내보내기

### 플로우 3: 이미지 기반 변형 생성
원본 이미지 업로드 → Image to Image 노드 연결 → 스타일/강도 파라미터 조정 → 여러 버전 생성 → 가장 좋은 버전 선택

## 개발자용 기능 명세 요약

### 프로젝트
- createProject, updateProject, deleteProject, listProjects, getProjectDetail
- 프로젝트 데이터: id, ownerId, title, description, thumbnailUrl, createdAt, updatedAt

### 워크플로우
- 프로젝트마다 1개 이상 워크플로우 보유
- 워크플로우는 JSON 구조로 저장

```json
{
  "nodes": [
    {
      "id": "node_1",
      "type": "text_input",
      "position": { "x": 120, "y": 80 },
      "data": { "text": "cinematic night city" }
    },
    {
      "id": "node_2",
      "type": "text_to_image",
      "position": { "x": 420, "y": 80 },
      "data": { "model": "flux", "width": 1024, "height": 1024 }
    }
  ],
  "edges": [
    {
      "source": "node_1",
      "target": "node_2"
    }
  ]
}
```

### 작업 실행
- 비동기 Job 구조
- Job 상태: queued, running, succeeded, failed, canceled
- Job 데이터: id, projectId, workflowId, userId, nodeExecutionMap, inputPayload, outputPayload, status, errorMessage, creditUsed, startedAt, finishedAt

### 에셋
- uploadAsset, listAssets, attachAssetToProject, deleteAsset, generatePreview, exportAsset
- 에셋 종류: image, video, audio, prompt, thumbnail

## 권한 구조

초기 MVP: 단순 — 인증 없이 프로젝트만 관리
추후 확장: 팀 워크스페이스, 프로젝트 공유, View/Edit 권한 분리, 댓글/리뷰 기능

## 과금 구조 (2차 개발)

크레딧 기반: 이미지 1~3, 영상 10~30, 업스케일 2, 오디오 3~5 크레딧
필수 기능: 실행 전 예상 크레딧 표시, 실패 시 환불 정책, 관리자 모델별 비용 설정

## 기술 구조 (기존 AFLIX 발전)

- 프론트엔드: React + TypeScript + Vite (기존 유지) + React Flow (캔버스)
- 백엔드: FastAPI (기존 유지)
- DB: SQLite (기존 유지, 필요시 PostgreSQL 마이그레이션)
- AI 작업: 비동기 처리, 외부 모델 API 어댑터 패턴

## 외부 AI 연동 구조

어댑터 레이어: OpenAI adapter, Replicate adapter, Stability adapter, Runway adapter (기존)
공통 인터페이스: generateImage(), generateVideo(), generateAudio(), enhancePrompt()

## 관리자 기능 (2차)

사용자 목록, 프로젝트 수/생성량 통계, 모델별 사용량, 크레딧 지급/회수, 실패 Job 로그 조회, 금칙어/안전정책 설정

## 비기능 요구사항

- 작업 상태가 명확히 보여야 함
- 대용량 파일 업로드 안정성 필요
- 자동 저장 필요
- 생성 이력 보존 필요
- 오류 발생 시 재시도 가능해야 함
- 캔버스 조작이 부드러워야 함
- 모바일보다 데스크톱 우선

## 1차 MVP 제외 기능

실시간 공동 편집, 고급 팀 권한 체계, 버전 비교 UI, 마켓플레이스, 공개 템플릿 스토어, 3D 생성, 고급 영상 효과 편집기, API 공개 제공, 외부 임베드 SDK

## 1차 개발 우선순위

### P1
로그인(2차), 프로젝트 CRUD, 캔버스, 노드 연결, Text to Image, Image to Image, 결과 저장, 크레딧 차감(2차), 작업 큐

### P2
Text to Video, Audio 생성, 타임라인 편집, Export

### P3
템플릿, 팀 협업, 공유 링크, 관리자 고도화
