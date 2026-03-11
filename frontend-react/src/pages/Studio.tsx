import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Header from '../components/Header';
import {
  runwayGenerate,
  runwayStatus,
  runwayDownload,
  editTrim,
  editOverlay,
  editConcat,
  publishToCreative,
} from '../lib/api';

type Step = 'generate' | 'edit' | 'publish';

export default function Studio() {
  const navigate = useNavigate();
  const [step, setStep] = useState<Step>('generate');

  // ---- Generate state ----
  const [prompt, setPrompt] = useState('');
  const [duration, setDuration] = useState(5);
  const [ratio, setRatio] = useState('16:9');
  const [generating, setGenerating] = useState(false);
  const [genStatus, setGenStatus] = useState('');
  const [genProgress, setGenProgress] = useState(0);
  const [generatedClips, setGeneratedClips] = useState<string[]>([]);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // ---- Edit state ----
  const [selectedClip, setSelectedClip] = useState<string | null>(null);
  const [trimStart, setTrimStart] = useState(0);
  const [trimEnd, setTrimEnd] = useState(5);
  const [overlayText, setOverlayText] = useState('');
  const [overlayPosition, setOverlayPosition] = useState('bottom');
  const [overlayFontSize, setOverlayFontSize] = useState(48);
  const [editing, setEditing] = useState(false);
  const [editStatus, setEditStatus] = useState('');
  const previewRef = useRef<HTMLVideoElement>(null);

  // ---- Publish state ----
  const [publishing, setPublishing] = useState(false);
  const [publishResult, setPublishResult] = useState<string | null>(null);

  // Cleanup polling on unmount
  useEffect(() => {
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, []);

  // Auto-select first clip
  useEffect(() => {
    if (generatedClips.length > 0 && !selectedClip) {
      setSelectedClip(generatedClips[0]);
    }
  }, [generatedClips, selectedClip]);

  // Update preview video source
  useEffect(() => {
    if (previewRef.current && selectedClip) {
      previewRef.current.src = `/media/videos/${encodeURIComponent(selectedClip)}`;
      previewRef.current.load();
    }
  }, [selectedClip]);

  // ---- Generate handlers ----
  const handleGenerate = async () => {
    if (!prompt.trim()) {
      setGenStatus('프롬프트를 입력해주세요');
      return;
    }

    setGenerating(true);
    setGenStatus('Runway AI에 생성 요청 중...');
    setGenProgress(5);

    try {
      const task = await runwayGenerate({
        prompt: prompt.trim(),
        duration,
        ratio,
      });

      setGenStatus(`생성 시작됨 (Task: ${task.id})`);
      setGenProgress(10);

      // Poll for status
      pollRef.current = setInterval(async () => {
        try {
          const status = await runwayStatus(task.id);
          if (status.status === 'RUNNING' || status.status === 'THROTTLED') {
            if (status.progress) {
              const p = Math.min(90, 10 + status.progress * 80);
              setGenProgress(p);
              setGenStatus(`생성 중... ${Math.round(status.progress * 100)}%`);
            } else {
              // No progress info — increment slowly using functional update
              setGenProgress((prev) => Math.min(90, prev + 2));
              setGenStatus(status.status === 'THROTTLED' ? '대기 중 (서버 혼잡)...' : '생성 중...');
            }
          } else if (status.status === 'SUCCEEDED') {
            if (pollRef.current) clearInterval(pollRef.current);
            pollRef.current = null;
            setGenProgress(95);
            setGenStatus('생성 완료! 다운로드 중...');

            // Download the video
            const result = await runwayDownload(task.id);
            setGeneratedClips((prev) => [...prev, result.filename]);
            setGenProgress(100);
            setGenStatus(`생성 완료: ${result.filename}`);
            setGenerating(false);
          } else if (status.status === 'FAILED') {
            if (pollRef.current) clearInterval(pollRef.current);
            pollRef.current = null;
            setGenStatus(`생성 실패: ${status.failure || 'Unknown error'}`);
            setGenProgress(0);
            setGenerating(false);
          }
        } catch (err) {
          console.error('Poll error', err);
        }
      }, 3000);
    } catch (err: any) {
      setGenStatus(`오류: ${err.message}`);
      setGenProgress(0);
      setGenerating(false);
    }
  };

  // ---- Edit handlers ----
  const handleTrim = async () => {
    if (!selectedClip) return;
    setEditing(true);
    setEditStatus('트리밍 중...');
    try {
      const result = await editTrim({ filename: selectedClip, start: trimStart, end: trimEnd });
      setGeneratedClips((prev) => [...prev, result.filename]);
      setSelectedClip(result.filename);
      setEditStatus(`트리밍 완료: ${result.filename}`);
    } catch (err: any) {
      setEditStatus(`트리밍 실패: ${err.message}`);
    } finally {
      setEditing(false);
    }
  };

  const handleOverlay = async () => {
    if (!selectedClip || !overlayText.trim()) return;
    setEditing(true);
    setEditStatus('텍스트 오버레이 적용 중...');
    try {
      const result = await editOverlay({
        filename: selectedClip,
        text: overlayText.trim(),
        position: overlayPosition,
        font_size: overlayFontSize,
      });
      setGeneratedClips((prev) => [...prev, result.filename]);
      setSelectedClip(result.filename);
      setEditStatus(`오버레이 완료: ${result.filename}`);
    } catch (err: any) {
      setEditStatus(`오버레이 실패: ${err.message}`);
    } finally {
      setEditing(false);
    }
  };

  const handleConcat = async () => {
    if (generatedClips.length < 2) {
      setEditStatus('2개 이상의 클립이 필요합니다');
      return;
    }
    setEditing(true);
    setEditStatus('클립 결합 중...');
    try {
      const result = await editConcat({ filenames: generatedClips });
      setGeneratedClips((prev) => [...prev, result.filename]);
      setSelectedClip(result.filename);
      setEditStatus(`결합 완료: ${result.filename}`);
    } catch (err: any) {
      setEditStatus(`결합 실패: ${err.message}`);
    } finally {
      setEditing(false);
    }
  };

  // ---- Publish handler ----
  const handlePublish = async () => {
    if (!selectedClip) return;
    setPublishing(true);
    try {
      const video = await publishToCreative(selectedClip);
      setPublishResult(video.filename);
    } catch (err: any) {
      setPublishResult(null);
      setEditStatus(`퍼블리시 실패: ${err.message}`);
    } finally {
      setPublishing(false);
    }
  };

  const steps: { key: Step; label: string }[] = [
    { key: 'generate', label: '1. AI 생성' },
    { key: 'edit', label: '2. 에디팅' },
    { key: 'publish', label: '3. 퍼블리시' },
  ];

  const getStepClass = (s: Step) => {
    if (s === step) return 'studio-step active';
    if (
      (s === 'generate' && (step === 'edit' || step === 'publish')) ||
      (s === 'edit' && step === 'publish')
    ) return 'studio-step done';
    return 'studio-step';
  };

  return (
    <div className="studio-body">
      <Header />

      <div className="studio-container">
        {/* Step indicator */}
        <div className="studio-steps">
          {steps.map((s) => (
            <div
              key={s.key}
              className={getStepClass(s.key)}
              onClick={() => setStep(s.key)}
              style={{ cursor: 'pointer' }}
            >
              {s.label}
            </div>
          ))}
        </div>

        {/* Step 1: Generate */}
        {step === 'generate' && (
          <div>
            <div className="studio-section">
              <div className="studio-section-title">Runway AI 영상 생성</div>

              <div className="studio-field">
                <label className="studio-label">프롬프트</label>
                <textarea
                  className="studio-textarea"
                  placeholder="생성할 영상을 설명해주세요... (예: A cinematic aerial shot of ocean waves crashing on a rocky coastline at sunset)"
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  rows={3}
                />
              </div>

              <div className="studio-row" style={{ marginBottom: 16 }}>
                <div className="studio-field" style={{ marginBottom: 0 }}>
                  <label className="studio-label">길이</label>
                  <select
                    className="studio-select"
                    value={duration}
                    onChange={(e) => setDuration(Number(e.target.value))}
                  >
                    <option value={5}>5초</option>
                    <option value={10}>10초</option>
                  </select>
                </div>

                <div className="studio-field" style={{ marginBottom: 0 }}>
                  <label className="studio-label">비율</label>
                  <select
                    className="studio-select"
                    value={ratio}
                    onChange={(e) => setRatio(e.target.value)}
                  >
                    <option value="16:9">16:9 (가로)</option>
                    <option value="9:16">9:16 (세로)</option>
                    <option value="1:1">1:1 (정사각형)</option>
                  </select>
                </div>

                <div style={{ flex: 1 }} />

                <button
                  className="studio-btn primary"
                  disabled={generating || !prompt.trim()}
                  onClick={handleGenerate}
                >
                  {generating ? '생성 중...' : 'AI 영상 생성'}
                </button>
              </div>

              {genProgress > 0 && (
                <div className="studio-progress">
                  <div className="studio-progress-fill" style={{ width: `${genProgress}%` }} />
                </div>
              )}

              {genStatus && <div className="studio-status">{genStatus}</div>}
            </div>

            {/* Generated clips */}
            {generatedClips.length > 0 && (
              <div className="studio-section">
                <div className="studio-section-title">생성된 클립 ({generatedClips.length})</div>
                <div className="studio-clips">
                  {generatedClips.map((clip) => (
                    <div
                      key={clip}
                      className={`studio-clip ${selectedClip === clip ? 'selected' : ''}`}
                      onClick={() => setSelectedClip(clip)}
                    >
                      <div className="studio-clip-thumb">
                        <video
                          src={`/media/videos/${encodeURIComponent(clip)}`}
                          muted
                          preload="metadata"
                        />
                      </div>
                      <div className="studio-clip-info">{clip}</div>
                    </div>
                  ))}
                </div>

                <div style={{ marginTop: 16, display: 'flex', gap: 10 }}>
                  <button className="studio-btn primary" onClick={() => setStep('edit')}>
                    다음: 에디팅 &rarr;
                  </button>
                  <button className="studio-btn secondary" onClick={() => {
                    setStep('publish');
                  }}>
                    바로 퍼블리시 &rarr;
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Step 2: Edit */}
        {step === 'edit' && (
          <div>
            {/* Preview */}
            {selectedClip && (
              <div className="studio-section">
                <div className="studio-section-title">프리뷰: {selectedClip}</div>
                <div className="studio-preview">
                  <video ref={previewRef} controls playsInline />
                </div>
              </div>
            )}

            {/* Clips selector */}
            {generatedClips.length > 0 && (
              <div className="studio-section">
                <div className="studio-section-title">클립 선택</div>
                <div className="studio-clips">
                  {generatedClips.map((clip) => (
                    <div
                      key={clip}
                      className={`studio-clip ${selectedClip === clip ? 'selected' : ''}`}
                      onClick={() => setSelectedClip(clip)}
                    >
                      <div className="studio-clip-thumb">
                        <video
                          src={`/media/videos/${encodeURIComponent(clip)}`}
                          muted
                          preload="metadata"
                        />
                      </div>
                      <div className="studio-clip-info">{clip}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Trim */}
            <div className="studio-section">
              <div className="studio-section-title">트리밍</div>
              <div className="studio-row" style={{ marginBottom: 12 }}>
                <div className="studio-field" style={{ marginBottom: 0 }}>
                  <label className="studio-label">시작 (초)</label>
                  <input
                    className="studio-input"
                    type="number"
                    min={0}
                    step={0.1}
                    value={trimStart}
                    onChange={(e) => setTrimStart(Number(e.target.value))}
                    style={{ width: 120 }}
                  />
                </div>
                <div className="studio-field" style={{ marginBottom: 0 }}>
                  <label className="studio-label">끝 (초)</label>
                  <input
                    className="studio-input"
                    type="number"
                    min={0}
                    step={0.1}
                    value={trimEnd}
                    onChange={(e) => setTrimEnd(Number(e.target.value))}
                    style={{ width: 120 }}
                  />
                </div>
                <button
                  className="studio-btn secondary"
                  disabled={editing || !selectedClip}
                  onClick={handleTrim}
                >
                  트림 적용
                </button>
              </div>
            </div>

            {/* Text Overlay */}
            <div className="studio-section">
              <div className="studio-section-title">텍스트 오버레이</div>
              <div className="studio-field">
                <label className="studio-label">텍스트</label>
                <input
                  className="studio-input"
                  type="text"
                  placeholder="오버레이할 텍스트 입력..."
                  value={overlayText}
                  onChange={(e) => setOverlayText(e.target.value)}
                />
              </div>
              <div className="studio-row" style={{ marginBottom: 12 }}>
                <div className="studio-field" style={{ marginBottom: 0 }}>
                  <label className="studio-label">위치</label>
                  <select
                    className="studio-select"
                    value={overlayPosition}
                    onChange={(e) => setOverlayPosition(e.target.value)}
                  >
                    <option value="top">상단</option>
                    <option value="center">중앙</option>
                    <option value="bottom">하단</option>
                  </select>
                </div>
                <div className="studio-field" style={{ marginBottom: 0 }}>
                  <label className="studio-label">폰트 크기</label>
                  <input
                    className="studio-input"
                    type="number"
                    min={12}
                    max={120}
                    value={overlayFontSize}
                    onChange={(e) => setOverlayFontSize(Number(e.target.value))}
                    style={{ width: 100 }}
                  />
                </div>
                <button
                  className="studio-btn secondary"
                  disabled={editing || !selectedClip || !overlayText.trim()}
                  onClick={handleOverlay}
                >
                  오버레이 적용
                </button>
              </div>
            </div>

            {/* Concat */}
            {generatedClips.length >= 2 && (
              <div className="studio-section">
                <div className="studio-section-title">클립 결합</div>
                <p style={{ color: 'var(--muted)', fontSize: 13, marginBottom: 12 }}>
                  위 클립 {generatedClips.length}개를 순서대로 하나로 결합합니다.
                </p>
                <button
                  className="studio-btn secondary"
                  disabled={editing}
                  onClick={handleConcat}
                >
                  모두 결합
                </button>
              </div>
            )}

            {editStatus && (
              <div className="studio-status" style={{ padding: '0 4px' }}>{editStatus}</div>
            )}

            <div style={{ marginTop: 16, display: 'flex', gap: 10 }}>
              <button className="studio-btn secondary" onClick={() => setStep('generate')}>
                &larr; 생성으로
              </button>
              <button
                className="studio-btn primary"
                disabled={!selectedClip}
                onClick={() => setStep('publish')}
              >
                다음: 퍼블리시 &rarr;
              </button>
            </div>
          </div>
        )}

        {/* Step 3: Publish */}
        {step === 'publish' && (
          <div>
            <div className="studio-section">
              <div className="studio-section-title">CREATIVE 메뉴에 퍼블리시</div>

              {selectedClip ? (
                <>
                  <div className="studio-preview">
                    <video
                      src={`/media/videos/${encodeURIComponent(selectedClip)}`}
                      controls
                      playsInline
                    />
                  </div>
                  <div style={{ marginTop: 8, fontSize: 14, color: 'var(--muted)' }}>
                    선택된 클립: <strong style={{ color: '#fff' }}>{selectedClip}</strong>
                  </div>

                  {publishResult ? (
                    <div style={{ marginTop: 20 }}>
                      <div style={{
                        padding: '16px 20px',
                        background: 'rgba(34, 197, 94, 0.1)',
                        border: '1px solid rgba(34, 197, 94, 0.3)',
                        borderRadius: 12,
                        marginBottom: 16,
                      }}>
                        <div style={{ fontSize: 16, fontWeight: 800, color: '#22c55e', marginBottom: 6 }}>
                          퍼블리시 완료!
                        </div>
                        <div style={{ color: 'var(--muted)', fontSize: 14 }}>
                          "{publishResult}" 가 CREATIVE 카테고리에 업로드되었습니다.
                          HLS 변환이 진행 중이며, 곧 시청할 수 있습니다.
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: 10 }}>
                        <button
                          className="studio-btn primary"
                          onClick={() => navigate('/browse?category=creative')}
                        >
                          CREATIVE 보러가기
                        </button>
                        <button
                          className="studio-btn secondary"
                          onClick={() => {
                            setStep('generate');
                            setGeneratedClips([]);
                            setSelectedClip(null);
                            setPrompt('');
                            setGenStatus('');
                            setGenProgress(0);
                            setEditStatus('');
                            setPublishResult(null);
                          }}
                        >
                          새 영상 만들기
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div style={{ marginTop: 16, display: 'flex', gap: 10 }}>
                      <button
                        className="studio-btn success"
                        disabled={publishing}
                        onClick={handlePublish}
                      >
                        {publishing ? '퍼블리시 중...' : 'CREATIVE에 퍼블리시'}
                      </button>
                      <button className="studio-btn secondary" onClick={() => setStep('edit')}>
                        &larr; 에디팅으로
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <div style={{ color: 'var(--muted2)', padding: '20px 0' }}>
                  퍼블리시할 클립이 없습니다. 먼저 영상을 생성해주세요.
                  <div style={{ marginTop: 12 }}>
                    <button className="studio-btn secondary" onClick={() => setStep('generate')}>
                      &larr; 생성으로
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
