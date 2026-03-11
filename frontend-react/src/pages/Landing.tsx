import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Header from '../components/Header';
import { useVideos } from '../hooks/useVideos';
import {
  getThumbnailUrl,
  formatTime,
  readContinueWatching,
  getWatchUrl,
  FALLBACK_THUMB,
  type Video,
} from '../lib/utils';

const BLANK_THUMB = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==';

function ThumbImage({ video, className }: { video: Video | null; className: string }) {
  const [state, setState] = useState<'skeleton' | 'loaded' | 'empty'>('skeleton');

  useEffect(() => {
    if (!video) {
      setState('empty');
      return;
    }
    const img = new Image();
    img.onload = () => setState('loaded');
    img.onerror = () => setState('loaded');
    img.src = getThumbnailUrl(video);
  }, [video]);

  if (!video) {
    return <img className={`${className} empty`} src={BLANK_THUMB} alt="No thumbnail" />;
  }

  return (
    <img
      className={`${className} ${state}`}
      src={state === 'skeleton' ? BLANK_THUMB : getThumbnailUrl(video)}
      alt={video.filename}
      onError={(e) => {
        (e.target as HTMLImageElement).src = FALLBACK_THUMB;
      }}
    />
  );
}

function ContinueWatchingSection({ videos }: { videos: Video[] }) {
  const progressItems = readContinueWatching();
  const byFilename = new Map(videos.map((v) => [v.filename, v]));
  const visible = progressItems
    .map((item) => ({ ...item, video: byFilename.get(item.filename) }))
    .filter((item) => item.video)
    .slice(0, 3);

  if (!visible.length) return null;

  return (
    <section className="landing-section" style={{ marginBottom: 8 }}>
      <div className="landing-section-header">
        <div className="landing-section-title">CONTINUE WATCHING</div>
        <div className="landing-section-meta">{visible.length} / 3</div>
      </div>
      <div className="landing-continue-grid">
        {visible.map((item) => {
          const t = Number(item.progress.t) || 0;
          const d = Number(item.progress.d) || 0;
          const ratio = d > 0 ? Math.min(100, Math.max(0, (t / d) * 100)) : 0;
          return (
            <Link key={item.filename} to={getWatchUrl(item.video!)} className="landing-continue-card">
              <div className="continue-thumb-wrap">
                <img
                  className="continue-thumb"
                  src={getThumbnailUrl(item.video!)}
                  alt={item.video!.filename}
                  onError={(e) => { (e.target as HTMLImageElement).src = FALLBACK_THUMB; }}
                />
              </div>
              <div className="continue-body">
                <div className="continue-name">{item.video!.filename}</div>
                <div className="continue-bar">
                  <div className="continue-fill" style={{ width: `${ratio}%` }} />
                </div>
                <div className="continue-info">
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

const CATEGORIES = [
  { key: 'originals', label: 'ORIGINALS' },
  { key: 'awards', label: 'AWARDS' },
  { key: 'creative', label: 'CREATIVE' },
];

export default function Landing() {
  const { videos } = useVideos();

  useEffect(() => {
    document.title = 'AFLIX';
  }, []);

  const grouped: Record<string, Video[]> = { originals: [], awards: [], creative: [] };
  for (const v of videos) {
    const cat = String(v.category || '').toLowerCase();
    if (grouped[cat]) grouped[cat].push(v);
  }

  return (
    <div className="landing-body">
      <Header />

      <section className="landing-hero">
        <h1>CHOOSE YOUR UNIVERSE</h1>
      </section>

      <ContinueWatchingSection videos={videos} />

      <section className="landing-cards">
        {CATEGORIES.map((cat) => {
          const catVideos = grouped[cat.key] || [];
          return (
            <Link key={cat.key} to={`/browse?category=${cat.key}`} className="landing-card">
              <h2>| {cat.label}</h2>
              <ThumbImage video={catVideos[0] || null} className="landing-thumb" />
              <div className="landing-thumb-row">
                <ThumbImage video={catVideos[1] || null} className="landing-thumb small" />
                <ThumbImage video={catVideos[2] || null} className="landing-thumb small" />
              </div>
            </Link>
          );
        })}
      </section>
    </div>
  );
}
