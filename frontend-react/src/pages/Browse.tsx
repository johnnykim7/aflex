import { useEffect, useState, useCallback, useRef } from 'react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import Header from '../components/Header';
import { useVideos } from '../hooks/useVideos';
import {
  getThumbnailUrl,
  formatTime,
  getDurationText,
  formatCategoryLabel,
  readContinueWatching,
  getWatchUrl,
  FALLBACK_THUMB,
  type Video,
} from '../lib/utils';
import Hls from 'hls.js';

// ---- Video Card with hover preview ----
function VideoCard({
  video,
  onInfo,
}: {
  video: Video;
  onInfo: (v: Video) => void;
}) {
  const navigate = useNavigate();
  const wrapRef = useRef<HTMLDivElement>(null);
  const previewRef = useRef<HTMLVideoElement | null>(null);
  const hlsRef = useRef<Hls | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const durationText = getDurationText(video);

  const cleanupPreview = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }
    if (previewRef.current) {
      previewRef.current.pause();
      previewRef.current.remove();
      previewRef.current = null;
    }
    const img = wrapRef.current?.querySelector('img');
    if (img) img.style.display = '';
  }, []);

  const handleMouseEnter = useCallback(() => {
    if (previewRef.current) return;
    timerRef.current = setTimeout(() => {
      const wrap = wrapRef.current;
      if (!wrap) return;

      const vid = document.createElement('video');
      vid.muted = true;
      vid.loop = true;
      vid.autoplay = true;
      vid.playsInline = true;
      vid.preload = 'metadata';
      vid.controls = false;
      vid.setAttribute('muted', '');
      vid.setAttribute('playsinline', '');

      const img = wrap.querySelector('img');
      if (img) img.style.display = 'none';
      wrap.appendChild(vid);
      previewRef.current = vid;

      const hlsUrl = video.hls_url;
      const hls360Url = hlsUrl ? hlsUrl.replace('master.m3u8', '360p/index.m3u8') : null;

      if (hls360Url && Hls.isSupported()) {
        const hls = new Hls({ startLevel: 0 });
        hls.loadSource(hls360Url);
        hls.attachMedia(vid);
        hls.on(Hls.Events.MANIFEST_PARSED, () => vid.play().catch(() => {}));
        hls.on(Hls.Events.ERROR, (_e, data) => {
          if (data.fatal) {
            hls.destroy();
            hlsRef.current = null;
            vid.src = `/media/videos/${encodeURIComponent(video.filename)}`;
          }
        });
        hlsRef.current = hls;
      } else if (hls360Url && vid.canPlayType('application/vnd.apple.mpegurl')) {
        vid.src = hls360Url;
        vid.addEventListener('loadeddata', () => vid.play().catch(() => {}), { once: true });
      } else {
        vid.src = `/media/videos/${encodeURIComponent(video.filename)}`;
        vid.addEventListener('loadeddata', () => vid.play().catch(() => {}), { once: true });
      }
    }, 900);
  }, [video]);

  useEffect(() => {
    return cleanupPreview;
  }, [cleanupPreview]);

  return (
    <div
      className="browse-card"
      onMouseEnter={handleMouseEnter}
      onMouseLeave={cleanupPreview}
      onClick={() => navigate(getWatchUrl(video))}
      style={{ cursor: 'pointer' }}
    >
      <div className="browse-thumb-wrap" ref={wrapRef}>
        <img
          src={getThumbnailUrl(video)}
          alt={video.filename}
          onError={(e) => { (e.target as HTMLImageElement).src = FALLBACK_THUMB; }}
        />
        {durationText && <span className="duration-badge">{durationText}</span>}
        <div className="browse-card-overlay">
          <div className="overlay-actions">
            <button
              className="overlay-btn play"
              onClick={(e) => {
                e.stopPropagation();
                navigate(getWatchUrl(video));
              }}
            >
              &#9654; Play
            </button>
            <button
              className="overlay-btn info"
              onClick={(e) => {
                e.stopPropagation();
                onInfo(video);
              }}
            >
              &#8505; Info
            </button>
          </div>
        </div>
      </div>
      <div className="browse-card-body">
        <div className="browse-card-name">{video.filename}</div>
        <div className="browse-card-meta">
          Video #{video.id}
          {durationText ? ` \u00B7 ${durationText}` : ''}
        </div>
      </div>
    </div>
  );
}

// ---- Detail Modal ----
function DetailModal({
  video,
  onClose,
}: {
  video: Video | null;
  onClose: () => void;
}) {
  const navigate = useNavigate();

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [onClose]);

  if (!video) return null;

  const categoryLabel = formatCategoryLabel(String(video.category || '').toLowerCase());
  const durationText = getDurationText(video);

  return (
    <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="detail-modal">
        <div className="detail-grid">
          <div className="detail-visual">
            <img
              src={getThumbnailUrl(video)}
              alt={video.filename}
              onError={(e) => { (e.target as HTMLImageElement).src = FALLBACK_THUMB; }}
            />
            <div className="detail-fade" />
          </div>
          <div className="detail-panel">
            <div className="detail-top">
              <div className="detail-title">{video.filename}</div>
              <button className="detail-close" onClick={onClose}>&times;</button>
            </div>
            <div className="detail-meta">
              <span className="detail-chip">{categoryLabel}</span>
              <span className="detail-chip">Video #{video.id}</span>
              {durationText && <span className="detail-chip">{durationText}</span>}
            </div>
            <div className="detail-desc">
              {video.filename} 콘텐츠 정보입니다. {categoryLabel} 카테고리에 포함되어 있으며
              {durationText ? ` 러닝타임은 ${durationText}입니다.` : ''} 지금 재생하거나 같은 카테고리의 다른 콘텐츠를 둘러볼 수 있습니다.
            </div>
            <div className="detail-actions">
              <button className="detail-btn primary" onClick={() => navigate(getWatchUrl(video))}>
                &#9654; Play
              </button>
              <button
                className="detail-btn secondary"
                onClick={() => navigate(`/browse?category=${video.category || ''}`)}
              >
                Browse Category
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ---- Continue Watching (Browse version) ----
function BrowseContinueWatching({ videos }: { videos: Video[] }) {
  const progressItems = readContinueWatching();
  const byFilename = new Map(videos.map((v) => [v.filename, v]));
  const visible = progressItems
    .map((item) => ({ ...item, video: byFilename.get(item.filename) }))
    .filter((item) => item.video)
    .slice(0, 3);

  if (!visible.length) return null;

  return (
    <section className="browse-section" style={{ marginBottom: 18 }}>
      <div className="browse-section-header">
        <div className="browse-section-title">Continue Watching</div>
        <div className="browse-section-meta">{visible.length} / 3</div>
      </div>
      <div className="browse-continue-grid">
        {visible.map((item) => {
          const t = Number(item.progress.t) || 0;
          const d = Number(item.progress.d) || 0;
          const ratio = d > 0 ? Math.min(100, Math.max(0, (t / d) * 100)) : 0;
          const durationText = getDurationText(item.video!);
          return (
            <Link key={item.filename} to={getWatchUrl(item.video!)} className="browse-continue-card">
              <div className="browse-continue-thumb-wrap">
                <img
                  className="browse-continue-thumb"
                  src={getThumbnailUrl(item.video!)}
                  alt={item.video!.filename}
                  onError={(e) => { (e.target as HTMLImageElement).src = FALLBACK_THUMB; }}
                />
                {durationText && <span className="duration-badge">{durationText}</span>}
              </div>
              <div className="browse-continue-body">
                <div className="browse-continue-name">{item.video!.filename}</div>
                <div className="progress-bar">
                  <div className="progress-fill" style={{ width: `${ratio}%` }} />
                </div>
                <div className="browse-continue-info">
                  <span>{formatTime(item.progress.t)}</span>
                  <span>{item.progress.d && item.progress.d > 0 ? formatTime(item.progress.d) : ''}</span>
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

// ---- Main Browse Page ----
export default function Browse() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const category = (searchParams.get('category') || '').toLowerCase();
  const label = formatCategoryLabel(category);
  const { videos, refresh } = useVideos();
  const [detailVideo, setDetailVideo] = useState<Video | null>(null);

  const filtered = category
    ? videos.filter((v) => String(v.category || '').toLowerCase() === category)
    : videos;

  useEffect(() => {
    document.title = category ? `AFLIX Browse \u00B7 ${label}` : 'AFLIX Browse';
  }, [category, label]);

  const heroVideo = filtered[0] || null;
  const heroThumb = heroVideo ? getThumbnailUrl(heroVideo) : FALLBACK_THUMB;
  const heroDuration = heroVideo ? getDurationText(heroVideo) : '';

  return (
    <div className="browse-body">
      <Header />
      <div className="browse-container">
        <div className="browse-category-indicator">CURRENT CATEGORY &middot; {label}</div>

        {heroVideo && (
          <section
            className="browse-hero"
            onClick={() => navigate(getWatchUrl(heroVideo))}
          >
            <img className="browse-hero-img" src={heroThumb} alt={heroVideo.filename} />
            <div className="browse-hero-fade" />
            <div className="browse-hero-body">
              <h1 className="browse-hero-title">{heroVideo.filename}</h1>
              <div className="browse-hero-meta">
                {label} &middot; Video #{heroVideo.id}
                {heroDuration ? ` \u00B7 ${heroDuration}` : ''}
              </div>
              <div className="browse-hero-actions">
                <button
                  className="browse-play-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    navigate(getWatchUrl(heroVideo));
                  }}
                >
                  &#9654; Play
                </button>
                <div className="browse-hero-hint">재생 페이지로 이동</div>
              </div>
            </div>
          </section>
        )}

        <BrowseContinueWatching videos={filtered} />

        <section className="browse-section">
          <div className="browse-section-header">
            <div className="browse-section-title">영상 목록</div>
            <button className="browse-refresh-btn" onClick={refresh}>
              Refresh
            </button>
            <div className="browse-section-meta">
              {category ? `${label} \u00B7 ` : ''}
              {filtered.length}개
            </div>
          </div>
          {filtered.length === 0 ? (
            <div className="browse-empty">{label} 카테고리 영상이 없습니다.</div>
          ) : (
            <div className="browse-grid">
              {filtered.map((video) => (
                <VideoCard key={video.id} video={video} onInfo={setDetailVideo} />
              ))}
            </div>
          )}
        </section>
      </div>

      {detailVideo && <DetailModal video={detailVideo} onClose={() => setDetailVideo(null)} />}
    </div>
  );
}
