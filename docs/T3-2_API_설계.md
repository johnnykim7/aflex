# AFLIX API 설계

> 설계 버전: 3.1 | 최종 수정: 2026-04-06 | 관련 CR: CR-002

> 단계: 3. Detail Design | 경로 + 메서드 + 한줄 설명 수준으로 작성한다.

---

## 공통 사항

### API 기본 규격

- **Base URL**: `/api`
- **인증**: 없음 (MVP — 2차에서 인증 도입)
- **응답 포맷**: JSON (FastAPI 자동 직렬화)
- **에러 응답**: FastAPI 기본 HTTPException
- **파일 응답**: nginx 정적 서빙 (`/media/`)

---

## A. 비디오 관리 (v1 유지)

| 메서드 | 경로 | 설명 | 비고 |
|--------|------|------|------|
| GET | /api/videos | 전체 비디오 목록 조회 | v1 유지 |
| POST | /api/videos | 비디오 업로드 (multipart) | v1 유지, 🔒 업로드키 |

---

## B. Runway AI (v1 유지)

| 메서드 | 경로 | 설명 | 비고 |
|--------|------|------|------|
| POST | /api/runway/generate | AI 비디오 생성 요청 | v1 유지 |
| GET | /api/runway/status/{task_id} | 생성 작업 상태 폴링 | v1 유지 |
| POST | /api/runway/download/{task_id} | 완료된 비디오 다운로드 | v1 유지 |

---

## C. 편집 (v1 유지)

| 메서드 | 경로 | 설명 | 비고 |
|--------|------|------|------|
| POST | /api/edit/trim | 트리밍 | v1 유지 |
| POST | /api/edit/speed | 속도 변경 | v1 유지 |
| POST | /api/edit/filter | 필터 적용 | v1 유지 |
| POST | /api/edit/color | 색보정 | v1 유지 |
| POST | /api/edit/overlay | 텍스트 오버레이 | v1 유지 |
| POST | /api/edit/transform | 변형 | v1 유지 |
| POST | /api/edit/audio | 오디오 제어 | v1 유지 |
| POST | /api/edit/fade | 페이드 효과 | v1 유지 |
| POST | /api/edit/reverse | 역재생 | v1 유지 |
| POST | /api/edit/boomerang | 부메랑 | v1 유지 |
| POST | /api/edit/crop | 크롭 | v1 유지 |
| POST | /api/edit/resize | 리사이즈 | v1 유지 |
| POST | /api/edit/concat | 클립 결합 | v1 유지 |
| POST | /api/edit/pipeline | 다중 편집 파이프라인 | v1 유지 |
| GET | /api/edit/video-info/{filename} | 비디오 메타데이터 | v1 유지 |
| GET | /api/edit/filter-presets | 필터 프리셋 목록 | v1 유지 |
| POST | /api/edit/publish | CREATIVE 퍼블리시 | v1 유지 |
| POST | /api/edit/faceswap | Face Swap (아티스트 얼굴 합성) | v1 확장 |

---

## C-1. Face Swap / 아티스트 (v1 확장)

| 메서드 | 경로 | 설명 | 비고 |
|--------|------|------|------|
| POST | /api/edit/faceswap | Face Swap (filename, artist_id, mode, blend) | InsightFace 기반 |
| GET | /api/artists | 데모 아티스트 목록 (4인) | 라이선스 아티스트 |

---

## D. 프로젝트 (v3 신규)

| 메서드 | 경로 | 설명 |
|--------|------|------|
| POST | /api/projects | 프로젝트 생성 (title, description) → 빈 워크플로우 자동 생성 |
| GET | /api/projects | 프로젝트 목록 조회 (updated_at DESC) |
| GET | /api/projects/{id} | 프로젝트 상세 (워크플로우 + 에셋 포함) |
| PUT | /api/projects/{id} | 프로젝트 수정 (title, description) |
| DELETE | /api/projects/{id} | 프로젝트 삭제 (실행 중 Job 있으면 거부) |

---

## E. 워크플로우 (v3 신규)

| 메서드 | 경로 | 설명 |
|--------|------|------|
| GET | /api/projects/{id}/workflow | 워크플로우 JSON 조회 |
| PUT | /api/projects/{id}/workflow | 워크플로우 JSON 저장 (자동 저장 대상) |

---

## F. 작업 실행 — Job (v3 신규)

| 메서드 | 경로 | 설명 |
|--------|------|------|
| POST | /api/projects/{id}/jobs | 워크플로우 실행 → Job 생성 |
| GET | /api/jobs/{job_id} | Job 상태 조회 (노드 태스크 포함) |
| POST | /api/jobs/{job_id}/cancel | Job 취소 |
| POST | /api/jobs/{job_id}/retry | 실패 노드 재시도 |
| GET | /api/projects/{id}/jobs | 프로젝트의 Job 이력 조회 |

---

## G. 에셋 관리 (v3 신규)

| 메서드 | 경로 | 설명 |
|--------|------|------|
| GET | /api/assets | 전체 에셋 목록 (타입 필터: ?type=image) |
| GET | /api/projects/{id}/assets | 프로젝트별 에셋 목록 |
| POST | /api/assets | 에셋 업로드 (multipart: file, project_id) |
| GET | /api/assets/{asset_id} | 에셋 상세 |
| DELETE | /api/assets/{asset_id} | 에셋 삭제 |

---

## H. 모델 어댑터 (v3 신규)

| 메서드 | 경로 | 설명 |
|--------|------|------|
| GET | /api/adapters | 사용 가능한 모델 어댑터 목록 (이름, 지원 타입) |
| GET | /api/adapters/{name} | 어댑터 상세 (capabilities, 파라미터 스키마) |

> 실제 생성 요청은 Job Engine을 통해 내부 호출. 직접 호출 API 없음.

---

## I. 유틸리티 / 데모 시딩

| 메서드 | 경로 | 설명 | 비고 |
|--------|------|------|------|
| GET | /health | 헬스체크 | v1 유지 |
| POST | /api/seed/samples | 샘플 비디오 8개 시딩 | 데모용 |
| POST | /api/seed/projects | 샘플 프로젝트 3개 시딩 | 데모용 |

---

## J. 정적 파일 (nginx)

| 경로 패턴 | 설명 | 비고 |
|----------|------|------|
| /media/videos/{filename} | 비디오 파일 | v1 유지 |
| /media/thumbs/{filename} | 썸네일 이미지 | v1 유지 |
| /media/hls/{stem}/master.m3u8 | HLS 마스터 플레이리스트 | v1 유지 |
| /media/hls/{stem}/{quality}/*.ts | HLS 세그먼트 | v1 유지 |
| /media/assets/images/{filename} | 이미지 에셋 | **v3 신규** |
| /media/assets/videos/{filename} | 영상 에셋 | **v3 신규** |
| /media/assets/audio/{filename} | 오디오 에셋 | **v3 신규** |
