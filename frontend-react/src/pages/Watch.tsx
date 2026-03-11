import { useEffect, useRef, useState, useCallback } from 'react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import { useVideos } from '../hooks/useVideos';
import { useProgress } from '../hooks/useProgress';
import {
  getThumbnailUrl,
  getDurationText,
  getWatchUrl,
  FALLBACK_THUMB,
  type Video,
} from '../lib/utils';
import Hls from 'hls.js';

export default function Watch() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const file = searchParams.get('file') || '';
  const requestedCategory = (searchParams.get('category') || '').toLowerCase();
  const startTime = Number(searchParams.get('t')) || 0;

  const { videos } = useVideos();
  const { loadProgress, saveProgress, clearProgress, shouldResume, formatTime } = useProgress();
  const playerRef = useRef<HTMLVideoElement>(null);
  const hlsRef = useRef<Hls | null>(null);
  const lastSavedRef = useRef(0);

  const [title, setTitle] = useState('로딩 중...');
  const [sub, setSub] = useState('');
  const [toast, setToast] = useState('');
  const [resumeInfo, setResumeInfo] = useState<{ t: number; d: number | null } | null>(null);
  const [controlsEnabled, setControlsEnabled] = useState(false);
  const [qualityLevels, setQualityLevels] = useState<{ height: number }[]>([]);
  const [showQuality, setShowQuality] = useState(false);
  const [relatedVideos, setRelatedVideos] = useState<Video[]>([]);
  const [nextVideo, setNextVideo] = useState<Video | null>(null);
  const [nextCountdown, setNextCountdown] = useState(0);
  const nextTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const nextIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((prev) => (prev === msg ? '' : prev)), 2000);
  }, []);

  const hideNextOverlay = useCallback(() => {
    if (nextTimerRef.current) clearTimeout(nextTimerRef.current);
    if (nextIntervalRef.current) clearInterval(nextIntervalRef.current);
    nextTimerRef.current = null;
    nextIntervalRef.current = null;
    setNextVideo(null);
    setNextCountdown(0);
  }, []);

  // Find related and next video
  useEffect(() => {
    if (!file || !videos.length) return;
    const current = videos.find((v) => v.filename === file);
    if (!current) return;

    const cat = String(current.category || requestedCategory || '').toLowerCase();
    if (!cat) return;

    const sameCategory = videos.filter(
      (v) => String(v.category || '').toLowerCase() === cat && v.filename !== file,
    );
    setRelatedVideos(sameCategory.slice(0, 4));
  }, [file, videos, requestedCategory]);

  // Attach player source
  useEffect(() => {
    if (!file) {
      setTitle('영상이 선택되지 않았습니다.');
      setSub('목록 페이지에서 영상을 선택해주세요.');
      setControlsEnabled(false);
      return;
    }

    const player = playerRef.current;
    if (!player) return;

    setTitle(file);
    setSub(`재생 파일: ${file}`);
    setControlsEnabled(true);

    document.title = `AFLIX Watch - ${file}`;

    const base = file.replace(/\.[^./\\]+$/, '');
    player.poster = `/media/thumbs/${encodeURIComponent(base)}.jpg`;

    const directSrc = `/media/videos/${encodeURIComponent(file)}`;
    const video = videos.find((v) => v.filename === file);
    const hlsUrl = video?.hls_url || null;

    // Cleanup previous HLS
    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }

    if (hlsUrl && Hls.isSupported()) {
      const hls = new Hls({ startLevel: -1 });
      hls.loadSource(hlsUrl);
      hls.attachMedia(player);
      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        if (hls.levels && hls.levels.length >= 2) {
          setQualityLevels(hls.levels.map((l) => ({ height: l.height || 0 })));
          setShowQuality(true);
        }
      });
      hls.on(Hls.Events.ERROR, (_e, data) => {
        if (data.fatal) {
          hls.destroy();
          hlsRef.current = null;
          player.src = directSrc;
        }
      });
      hlsRef.current = hls;
    } else if (hlsUrl && player.canPlayType('application/vnd.apple.mpegurl')) {
      player.src = hlsUrl;
    } else {
      player.src = directSrc;
    }

    // Resume logic
    const p = loadProgress(file);
    if (shouldResume(p)) {
      setResumeInfo({ t: p!.t, d: p!.d });
    }

    const handleLoadedMetadata = () => {
      const pp = loadProgress(file);
      if (shouldResume(pp) && Number.isFinite(pp!.t) && pp!.t > 0) {
        player.currentTime = pp!.t;
        showToast(`자동 이어보기: ${formatTime(pp!.t)}`);
      } else if (startTime > 0) {
        player.currentTime = startTime;
      }
      saveProgress(file, player.currentTime, player.duration);
    };

    const handleTimeUpdate = () => {
      const now = Date.now();
      if (now - lastSavedRef.current < 1500) return;
      lastSavedRef.current = now;
      saveProgress(file, player.currentTime, player.duration);
    };

    const handlePause = () => saveProgress(file, player.currentTime, player.duration);
    const handleSeeking = () => saveProgress(file, player.currentTime, player.duration);

    const handleEnded = () => {
      clearProgress(file);
      // Show next video overlay
      const current = videos.find((v) => v.filename === file);
      if (!current) return;
      const cat = String(current.category || requestedCategory || '').toLowerCase();
      const sameCategory = videos.filter((v) => String(v.category || '').toLowerCase() === cat);
      const idx = sameCategory.findIndex((v) => v.filename === file);
      if (idx < 0 || idx + 1 >= sameCategory.length) return;
      const next = sameCategory[idx + 1];
      setNextVideo(next);
      let remain = 3;
      setNextCountdown(remain);
      nextTimerRef.current = setTimeout(() => {
        navigate(getWatchUrl(next));
      }, remain * 1000);
      nextIntervalRef.current = setInterval(() => {
        remain -= 1;
        setNextCountdown(remain);
        if (remain <= 0 && nextIntervalRef.current) {
          clearInterval(nextIntervalRef.current);
          nextIntervalRef.current = null;
        }
      }, 1000);
    };

    const handleBeforeUnload = () => saveProgress(file, player.currentTime, player.duration);

    player.addEventListener('loadedmetadata', handleLoadedMetadata, { once: true });
    player.addEventListener('timeupdate', handleTimeUpdate);
    player.addEventListener('pause', handlePause);
    player.addEventListener('seeking', handleSeeking);
    player.addEventListener('ended', handleEnded);
    player.addEventListener('play', hideNextOverlay);
    window.addEventListener('beforeunload', handleBeforeUnload);

    // Poster fallback
    const probe = new Image();
    probe.onerror = () => { player.poster = '/media/thumbs/default.jpg'; };
    probe.src = player.poster;

    player.onerror = () => {
      setTitle('영상 로드 실패');
      setSub(`파일을 찾을 수 없습니다: ${file}`);
      setControlsEnabled(false);
    };

    return () => {
      player.removeEventListener('timeupdate', handleTimeUpdate);
      player.removeEventListener('pause', handlePause);
      player.removeEventListener('seeking', handleSeeking);
      player.removeEventListener('ended', handleEnded);
      player.removeEventListener('play', hideNextOverlay);
      window.removeEventListener('beforeunload', handleBeforeUnload);
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
      hideNextOverlay();
    };
  }, [file, videos]);

  // Keyboard shortcuts
  useEffect(() => {
    const handler = async (e: KeyboardEvent) => {
      if (!file || !controlsEnabled) return;
      const el = e.target as HTMLElement;
      const tag = (el?.tagName || '').toLowerCase();
      if (el?.isContentEditable || tag === 'input' || tag === 'textarea' || tag === 'select') return;
      if (e.altKey || e.ctrlKey || e.metaKey) return;

      const player = playerRef.current;
      if (!player) return;

      if (e.key === ' ' || e.key === 'Spacebar') {
        e.preventDefault();
        player.paused ? await player.play().catch(() => {}) : player.pause();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        player.currentTime = Math.max(0, player.currentTime - 10);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        const dur = Number.isFinite(player.duration) ? player.duration : player.currentTime + 10;
        player.currentTime = Math.min(dur, player.currentTime + 10);
      } else if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        document.fullscreenElement
          ? await document.exitFullscreen()
          : await player.requestFullscreen?.().catch(() => showToast('전체화면 전환 실패'));
      } else if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        player.muted = !player.muted;
        showToast(player.muted ? '음소거' : '음소거 해제');
      }
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [file, controlsEnabled, showToast]);

  const handleQualityChange = (val: number) => {
    if (hlsRef.current) hlsRef.current.currentLevel = val;
  };

  return (
    <div className="watch-body">
      <div className="watch-container">
        <div className="watch-topbar">
          <div className="watch-brand">
            <Link to="/" className="watch-brand-link">
              AFLIX <span className="watch-pill">watch</span>
            </Link>
          </div>
          <Link className="watch-btn" to="/browse">&larr; 목록/업로드</Link>
        </div>

        <div className="watch-card">
          <div className="watch-meta">
            <div className="watch-title">{title}</div>
            <div className="watch-sub">{sub}</div>
          </div>

          <div className="watch-player-wrap">
            <video ref={playerRef} controls playsInline poster="/media/thumbs/default.jpg" />
          </div>

          <div className="watch-actions">
            <button disabled={!controlsEnabled} onClick={() => {
              if (playerRef.current) playerRef.current.currentTime = Math.max(0, playerRef.current.currentTime - 10);
            }}>&#10226; 10초</button>
            <button disabled={!controlsEnabled} onClick={() => {
              const p = playerRef.current;
              if (!p) return;
              const dur = Number.isFinite(p.duration) ? p.duration : p.currentTime + 10;
              p.currentTime = Math.min(dur, p.currentTime + 10);
            }}>10초 &#10227;</button>
            <button disabled={!controlsEnabled} onClick={async () => {
              try {
                await navigator.clipboard.writeText(window.location.href);
                showToast('링크 복사 완료');
              } catch {
                showToast('복사 실패');
              }
            }}>링크 복사</button>
          </div>

          {showQuality && (
            <div className="watch-quality-wrap show">
              <span className="watch-quality-label">화질:</span>
              <select
                className="watch-quality-select"
                defaultValue="-1"
                onChange={(e) => handleQualityChange(parseInt(e.target.value, 10))}
              >
                <option value="-1">자동</option>
                {qualityLevels.map((l, i) => (
                  <option key={i} value={i}>{l.height || '?'}p</option>
                ))}
              </select>
            </div>
          )}

          {resumeInfo && (
            <div className="watch-toast" style={{ display: 'block', marginTop: 10 }}>
              <span>
                자동 이어보기: {formatTime(resumeInfo.t)}
                {resumeInfo.d && Number.isFinite(resumeInfo.d) && resumeInfo.d > 0
                  ? ` / ${formatTime(resumeInfo.d)}`
                  : ''}
              </span>
              <button
                className="mini-btn"
                style={{ marginLeft: 10 }}
                onClick={() => {
                  const p = playerRef.current;
                  if (p) {
                    p.currentTime = 0;
                    clearProgress(file);
                    saveProgress(file, 0, p.duration);
                    setResumeInfo(null);
                    showToast('처음부터 재생합니다');
                    hideNextOverlay();
                  }
                }}
              >
                처음부터
              </button>
            </div>
          )}

          <div className="watch-toast" aria-live="polite">{toast}</div>

          {nextVideo && (
            <div className="next-overlay">
              <div className="next-title">다음 영상</div>
              <div className="next-name">{nextVideo.filename}</div>
              <div className="next-actions">
                <button className="mini-btn" onClick={() => navigate(getWatchUrl(nextVideo))}>
                  지금 재생
                </button>
                <button className="mini-btn" onClick={() => {
                  hideNextOverlay();
                  showToast('다음 영상 자동재생 취소');
                }}>
                  취소
                </button>
                <span className="next-count">
                  {nextCountdown > 0 ? `${nextCountdown}초 후 자동 재생` : '지금 이동 중...'}
                </span>
              </div>
            </div>
          )}

          <div className="watch-hint">
            TIP: Space 재생/일시정지 &middot; &larr;/&rarr; 10초 이동 &middot; F 전체화면 &middot; M 음소거
          </div>
        </div>

        {relatedVideos.length > 0 && (
          <section className="related-section">
            <div className="related-head">
              <div className="related-title">More Like This</div>
              <div className="related-meta">{relatedVideos.length}개 추천</div>
            </div>
            <div className="related-grid">
              {relatedVideos.map((v) => {
                const dt = getDurationText(v);
                return (
                  <Link key={v.id} to={getWatchUrl(v)} className="related-card">
                    <div className="related-thumb-wrap">
                      <img
                        className="related-thumb"
                        src={getThumbnailUrl(v)}
                        alt={v.filename}
                        onError={(e) => { (e.target as HTMLImageElement).src = FALLBACK_THUMB; }}
                      />
                      {dt && <span className="related-duration">{dt}</span>}
                    </div>
                    <div className="related-body">
                      <div className="related-name">{v.filename}</div>
                      <div className="related-sub">{String(v.category || '').toUpperCase()}</div>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
