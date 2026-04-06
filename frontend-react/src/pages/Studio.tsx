import { useState, useRef, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import Header from '../components/Header';
import {
  runwayGenerate,
  runwayStatus,
  runwayDownload,
  editTrim,
  editOverlay,
  editConcat,
  editSpeed,
  editColor,
  editFilter,
  editFade,
  editTransform,
  editAudio,
  editReverse,
  editBoomerang,
  getVideoInfo,
  publishToCreative,
  faceSwap,
  fetchArtists,
  fetchVideos,
  type VideoInfo,
  type DemoArtist,
} from '../lib/api';
import { type Video } from '../lib/utils';

type Step = 'generate' | 'faceswap' | 'edit' | 'publish';
type EditTab = 'trim' | 'speed' | 'filters' | 'color' | 'text' | 'transform' | 'audio' | 'effects' | 'concat';

interface EditHistoryEntry {
  filename: string;
  label: string;
}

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

  // ---- Existing videos ----
  const [existingVideos, setExistingVideos] = useState<Video[]>([]);
  const [showExisting, setShowExisting] = useState(false);

  // ---- Edit state ----
  const [selectedClip, setSelectedClip] = useState<string | null>(null);
  const [editTab, setEditTab] = useState<EditTab>('trim');
  const [editing, setEditing] = useState(false);
  const [editStatus, setEditStatus] = useState('');
  const [editHistory, setEditHistory] = useState<EditHistoryEntry[]>([]);
  const [videoInfo, setVideoInfo] = useState<VideoInfo | null>(null);
  const previewRef = useRef<HTMLVideoElement>(null);

  // Trim
  const [trimStart, setTrimStart] = useState(0);
  const [trimEnd, setTrimEnd] = useState(5);

  // Speed
  const [speed, setSpeed] = useState(1.0);

  // Color
  const [brightness, setBrightness] = useState(0.0);
  const [contrast, setContrast] = useState(1.0);
  const [saturation, setSaturation] = useState(1.0);
  const [gamma, setGamma] = useState(1.0);
  const [temperature, setTemperature] = useState(0.0);

  // Filters
  const [selectedFilter, setSelectedFilter] = useState('');

  // Text overlay
  const [overlayText, setOverlayText] = useState('');
  const [overlayPosition, setOverlayPosition] = useState('bottom');
  const [overlayFontSize, setOverlayFontSize] = useState(48);
  const [overlayColor, setOverlayColor] = useState('white');
  const [overlayBgOpacity, setOverlayBgOpacity] = useState(0.5);
  const [overlayAnimation, setOverlayAnimation] = useState('none');
  const [overlayStart, setOverlayStart] = useState<string>('');
  const [overlayEnd, setOverlayEnd] = useState<string>('');

  // Transform
  const [rotate, setRotate] = useState(0);
  const [flipH, setFlipH] = useState(false);
  const [flipV, setFlipV] = useState(false);

  // Audio
  const [volume, setVolume] = useState(1.0);
  const [audioMute, setAudioMute] = useState(false);
  const [audioFadeIn, setAudioFadeIn] = useState(0);
  const [audioFadeOut, setAudioFadeOut] = useState(0);

  // Fade
  const [fadeIn, setFadeIn] = useState(0);
  const [fadeOut, setFadeOut] = useState(0);

  // Concat
  const [concatTransition, setConcatTransition] = useState('none');

  // ---- Face Swap state ----
  const [artists, setArtists] = useState<DemoArtist[]>([]);
  const [selectedArtist, setSelectedArtist] = useState<string>('artist_01');
  const [swapMode, setSwapMode] = useState<string>('full');
  const [swapBlend, setSwapBlend] = useState(0.85);
  const [swapping, setSwapping] = useState(false);
  const [swapStatus, setSwapStatus] = useState('');
  const [swapProgress, setSwapProgress] = useState(0);

  // ---- Publish state ----
  const [publishing, setPublishing] = useState(false);
  const [publishResult, setPublishResult] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, []);

  useEffect(() => {
    fetchArtists().then(setArtists).catch(() => {});
    fetchVideos().then(setExistingVideos).catch(() => {});
  }, []);

  useEffect(() => {
    if (generatedClips.length > 0 && !selectedClip) {
      setSelectedClip(generatedClips[0]);
    }
  }, [generatedClips, selectedClip]);

  useEffect(() => {
    if (previewRef.current && selectedClip) {
      previewRef.current.src = `/media/videos/${encodeURIComponent(selectedClip)}`;
      previewRef.current.load();
    }
    if (selectedClip) {
      getVideoInfo(selectedClip).then(setVideoInfo).catch(() => setVideoInfo(null));
    }
  }, [selectedClip]);

  useEffect(() => {
    if (videoInfo) {
      setTrimEnd(Math.round(videoInfo.duration * 10) / 10);
    }
  }, [videoInfo]);

  const applyEdit = useCallback(async (
    label: string,
    fn: () => Promise<{ filename: string }>,
  ) => {
    if (!selectedClip) return;
    setEditing(true);
    setEditStatus(`${label} 적용 중...`);
    try {
      const result = await fn();
      setGeneratedClips((prev) => [...prev, result.filename]);
      setSelectedClip(result.filename);
      setEditHistory((prev) => [...prev, { filename: result.filename, label }]);
      setEditStatus(`${label} 완료: ${result.filename}`);
    } catch (err: any) {
      setEditStatus(`${label} 실패: ${err.message}`);
    } finally {
      setEditing(false);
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
      const task = await runwayGenerate({ prompt: prompt.trim(), duration, ratio });

      setGenStatus(`생성 시작됨 (Task: ${task.id})`);
      setGenProgress(10);

      pollRef.current = setInterval(async () => {
        try {
          const status = await runwayStatus(task.id);
          if (status.status === 'RUNNING' || status.status === 'THROTTLED') {
            if (status.progress) {
              setGenProgress(Math.min(90, 10 + status.progress * 80));
              setGenStatus(`생성 중... ${Math.round(status.progress * 100)}%`);
            } else {
              setGenProgress((prev) => Math.min(90, prev + 2));
              setGenStatus(status.status === 'THROTTLED' ? '대기 중 (서버 혼잡)...' : '생성 중...');
            }
          } else if (status.status === 'SUCCEEDED') {
            if (pollRef.current) clearInterval(pollRef.current);
            pollRef.current = null;
            setGenProgress(95);
            setGenStatus('생성 완료! 다운로드 중...');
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
  const handleTrim = () => applyEdit('트리밍', () =>
    editTrim({ filename: selectedClip!, start: trimStart, end: trimEnd })
  );
  const handleSpeed = () => applyEdit(`속도 ${speed}x`, () =>
    editSpeed({ filename: selectedClip!, speed })
  );
  const handleColor = () => applyEdit('색보정', () =>
    editColor({ filename: selectedClip!, brightness, contrast, saturation, gamma, temperature })
  );
  const handleFilter = () => applyEdit(`필터: ${selectedFilter}`, () =>
    editFilter({ filename: selectedClip!, preset: selectedFilter })
  );
  const handleOverlay = () => applyEdit('텍스트 오버레이', () =>
    editOverlay({
      filename: selectedClip!,
      text: overlayText.trim(),
      position: overlayPosition,
      font_size: overlayFontSize,
      color: overlayColor,
      start: overlayStart ? Number(overlayStart) : undefined,
      end: overlayEnd ? Number(overlayEnd) : undefined,
    })
  );
  const handleTransform = () => applyEdit('변형', () =>
    editTransform({ filename: selectedClip!, rotate, flip_h: flipH, flip_v: flipV })
  );
  const handleAudio = () => {
    if (audioMute) {
      return applyEdit('음소거', () => editAudio({ filename: selectedClip!, mute: true }));
    }
    return applyEdit('오디오 조정', () =>
      editAudio({ filename: selectedClip!, volume, fade_in: audioFadeIn, fade_out: audioFadeOut })
    );
  };
  const handleFade = () => applyEdit('페이드 효과', () =>
    editFade({ filename: selectedClip!, fade_in: fadeIn, fade_out: fadeOut })
  );
  const handleReverse = () => applyEdit('역재생', () => editReverse({ filename: selectedClip! }));
  const handleBoomerang = () => applyEdit('부메랑', () => editBoomerang({ filename: selectedClip! }));
  const handleConcat = () => {
    if (generatedClips.length < 2) { setEditStatus('2개 이상의 클립이 필요합니다'); return; }
    applyEdit('클립 결합', () => editConcat({ filenames: generatedClips }));
  };

  const handleUndo = () => {
    if (editHistory.length === 0) return;
    const prev = editHistory[editHistory.length - 1];
    setEditHistory((h) => h.slice(0, -1));
    const prevClipIndex = generatedClips.indexOf(prev.filename);
    if (prevClipIndex > 0) setSelectedClip(generatedClips[prevClipIndex - 1]);
    setEditStatus('편집 실행 취소');
  };

  const handleFaceSwap = async () => {
    if (!selectedClip) return;
    setSwapping(true);
    setSwapStatus('얼굴 분석 중...');
    setSwapProgress(10);

    // Simulate processing stages for demo effect
    const stages = [
      { msg: '얼굴 랜드마크 검출 중...', pct: 25 },
      { msg: '아티스트 얼굴 매핑 중...', pct: 50 },
      { msg: 'Face Swap 블렌딩 적용 중...', pct: 75 },
    ];

    for (const stage of stages) {
      await new Promise((r) => setTimeout(r, 800));
      setSwapStatus(stage.msg);
      setSwapProgress(stage.pct);
    }

    try {
      const result = await faceSwap({
        filename: selectedClip,
        artist_id: selectedArtist,
        mode: swapMode,
        blend: swapBlend,
      });
      setSwapProgress(100);
      setSwapStatus(`Face Swap 완료: ${result.artist_name} (${result.mode})`);
      setGeneratedClips((prev) => [...prev, result.filename]);
      setSelectedClip(result.filename);
    } catch (err: any) {
      setSwapStatus(`Face Swap 실패: ${err.message}`);
      setSwapProgress(0);
    } finally {
      setSwapping(false);
    }
  };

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
    { key: 'faceswap', label: '2. 딥페이크' },
    { key: 'edit', label: '3. 에디팅' },
    { key: 'publish', label: '4. 퍼블리시' },
  ];

  const editTabs: { key: EditTab; label: string; icon: string }[] = [
    { key: 'trim', label: '트리밍', icon: '✂' },
    { key: 'speed', label: '속도', icon: '⏱' },
    { key: 'filters', label: '필터', icon: '🎨' },
    { key: 'color', label: '색보정', icon: '☀' },
    { key: 'text', label: '텍스트', icon: 'T' },
    { key: 'transform', label: '변형', icon: '⟲' },
    { key: 'audio', label: '오디오', icon: '♪' },
    { key: 'effects', label: '효과', icon: '✦' },
    { key: 'concat', label: '결합', icon: '⊞' },
  ];

  const filterPresets: { key: string; label: string; color: string }[] = [
    { key: 'cinematic', label: '시네마틱', color: '#e8a87c' },
    { key: 'noir', label: '느와르', color: '#888' },
    { key: 'vintage', label: '빈티지', color: '#d4a574' },
    { key: 'sepia', label: '세피아', color: '#c4956a' },
    { key: 'warm', label: '따뜻한', color: '#ff9966' },
    { key: 'cool', label: '차가운', color: '#66b3ff' },
    { key: 'grayscale', label: '흑백', color: '#999' },
    { key: 'dreamy', label: '몽환적', color: '#d4a5ff' },
    { key: 'high-contrast', label: '고대비', color: '#fff' },
    { key: 'faded', label: '바랜 필름', color: '#c8b8a0' },
    { key: 'negative', label: '네거티브', color: '#ff6b6b' },
    { key: 'sharpen', label: '선명하게', color: '#00cc99' },
    { key: 'blur', label: '블러', color: '#99bbdd' },
    { key: 'vignette', label: '비네팅', color: '#7a5c5c' },
  ];

  const stepOrder: Step[] = ['generate', 'faceswap', 'edit', 'publish'];
  const getStepClass = (s: Step) => {
    if (s === step) return 'studio-step active';
    if (stepOrder.indexOf(s) < stepOrder.indexOf(step)) return 'studio-step done';
    return 'studio-step';
  };

  const renderSlider = (
    label: string, value: number, onChange: (v: number) => void,
    min: number, max: number, stepVal: number, unit = '', displayVal?: string,
  ) => (
    <div className="edit-slider-group">
      <div className="edit-slider-header">
        <span className="edit-slider-label">{label}</span>
        <span className="edit-slider-value">{displayVal ?? value.toFixed(stepVal < 1 ? 1 : 0)}{unit}</span>
      </div>
      <input type="range" className="edit-slider" min={min} max={max} step={stepVal} value={value}
        onChange={(e) => onChange(Number(e.target.value))} />
    </div>
  );

  return (
    <div className="studio-body">
      <Header />
      <div className="studio-container">
        <div className="studio-steps">
          {steps.map((s) => (
            <div key={s.key} className={getStepClass(s.key)} onClick={() => setStep(s.key)} style={{ cursor: 'pointer' }}>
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
                <textarea className="studio-textarea"
                  placeholder="생성할 영상을 설명해주세요... (예: A cinematic aerial shot of ocean waves crashing on a rocky coastline at sunset)"
                  value={prompt} onChange={(e) => setPrompt(e.target.value)} rows={3} />
              </div>
              <div className="studio-row" style={{ marginBottom: 16 }}>
                <div className="studio-field" style={{ marginBottom: 0 }}>
                  <label className="studio-label">길이</label>
                  <select className="studio-select" value={duration} onChange={(e) => setDuration(Number(e.target.value))}>
                    <option value={5}>5초</option>
                    <option value={10}>10초</option>
                  </select>
                </div>
                <div className="studio-field" style={{ marginBottom: 0 }}>
                  <label className="studio-label">비율</label>
                  <select className="studio-select" value={ratio} onChange={(e) => setRatio(e.target.value)}>
                    <option value="16:9">16:9 (가로)</option>
                    <option value="9:16">9:16 (세로)</option>
                    <option value="1:1">1:1 (정사각형)</option>
                  </select>
                </div>
                <div style={{ flex: 1 }} />
                <button className="studio-btn primary" disabled={generating || !prompt.trim()} onClick={handleGenerate}>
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

            {/* Load existing videos */}
            <div className="studio-section">
              <div
                className="studio-section-title"
                style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8 }}
                onClick={() => setShowExisting(!showExisting)}
              >
                <span style={{ fontSize: 12, transition: 'transform 0.2s', transform: showExisting ? 'rotate(90deg)' : 'rotate(0)' }}>&#9654;</span>
                기존 영상 불러오기 ({existingVideos.length})
              </div>
              {showExisting && (
                <div className="studio-clips" style={{ marginTop: 12 }}>
                  {existingVideos.length === 0 && (
                    <div style={{ color: 'var(--muted2)', fontSize: 14 }}>업로드된 영상이 없습니다.</div>
                  )}
                  {existingVideos.map((v) => (
                    <div
                      key={v.id}
                      className={`studio-clip ${generatedClips.includes(v.filename) ? 'selected' : ''}`}
                      onClick={() => {
                        if (!generatedClips.includes(v.filename)) {
                          setGeneratedClips((prev) => [...prev, v.filename]);
                        }
                        setSelectedClip(v.filename);
                      }}
                    >
                      <div className="studio-clip-thumb">
                        <video src={`/media/videos/${encodeURIComponent(v.filename)}`} muted preload="metadata" />
                      </div>
                      <div className="studio-clip-info">{v.filename}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {generatedClips.length > 0 && (
              <div className="studio-section">
                <div className="studio-section-title">생성된 클립 ({generatedClips.length})</div>
                <div className="studio-clips">
                  {generatedClips.map((clip) => (
                    <div key={clip} className={`studio-clip ${selectedClip === clip ? 'selected' : ''}`}
                      onClick={() => setSelectedClip(clip)}>
                      <div className="studio-clip-thumb">
                        <video src={`/media/videos/${encodeURIComponent(clip)}`} muted preload="metadata" />
                      </div>
                      <div className="studio-clip-info">{clip}</div>
                    </div>
                  ))}
                </div>
                <div style={{ marginTop: 16, display: 'flex', gap: 10 }}>
                  <button className="studio-btn primary" onClick={() => setStep('faceswap')}>다음: 딥페이크 &rarr;</button>
                  <button className="studio-btn secondary" onClick={() => setStep('edit')}>에디팅으로 건너뛰기 &rarr;</button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Step 2: Face Swap (Deepfake) */}
        {step === 'faceswap' && (
          <div>
            <div className="studio-section">
              <div className="studio-section-title">AI Face Swap (딥페이크)</div>
              <p style={{ color: 'var(--muted2)', fontSize: 14, marginBottom: 16 }}>
                AI 생성 연예인 이미지를 영상의 얼굴에 합성합니다. 아티스트를 선택하고 모드를 설정하세요.
              </p>

              {/* Preview */}
              {selectedClip ? (
                <div className="studio-preview" style={{ marginBottom: 20 }}>
                  <video key={`faceswap-${selectedClip}`} src={`/media/videos/${encodeURIComponent(selectedClip)}`} controls playsInline autoPlay />
                </div>
              ) : (
                <div style={{ color: 'var(--muted2)', padding: '20px 0' }}>
                  먼저 영상을 생성해주세요.
                  <div style={{ marginTop: 12 }}>
                    <button className="studio-btn secondary" onClick={() => setStep('generate')}>&larr; 생성으로</button>
                  </div>
                </div>
              )}

              {selectedClip && (
                <>
                  {/* Artist Selection */}
                  <div className="studio-field">
                    <label className="studio-label">아티스트 선택</label>
                    <div className="faceswap-artist-grid">
                      {artists.map((artist) => (
                        <div
                          key={artist.id}
                          className={`faceswap-artist-card ${selectedArtist === artist.id ? 'selected' : ''}`}
                          onClick={() => setSelectedArtist(artist.id)}
                        >
                          {artist.image ? (
                            <img
                              className="faceswap-artist-avatar"
                              src={artist.image}
                              alt={artist.name}
                              onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                            />
                          ) : (
                            <div className="faceswap-artist-avatar">
                              {artist.name.charAt(0)}
                            </div>
                          )}
                          <div className="faceswap-artist-info">
                            <div className="faceswap-artist-name">{artist.name}</div>
                            <div className="faceswap-artist-style">{artist.style} · {artist.gender === 'F' ? 'Female' : 'Male'}</div>
                          </div>
                          {selectedArtist === artist.id && (
                            <div className="faceswap-artist-check">✓</div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Mode Selection */}
                  <div className="studio-row" style={{ gap: 16, marginBottom: 16 }}>
                    <div className="studio-field" style={{ marginBottom: 0 }}>
                      <label className="studio-label">모드</label>
                      <select className="studio-select" value={swapMode} onChange={(e) => setSwapMode(e.target.value)}>
                        <option value="full">Full Face Swap (전체 교체)</option>
                        <option value="expression">Expression Transfer (표정 전이)</option>
                        <option value="lip_sync">Lip Sync (립싱크)</option>
                      </select>
                    </div>
                    <div className="studio-field" style={{ marginBottom: 0, flex: 1 }}>
                      <label className="studio-label">블렌딩 강도: {swapBlend.toFixed(2)}</label>
                      <input type="range" className="edit-slider" min={0.3} max={1.0} step={0.05}
                        value={swapBlend} onChange={(e) => setSwapBlend(Number(e.target.value))} />
                    </div>
                  </div>

                  {/* Apply button */}
                  <button className="studio-btn primary" disabled={swapping} onClick={handleFaceSwap}
                    style={{ width: '100%', padding: '12px', fontSize: 15 }}>
                    {swapping ? 'Face Swap 처리 중...' : `${artists.find(a => a.id === selectedArtist)?.name || ''} 얼굴 적용`}
                  </button>

                  {/* Progress */}
                  {swapProgress > 0 && (
                    <div className="studio-progress" style={{ marginTop: 12 }}>
                      <div className="studio-progress-fill" style={{ width: `${swapProgress}%` }} />
                    </div>
                  )}
                  {swapStatus && <div className="studio-status" style={{ marginTop: 8 }}>{swapStatus}</div>}

                  {/* Navigation */}
                  <div style={{ marginTop: 20, display: 'flex', gap: 10 }}>
                    <button className="studio-btn secondary" onClick={() => setStep('generate')}>&larr; 생성으로</button>
                    <button className="studio-btn primary" onClick={() => setStep('edit')}>다음: 에디팅 &rarr;</button>
                    <button className="studio-btn secondary" onClick={() => setStep('edit')}>딥페이크 건너뛰기</button>
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {/* Step 3: Advanced Edit */}
        {step === 'edit' && (
          <div className="edit-workspace">
            <div className="edit-top">
              <div className="edit-preview-area">
                {selectedClip ? (
                  <>
                    <div className="studio-preview"><video ref={previewRef} controls playsInline /></div>
                    {videoInfo && (
                      <div className="edit-video-meta">
                        <span>{videoInfo.width}x{videoInfo.height}</span>
                        <span>{videoInfo.fps}fps</span>
                        <span>{videoInfo.duration.toFixed(1)}s</span>
                        <span>{videoInfo.codec.toUpperCase()}</span>
                        <span>{(videoInfo.size / 1024 / 1024).toFixed(1)}MB</span>
                        {videoInfo.has_audio && <span>오디오 있음</span>}
                      </div>
                    )}
                  </>
                ) : (
                  <div className="edit-no-clip">클립을 선택해주세요</div>
                )}
              </div>
              <div className="edit-clip-bin">
                <div className="edit-clip-bin-title">클립 목록 ({generatedClips.length})</div>
                <div className="edit-clip-list">
                  {generatedClips.map((clip) => (
                    <div key={clip} className={`edit-clip-item ${selectedClip === clip ? 'active' : ''}`}
                      onClick={() => setSelectedClip(clip)}>
                      <video src={`/media/videos/${encodeURIComponent(clip)}`} muted preload="metadata" />
                      <span className="edit-clip-name">{clip}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {editHistory.length > 0 && (
              <div className="edit-history-bar">
                <div className="edit-history-label">편집 이력:</div>
                <div className="edit-history-items">
                  {editHistory.map((h, i) => (<span key={i} className="edit-history-chip">{h.label}</span>))}
                </div>
                <button className="edit-undo-btn" onClick={handleUndo} disabled={editing}>되돌리기</button>
              </div>
            )}

            <div className="edit-tabs">
              {editTabs.map((t) => (
                <button key={t.key} className={`edit-tab ${editTab === t.key ? 'active' : ''}`}
                  onClick={() => setEditTab(t.key)}>
                  <span className="edit-tab-icon">{t.icon}</span>
                  <span className="edit-tab-label">{t.label}</span>
                </button>
              ))}
            </div>

            <div className="edit-panel">
              {editTab === 'trim' && (
                <div className="edit-panel-content">
                  <div className="edit-panel-title">트리밍</div>
                  <p className="edit-panel-desc">영상의 시작과 끝 지점을 설정하여 원하는 구간만 잘라냅니다.</p>
                  <div className="edit-trim-visual">
                    <div className="edit-trim-track">
                      <div className="edit-trim-selected" style={{
                        left: videoInfo ? `${(trimStart / videoInfo.duration) * 100}%` : '0%',
                        width: videoInfo ? `${((trimEnd - trimStart) / videoInfo.duration) * 100}%` : '100%',
                      }} />
                    </div>
                    <div className="edit-trim-times">
                      <span>{trimStart.toFixed(1)}s</span>
                      <span className="edit-trim-duration">{(trimEnd - trimStart).toFixed(1)}s 선택됨</span>
                      <span>{trimEnd.toFixed(1)}s</span>
                    </div>
                  </div>
                  {renderSlider('시작', trimStart, setTrimStart, 0, videoInfo?.duration || 10, 0.1, 's')}
                  {renderSlider('끝', trimEnd, setTrimEnd, 0, videoInfo?.duration || 10, 0.1, 's')}
                  <button className="studio-btn primary edit-apply-btn" disabled={editing || !selectedClip} onClick={handleTrim}>
                    {editing ? '처리 중...' : '트림 적용'}
                  </button>
                </div>
              )}

              {editTab === 'speed' && (
                <div className="edit-panel-content">
                  <div className="edit-panel-title">속도 조절</div>
                  <p className="edit-panel-desc">슬로모션부터 고속 재생까지, 영상의 재생 속도를 변경합니다.</p>
                  <div className="edit-speed-presets">
                    {[0.25, 0.5, 0.75, 1.0, 1.5, 2.0, 3.0, 4.0].map((s) => (
                      <button key={s} className={`edit-speed-chip ${speed === s ? 'active' : ''}`}
                        onClick={() => setSpeed(s)}>{s}x</button>
                    ))}
                  </div>
                  {renderSlider('속도', speed, setSpeed, 0.25, 4.0, 0.25, 'x')}
                  <div className="edit-speed-info">
                    {speed < 1 && <span className="edit-info-badge slow">슬로모션</span>}
                    {speed === 1 && <span className="edit-info-badge normal">원본 속도</span>}
                    {speed > 1 && <span className="edit-info-badge fast">고속 재생</span>}
                    {videoInfo && <span className="edit-info-text">결과: {(videoInfo.duration / speed).toFixed(1)}s (원본 {videoInfo.duration.toFixed(1)}s)</span>}
                  </div>
                  <button className="studio-btn primary edit-apply-btn" disabled={editing || !selectedClip || speed === 1} onClick={handleSpeed}>
                    {editing ? '처리 중...' : `${speed}x 속도 적용`}
                  </button>
                </div>
              )}

              {editTab === 'filters' && (
                <div className="edit-panel-content">
                  <div className="edit-panel-title">필터 프리셋</div>
                  <p className="edit-panel-desc">전문가 수준의 색감 프리셋을 한 번의 클릭으로 적용합니다.</p>
                  <div className="edit-filter-grid">
                    {filterPresets.map((f) => (
                      <button key={f.key} className={`edit-filter-card ${selectedFilter === f.key ? 'active' : ''}`}
                        onClick={() => setSelectedFilter(f.key)}>
                        <div className="edit-filter-preview" style={{ background: `linear-gradient(135deg, ${f.color}, ${f.color}88)` }} />
                        <span className="edit-filter-name">{f.label}</span>
                      </button>
                    ))}
                  </div>
                  <button className="studio-btn primary edit-apply-btn" disabled={editing || !selectedClip || !selectedFilter} onClick={handleFilter}>
                    {editing ? '처리 중...' : `${selectedFilter ? filterPresets.find(f => f.key === selectedFilter)?.label : ''} 필터 적용`}
                  </button>
                </div>
              )}

              {editTab === 'color' && (
                <div className="edit-panel-content">
                  <div className="edit-panel-title">색보정</div>
                  <p className="edit-panel-desc">밝기, 대비, 채도, 감마, 색온도를 세밀하게 조정합니다.</p>
                  {renderSlider('밝기', brightness, setBrightness, -1, 1, 0.05)}
                  {renderSlider('대비', contrast, setContrast, 0.5, 2.0, 0.05, 'x')}
                  {renderSlider('채도', saturation, setSaturation, 0, 3.0, 0.05, 'x')}
                  {renderSlider('감마', gamma, setGamma, 0.3, 3.0, 0.05)}
                  {renderSlider('색온도', temperature, setTemperature, -1, 1, 0.05, '',
                    temperature > 0 ? `+${temperature.toFixed(2)} (따뜻)` : temperature < 0 ? `${temperature.toFixed(2)} (차가운)` : '0 (중립)')}
                  <div className="edit-color-reset">
                    <button className="studio-btn secondary"
                      onClick={() => { setBrightness(0); setContrast(1); setSaturation(1); setGamma(1); setTemperature(0); }}>
                      초기화
                    </button>
                  </div>
                  <button className="studio-btn primary edit-apply-btn"
                    disabled={editing || !selectedClip || (brightness === 0 && contrast === 1 && saturation === 1 && gamma === 1 && temperature === 0)}
                    onClick={handleColor}>
                    {editing ? '처리 중...' : '색보정 적용'}
                  </button>
                </div>
              )}

              {editTab === 'text' && (
                <div className="edit-panel-content">
                  <div className="edit-panel-title">텍스트 오버레이</div>
                  <p className="edit-panel-desc">영상에 텍스트를 추가합니다. 위치, 크기, 색상, 애니메이션을 설정할 수 있습니다.</p>
                  <div className="studio-field">
                    <label className="studio-label">텍스트</label>
                    <input className="studio-input" type="text" placeholder="표시할 텍스트를 입력하세요..."
                      value={overlayText} onChange={(e) => setOverlayText(e.target.value)} />
                  </div>
                  <div className="studio-row" style={{ gap: 12, flexWrap: 'wrap' }}>
                    <div className="studio-field" style={{ marginBottom: 0 }}>
                      <label className="studio-label">위치</label>
                      <select className="studio-select" value={overlayPosition} onChange={(e) => setOverlayPosition(e.target.value)}>
                        <option value="top">상단 중앙</option><option value="center">화면 중앙</option><option value="bottom">하단 중앙</option>
                        <option value="top-left">좌상단</option><option value="top-right">우상단</option>
                        <option value="bottom-left">좌하단</option><option value="bottom-right">우하단</option>
                      </select>
                    </div>
                    <div className="studio-field" style={{ marginBottom: 0 }}>
                      <label className="studio-label">크기</label>
                      <select className="studio-select" value={overlayFontSize} onChange={(e) => setOverlayFontSize(Number(e.target.value))}>
                        <option value={24}>Small (24px)</option><option value={36}>Medium (36px)</option>
                        <option value={48}>Large (48px)</option><option value={64}>XL (64px)</option><option value={96}>XXL (96px)</option>
                      </select>
                    </div>
                    <div className="studio-field" style={{ marginBottom: 0 }}>
                      <label className="studio-label">색상</label>
                      <select className="studio-select" value={overlayColor} onChange={(e) => setOverlayColor(e.target.value)}>
                        <option value="white">흰색</option><option value="yellow">노란색</option><option value="red">빨간색</option>
                        <option value="cyan">시안</option><option value="lime">라임</option><option value="orange">주황색</option>
                      </select>
                    </div>
                    <div className="studio-field" style={{ marginBottom: 0 }}>
                      <label className="studio-label">애니메이션</label>
                      <select className="studio-select" value={overlayAnimation} onChange={(e) => setOverlayAnimation(e.target.value)}>
                        <option value="none">없음</option><option value="fade">페이드 인</option><option value="slide-up">슬라이드 업</option>
                      </select>
                    </div>
                  </div>
                  {renderSlider('배경 투명도', overlayBgOpacity, setOverlayBgOpacity, 0, 1, 0.1)}
                  <div className="studio-row" style={{ gap: 12, marginTop: 8 }}>
                    <div className="studio-field" style={{ marginBottom: 0 }}>
                      <label className="studio-label">시작 시간 (초, 비워두면 전체)</label>
                      <input className="studio-input" type="number" placeholder="0.0" value={overlayStart}
                        onChange={(e) => setOverlayStart(e.target.value)} style={{ width: 120 }} />
                    </div>
                    <div className="studio-field" style={{ marginBottom: 0 }}>
                      <label className="studio-label">끝 시간 (초)</label>
                      <input className="studio-input" type="number" placeholder="끝까지" value={overlayEnd}
                        onChange={(e) => setOverlayEnd(e.target.value)} style={{ width: 120 }} />
                    </div>
                  </div>
                  <button className="studio-btn primary edit-apply-btn" disabled={editing || !selectedClip || !overlayText.trim()} onClick={handleOverlay}>
                    {editing ? '처리 중...' : '텍스트 적용'}
                  </button>
                </div>
              )}

              {editTab === 'transform' && (
                <div className="edit-panel-content">
                  <div className="edit-panel-title">변형 (회전 / 뒤집기)</div>
                  <p className="edit-panel-desc">영상을 회전하거나 좌우/상하로 뒤집습니다.</p>
                  <div className="edit-transform-options">
                    <div className="edit-transform-group">
                      <div className="studio-label" style={{ marginBottom: 8 }}>회전</div>
                      <div className="edit-transform-chips">
                        {[{ value: 0, label: '0°' }, { value: 90, label: '90°' }, { value: 180, label: '180°' }, { value: 270, label: '270°' }].map((r) => (
                          <button key={r.value} className={`edit-speed-chip ${rotate === r.value ? 'active' : ''}`}
                            onClick={() => setRotate(r.value)}>{r.label}</button>
                        ))}
                      </div>
                    </div>
                    <div className="edit-transform-group">
                      <div className="studio-label" style={{ marginBottom: 8 }}>뒤집기</div>
                      <div className="edit-transform-chips">
                        <button className={`edit-speed-chip ${flipH ? 'active' : ''}`} onClick={() => setFlipH(!flipH)}>좌우 뒤집기</button>
                        <button className={`edit-speed-chip ${flipV ? 'active' : ''}`} onClick={() => setFlipV(!flipV)}>상하 뒤집기</button>
                      </div>
                    </div>
                  </div>
                  <button className="studio-btn primary edit-apply-btn" disabled={editing || !selectedClip || (rotate === 0 && !flipH && !flipV)} onClick={handleTransform}>
                    {editing ? '처리 중...' : '변형 적용'}
                  </button>
                </div>
              )}

              {editTab === 'audio' && (
                <div className="edit-panel-content">
                  <div className="edit-panel-title">오디오 조정</div>
                  <p className="edit-panel-desc">볼륨 조정, 음소거, 오디오 페이드 인/아웃 효과를 적용합니다.</p>
                  {!videoInfo?.has_audio && (
                    <div className="edit-no-audio-warning">이 영상에는 오디오 트랙이 없습니다.</div>
                  )}
                  <div className="edit-audio-mute">
                    <label className="edit-toggle-label">
                      <input type="checkbox" checked={audioMute} onChange={(e) => setAudioMute(e.target.checked)} />
                      <span>음소거 (오디오 트랙 완전 제거)</span>
                    </label>
                  </div>
                  {!audioMute && (
                    <>
                      {renderSlider('볼륨', volume, setVolume, 0, 3.0, 0.1, 'x')}
                      {renderSlider('페이드 인', audioFadeIn, setAudioFadeIn, 0, 5, 0.5, 's')}
                      {renderSlider('페이드 아웃', audioFadeOut, setAudioFadeOut, 0, 5, 0.5, 's')}
                    </>
                  )}
                  <button className="studio-btn primary edit-apply-btn"
                    disabled={editing || !selectedClip || (!audioMute && volume === 1 && audioFadeIn === 0 && audioFadeOut === 0)}
                    onClick={handleAudio}>
                    {editing ? '처리 중...' : audioMute ? '음소거 적용' : '오디오 적용'}
                  </button>
                </div>
              )}

              {editTab === 'effects' && (
                <div className="edit-panel-content">
                  <div className="edit-panel-title">특수 효과</div>
                  <p className="edit-panel-desc">페이드, 역재생, 부메랑 등 다양한 특수 효과를 적용합니다.</p>
                  <div className="edit-effect-group">
                    <div className="edit-effect-title">페이드 인/아웃</div>
                    <div className="edit-effect-desc">영상 시작과 끝에 부드러운 전환 효과를 추가합니다.</div>
                    {renderSlider('페이드 인', fadeIn, setFadeIn, 0, 3, 0.5, 's')}
                    {renderSlider('페이드 아웃', fadeOut, setFadeOut, 0, 3, 0.5, 's')}
                    <button className="studio-btn primary" disabled={editing || !selectedClip || (fadeIn === 0 && fadeOut === 0)}
                      onClick={handleFade} style={{ marginTop: 8 }}>
                      {editing ? '처리 중...' : '페이드 적용'}
                    </button>
                  </div>
                  <div className="edit-effect-group">
                    <div className="edit-effect-title">역재생</div>
                    <div className="edit-effect-desc">영상을 거꾸로 재생합니다.</div>
                    <button className="studio-btn primary" disabled={editing || !selectedClip} onClick={handleReverse}>
                      {editing ? '처리 중...' : '역재생 적용'}
                    </button>
                  </div>
                  <div className="edit-effect-group">
                    <div className="edit-effect-title">부메랑</div>
                    <div className="edit-effect-desc">영상을 정방향 재생 후 역방향으로 반복합니다. (인스타그램 부메랑 효과)</div>
                    <button className="studio-btn primary" disabled={editing || !selectedClip} onClick={handleBoomerang}>
                      {editing ? '처리 중...' : '부메랑 적용'}
                    </button>
                  </div>
                </div>
              )}

              {editTab === 'concat' && (
                <div className="edit-panel-content">
                  <div className="edit-panel-title">클립 결합</div>
                  <p className="edit-panel-desc">여러 클립을 하나로 합칩니다. 전환 효과를 선택할 수 있습니다.</p>
                  {generatedClips.length < 2 ? (
                    <div className="edit-concat-warning">2개 이상의 클립이 필요합니다. 현재 {generatedClips.length}개입니다.</div>
                  ) : (
                    <>
                      <div className="edit-concat-list">
                        {generatedClips.map((clip, i) => (
                          <div key={clip} className="edit-concat-item">
                            <span className="edit-concat-num">{i + 1}</span>
                            <span className="edit-concat-name">{clip}</span>
                          </div>
                        ))}
                      </div>
                      <div className="studio-field" style={{ marginTop: 12 }}>
                        <label className="studio-label">전환 효과</label>
                        <select className="studio-select" value={concatTransition} onChange={(e) => setConcatTransition(e.target.value)}>
                          <option value="none">없음 (직접 연결)</option>
                          <option value="crossfade">크로스페이드</option>
                        </select>
                      </div>
                      <button className="studio-btn primary edit-apply-btn" disabled={editing} onClick={handleConcat}>
                        {editing ? '처리 중...' : `${generatedClips.length}개 클립 결합`}
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>

            {editStatus && <div className="studio-status" style={{ padding: '8px 4px' }}>{editStatus}</div>}

            <div style={{ marginTop: 16, display: 'flex', gap: 10 }}>
              <button className="studio-btn secondary" onClick={() => setStep('faceswap')}>&larr; 딥페이크로</button>
              <button className="studio-btn primary" disabled={!selectedClip} onClick={() => setStep('publish')}>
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
                    <video src={`/media/videos/${encodeURIComponent(selectedClip)}`} controls playsInline />
                  </div>
                  <div style={{ marginTop: 8, fontSize: 14, color: 'var(--muted)' }}>
                    선택된 클립: <strong style={{ color: '#fff' }}>{selectedClip}</strong>
                  </div>
                  {editHistory.length > 0 && (
                    <div className="edit-publish-history">
                      <div style={{ fontSize: 13, color: 'var(--muted)', marginBottom: 6 }}>적용된 편집:</div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                        {editHistory.map((h, i) => (<span key={i} className="edit-history-chip">{h.label}</span>))}
                      </div>
                    </div>
                  )}
                  {publishResult ? (
                    <div style={{ marginTop: 20 }}>
                      <div style={{ padding: '16px 20px', background: 'rgba(34, 197, 94, 0.1)', border: '1px solid rgba(34, 197, 94, 0.3)', borderRadius: 12, marginBottom: 16 }}>
                        <div style={{ fontSize: 16, fontWeight: 800, color: '#22c55e', marginBottom: 6 }}>퍼블리시 완료!</div>
                        <div style={{ color: 'var(--muted)', fontSize: 14 }}>
                          "{publishResult}" 가 CREATIVE 카테고리에 업로드되었습니다. HLS 변환이 진행 중이며, 곧 시청할 수 있습니다.
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: 10 }}>
                        <button className="studio-btn primary" onClick={() => navigate('/browse?category=creative')}>CREATIVE 보러가기</button>
                        <button className="studio-btn secondary" onClick={() => {
                          setStep('generate'); setGeneratedClips([]); setSelectedClip(null); setPrompt('');
                          setGenStatus(''); setGenProgress(0); setEditStatus(''); setEditHistory([]); setPublishResult(null);
                        }}>새 영상 만들기</button>
                      </div>
                    </div>
                  ) : (
                    <div style={{ marginTop: 16, display: 'flex', gap: 10 }}>
                      <button className="studio-btn success" disabled={publishing} onClick={handlePublish}>
                        {publishing ? '퍼블리시 중...' : 'CREATIVE에 퍼블리시'}
                      </button>
                      <button className="studio-btn secondary" onClick={() => setStep('edit')}>&larr; 에디팅으로</button>
                    </div>
                  )}
                </>
              ) : (
                <div style={{ color: 'var(--muted2)', padding: '20px 0' }}>
                  퍼블리시할 클립이 없습니다. 먼저 영상을 생성해주세요.
                  <div style={{ marginTop: 12 }}>
                    <button className="studio-btn secondary" onClick={() => setStep('generate')}>&larr; 생성으로</button>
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
