# AFLIX FSM 상태 정의

> 설계 버전: 3.1 | 최종 수정: 2026-04-06 | 관련 CR: CR-002 (Face Swap + 오디오 어댑터 확장)

> 단계: 1. Requirements | 화이트리스트 방식 — 허용된 전이만 가능

---

## 전체 요약

| 엔티티 | 상태 코드 목록 |
|--------|--------------|
| Job (워크플로우 작업) | queued → running → succeeded / failed / cancelled |
| NodeTask (노드별 태스크) | pending → running → succeeded / failed / cancelled / skipped |
| Asset (에셋) | active → deleted |
| Project (프로젝트) | active → deleted |
| Video (비디오) | uploaded → hls_converting → ready / hls_failed |

| UI 상태 | 상태 코드 목록 |
|---------|--------------|
| Canvas (캔버스 뷰) | idle → editing → executing |
| Node 실행 표시 | idle / pending / running / succeeded / failed / cancelled / skipped |

---

## 엔티티 상태 전이

### 1. Job (워크플로우 작업)

```mermaid
stateDiagram-v2
    [*] --> queued: 워크플로우 실행 요청
    queued --> running: 큐에서 픽업
    running --> succeeded: 모든 노드 완료
    running --> failed: 노드 실행 실패
    running --> cancelled: 사용자 취소
    queued --> cancelled: 사용자 취소
    failed --> queued: 재시도 (실패 노드만)
```

| 현재 상태 | 허용 전이 | 트리거 |
|----------|----------|--------|
| queued | running | 큐 워커가 Job 픽업 |
| queued | cancelled | 사용자 취소 요청 |
| running | succeeded | 모든 노드 태스크 완료 |
| running | failed | 1개 이상 노드 실패 |
| running | cancelled | 사용자 취소 요청 |
| failed | queued | 사용자 재시도 요청 |
| succeeded | — | 터미널 상태 |
| cancelled | — | 터미널 상태 |

---

### 2. NodeTask (노드별 태스크)

```mermaid
stateDiagram-v2
    [*] --> pending: Job 생성 시 노드별 태스크 생성
    pending --> running: 의존 노드 완료 + 큐 픽업
    running --> succeeded: 실행 완료
    running --> failed: 실행 실패
    running --> cancelled: Job 취소 전파
    pending --> cancelled: Job 취소 전파
    pending --> skipped: 의존 노드 실패로 스킵
```

| 현재 상태 | 허용 전이 | 트리거 |
|----------|----------|--------|
| pending | running | 의존 노드 completed + 큐 픽업 |
| pending | cancelled | Job 취소 |
| pending | skipped | 의존 노드 failed |
| running | succeeded | 어댑터/처리 완료 |
| running | failed | 어댑터/처리 실패 |
| running | cancelled | Job 취소 |
| succeeded | — | 터미널 상태 |
| failed | — | 터미널 상태 |
| cancelled | — | 터미널 상태 |
| skipped | — | 터미널 상태 |

---

### 3. Asset (에셋)

```mermaid
stateDiagram-v2
    [*] --> active: 업로드 완료 또는 생성 완료
    active --> deleted: 사용자 삭제
```

| 현재 상태 | 허용 전이 | 트리거 |
|----------|----------|--------|
| active | deleted | 사용자 삭제 요청 |
| deleted | — | 터미널 상태 (물리 삭제) |

> 에셋은 단순 상태. 논리 삭제 없이 물리 삭제.

---

### 4. Project (프로젝트)

```mermaid
stateDiagram-v2
    [*] --> active: 프로젝트 생성
    active --> deleted: 사용자 삭제 (실행 중 Job 없을 때)
```

| 현재 상태 | 허용 전이 | 트리거 |
|----------|----------|--------|
| active | deleted | 사용자 삭제 (BIZ-032: 실행 중 Job 없어야 함) |
| deleted | — | 터미널 상태 |

---

### 5. Video (비디오) — v1 유지

```mermaid
stateDiagram-v2
    [*] --> uploaded: 파일 업로드 완료
    uploaded --> hls_converting: HLS 변환 시작
    hls_converting --> ready: 변환 성공
    hls_converting --> hls_failed: 변환 실패
```

| 현재 상태 | 허용 전이 | 트리거 |
|----------|----------|--------|
| uploaded | hls_converting | 업로드 후 자동 |
| hls_converting | ready | master.m3u8 생성 완료 |
| hls_converting | hls_failed | ffmpeg 실패 |
| ready | — | 터미널 상태 |
| hls_failed | — | 터미널 상태 |

---

## UI 상태 전이

### 6. Canvas 뷰 상태

```mermaid
stateDiagram-v2
    [*] --> idle: 캔버스 로드 완료
    idle --> editing: 노드 추가/삭제/이동/연결
    editing --> idle: 자동 저장 완료
    idle --> executing: 실행 버튼 클릭
    executing --> idle: Job 완료/실패/취소
    editing --> executing: 실행 버튼 클릭 (자동 저장 후)
```

| 현재 상태 | 허용 전이 | 트리거 |
|----------|----------|--------|
| idle | editing | 노드/엣지 변경 |
| editing | idle | 자동 저장 완료 (디바운스 2초) |
| idle | executing | 실행 버튼 |
| editing | executing | 실행 버튼 (저장 후 실행) |
| executing | idle | Job 터미널 상태 도달 |

---

### 7. Node 실행 상태 (캔버스 시각화)

| 상태 | 노드 테두리 색상 | 설명 |
|------|----------------|------|
| idle | 기본 (--border) | 미실행 |
| pending | 회색 | Job 생성됨, 대기 |
| running | 파랑 (#63aaec) | 실행 중 — 스피너 표시 |
| succeeded | 녹색 (#a0e932) | 완료 — 결과 프리뷰 가능 |
| failed | 빨강 (#ff5e66) | 실패 — 에러 메시지 표시 |
| cancelled | 회색 (dim) | 취소됨 |
| skipped | 회색 (dash) | 의존 실패로 스킵 |
