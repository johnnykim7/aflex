import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useVideos } from '../hooks/useVideos';
import {
  getThumbnailUrl,
  FALLBACK_THUMB,
  type Video,
} from '../lib/utils';

/* ── Template Carousel ── */
function TemplateCarousel({ videos }: { videos: Video[] }) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);

  const checkScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 10);
    setCanScrollRight(el.scrollLeft < el.scrollWidth - el.clientWidth - 10);
  };

  const scroll = (dir: number) => {
    scrollRef.current?.scrollBy({ left: dir * 340, behavior: 'smooth' });
  };

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.addEventListener('scroll', checkScroll, { passive: true });
    checkScroll();
    return () => el.removeEventListener('scroll', checkScroll);
  }, [videos]);

  const CAROUSEL_PLACEHOLDERS = [
    { title: 'Cinematic Reel', cat: 'Originals', img: 'https://picsum.photos/id/1015/520/390' },
    { title: 'AI Short Film', cat: 'Creative', img: 'https://picsum.photos/id/1016/520/390' },
    { title: 'Award Winner', cat: 'Awards', img: 'https://picsum.photos/id/1018/520/390' },
    { title: 'Abstract Art', cat: 'Creative', img: 'https://picsum.photos/id/1019/520/390' },
    { title: 'Documentary', cat: 'Originals', img: 'https://picsum.photos/id/1020/520/390' },
    { title: 'Neon Dreams', cat: 'Creative', img: 'https://picsum.photos/id/1021/520/390' },
    { title: 'Ocean Deep', cat: 'Awards', img: 'https://picsum.photos/id/1022/520/390' },
    { title: 'Motion Study', cat: 'Creative', img: 'https://picsum.photos/id/1024/520/390' },
  ];

  type CardItem = { type: 'video'; video: Video } | { type: 'placeholder'; title: string; cat: string; img: string };
  const cards: CardItem[] = videos.map((v) => ({ type: 'video' as const, video: v }));
  for (let i = cards.length; i < 8; i++) {
    const ph = CAROUSEL_PLACEHOLDERS[i % CAROUSEL_PLACEHOLDERS.length];
    cards.push({ type: 'placeholder', ...ph });
  }

  return (
    <section className="land-carousel-section">
      <div className="land-carousel-wrap">
        {canScrollLeft && (
          <button className="land-carousel-arrow land-carousel-arrow--left" onClick={() => scroll(-1)}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M15 18l-6-6 6-6"/></svg>
          </button>
        )}
        <div className="land-carousel" ref={scrollRef}>
          {cards.map((card, i) => {
            if (card.type === 'placeholder') {
              return (
                <Link key={`ph-${i}`} to="/studio" className="land-carousel-card">
                  <div className="land-carousel-thumb">
                    <img src={card.img} alt={card.title} />
                    <div className="land-carousel-overlay">
                      <span className="land-carousel-title-overlay">{card.title}</span>
                      <span className="land-carousel-cat-overlay">{card.cat}</span>
                    </div>
                  </div>
                  <div className="land-carousel-info">
                    <div className="land-carousel-name">{card.title}</div>
                    <div className="land-carousel-meta">{card.cat}</div>
                  </div>
                </Link>
              );
            }
            const v = card.video;
            const displayName = v.filename.replace(/\.[^/.]+$/, '');
            return (
              <Link key={v.id} to={`/browse?category=${v.category}`} className="land-carousel-card">
                <div className="land-carousel-thumb">
                  <img
                    src={getThumbnailUrl(v)}
                    alt={v.filename}
                    onError={(e) => { (e.target as HTMLImageElement).src = FALLBACK_THUMB; }}
                  />
                  <div className="land-carousel-overlay">
                    <span className="land-carousel-title-overlay">{displayName}</span>
                    <span className="land-carousel-cat-overlay">{v.category}</span>
                  </div>
                </div>
                <div className="land-carousel-info">
                  <div className="land-carousel-name">{displayName}</div>
                  <div className="land-carousel-meta">{v.category}</div>
                </div>
              </Link>
            );
          })}
        </div>
        {canScrollRight && (
          <button className="land-carousel-arrow land-carousel-arrow--right" onClick={() => scroll(1)}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M9 18l6-6-6-6"/></svg>
          </button>
        )}
      </div>
    </section>
  );
}

/* ── Placeholder Data ── */
const PLACEHOLDER_ITEMS = [
  { title: 'Cinematic Sunset', cat: 'originals', img: 'https://picsum.photos/id/1036/600/400' },
  { title: 'AI Portrait', cat: 'creative', img: 'https://picsum.photos/id/1027/400/600' },
  { title: 'Urban Night', cat: 'awards', img: 'https://picsum.photos/id/1031/800/400' },
  { title: 'Nature Flow', cat: 'originals', img: 'https://picsum.photos/id/1039/400/400' },
  { title: 'Abstract Motion', cat: 'creative', img: 'https://picsum.photos/id/1043/400/600' },
  { title: 'Neon City', cat: 'awards', img: 'https://picsum.photos/id/1044/400/400' },
  { title: 'Golden Hour', cat: 'originals', img: 'https://picsum.photos/id/1047/800/400' },
  { title: 'Deep Ocean', cat: 'creative', img: 'https://picsum.photos/id/1049/400/400' },
  { title: 'Vintage Film', cat: 'awards', img: 'https://picsum.photos/id/1050/400/400' },
  { title: 'Minimal Space', cat: 'originals', img: 'https://picsum.photos/id/1051/400/400' },
  { title: 'Cherry Blossom', cat: 'creative', img: 'https://picsum.photos/id/1053/400/600' },
  { title: 'Text to Video', cat: 'cta', img: '' },
];

/* ── Masonry Gallery ── */
function MasonryGallery({ videos }: { videos: Video[] }) {
  const sizes = ['tall', 'wide', 'normal', 'normal', 'tall', 'normal', 'wide', 'normal', 'normal', 'normal', 'tall', 'normal'];

  // Use real videos if available, fill rest with placeholders
  const items = PLACEHOLDER_ITEMS.map((ph, i) => {
    const video = videos[i];
    return { ...ph, video, size: sizes[i % sizes.length] };
  });

  return (
    <section className="land-gallery-section">
      <div className="land-gallery-grid">
        {items.map((item, i) => {
          if (item.cat === 'cta') {
            return (
              <Link key={`cta-${i}`} to="/studio" className={`land-gallery-item land-gallery-item--${item.size}`} style={{ background: 'linear-gradient(135deg, var(--accent), #ff6b6b)' }}>
                <div className="land-gallery-cta-inner">
                  <span className="land-gallery-cta-title">Text to Video</span>
                  <span className="land-gallery-cta-btn">Create</span>
                </div>
              </Link>
            );
          }
          return (
            <Link
              key={`g-${i}`}
              to={item.video ? `/browse?category=${item.video.category}` : '/studio'}
              className={`land-gallery-item land-gallery-item--${item.size}`}
            >
              {item.video ? (
                <img
                  src={getThumbnailUrl(item.video)}
                  alt={item.video.filename}
                  onError={(e) => { (e.target as HTMLImageElement).src = FALLBACK_THUMB; }}
                />
              ) : (
                <img
                  src={item.img}
                  alt={item.title}
                  onError={(e) => { (e.target as HTMLImageElement).src = FALLBACK_THUMB; }}
                />
              )}
              <div className="land-gallery-hover">
                <span className="land-gallery-badge">{(item.video?.category || item.cat).toUpperCase()}</span>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

/* ── Feature Showcase Cards ── */
const SHOWCASES = [
  {
    icon: '🎬',
    title: 'AI Video Generation',
    desc: 'Text-to-video with multiple AI engines. 5s or 10s clips in any ratio.',
  },
  {
    icon: '✂️',
    title: '9 Editing Tools',
    desc: 'Trim, speed, filters, color grading, text overlay, transform, audio, effects, and concat.',
  },
  {
    icon: '🎨',
    title: '14 Filter Presets',
    desc: 'Cinematic, noir, vintage, sepia, warm, cool, dreamy, high-contrast, and more.',
  },
  {
    icon: '📡',
    title: 'HLS Streaming',
    desc: 'Adaptive 360p/720p streaming with auto-generated thumbnails.',
  },
];

/* ── Main Landing ── */
export default function Landing() {
  const { videos } = useVideos();

  useEffect(() => {
    document.title = 'AFLIX — AI-Powered Video Platform';
  }, []);

  return (
    <div className="land-root">
      {/* Nav */}
      <nav className="land-nav">
        <div className="land-nav-inner">
          <Link to="/" className="land-nav-logo">
            <svg viewBox="0 0 28 28" fill="none" className="land-logo-svg">
              <rect width="28" height="28" rx="6" fill="#ff1f1f"/>
              <path d="M8 20l6-14 6 14" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
              <circle cx="14" cy="9" r="2" fill="#fff"/>
            </svg>
            <span>AFLIX</span>
          </Link>
          <div className="land-nav-links">
            <Link to="/browse">Browse</Link>
            <Link to="/browse?category=originals">Originals</Link>
            <Link to="/browse?category=creative">Creative</Link>
            <Link to="/studio">AI Studio</Link>
          </div>
          <div className="land-nav-right">
            <Link to="/upload" className="land-nav-link-btn">Upload</Link>
            <Link to="/studio" className="land-nav-cta">Open Studio</Link>
          </div>
        </div>
      </nav>

      {/* Template Carousel */}
      <TemplateCarousel videos={videos} />

      {/* Hero Visual */}
      <section className="land-hero">
        <div className="land-hero-bg" />
        <div className="land-hero-content">
          {/* Mockup panels */}
          <div className="land-hero-mockup">
            <div className="land-hero-panel land-hero-panel--left">
              <div className="land-panel-header">
                <span className="land-panel-dot" />
                <span className="land-panel-dot" />
                <span className="land-panel-dot" />
              </div>
              <div className="land-panel-body">
                <div className="land-panel-line" style={{ width: '80%' }} />
                <div className="land-panel-line" style={{ width: '60%' }} />
                <div className="land-panel-line" style={{ width: '90%' }} />
                <div className="land-panel-line" style={{ width: '45%' }} />
                <div className="land-panel-btn">Generate Video</div>
              </div>
            </div>

            <div className="land-hero-panel land-hero-panel--center">
              <div className="land-panel-header">
                <span className="land-panel-title-text">AI Studio</span>
              </div>
              <div className="land-panel-preview">
                {videos[0] && (
                  <img
                    src={getThumbnailUrl(videos[0])}
                    alt="preview"
                    onError={(e) => { (e.target as HTMLImageElement).src = FALLBACK_THUMB; }}
                  />
                )}
                {!videos[0] && <div className="land-panel-preview-empty">Your creation here</div>}
                <div className="land-panel-play">▶</div>
              </div>
            </div>

            <div className="land-hero-panel land-hero-panel--right">
              <div className="land-panel-header">
                <span className="land-panel-title-text">Properties</span>
              </div>
              <div className="land-panel-body">
                <div className="land-panel-prop"><span>Duration</span><span>10s</span></div>
                <div className="land-panel-prop"><span>Ratio</span><span>16:9</span></div>
                <div className="land-panel-prop"><span>Engine</span><span>Runway</span></div>
                <div className="land-panel-prop"><span>Quality</span><span>720p</span></div>
              </div>
            </div>
          </div>

          {/* Tagline */}
          <h1 className="land-hero-tagline">
            GENERATE IT. EDIT IT. PUBLISH IT!
          </h1>
          <p className="land-hero-sub">
            Every prompt is a starting point. Every edit is your creative choice.
          </p>
          <div className="land-hero-cta-row">
            <Link to="/dashboard" className="land-btn-primary land-btn-lg">
              <span>Start Creating</span>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>
            </Link>
          </div>
        </div>
      </section>

      {/* Masonry Gallery */}
      <MasonryGallery videos={videos} />

      {/* Section Heading */}
      <section className="land-heading-section">
        <h2 className="land-heading">ALL-IN-ONE AI VIDEO PLATFORM</h2>
        <p className="land-heading-sub">All integrated. All optimized. One workflow.</p>
      </section>

      {/* Showcase */}
      <section className="land-showcase-section">
        <div className="land-showcase-grid">
          {SHOWCASES.map((s) => (
            <div key={s.title} className="land-showcase-card">
              <span className="land-showcase-icon">{s.icon}</span>
              <h3>{s.title}</h3>
              <p>{s.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="land-bottom-cta">
        <h2 className="land-heading">READY TO CREATE?</h2>
        <p className="land-heading-sub">Jump into AI Studio and bring your vision to life.</p>
        <Link to="/studio" className="land-btn-primary land-btn-lg">
          <span>Open AI Studio</span>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>
        </Link>
      </section>

      {/* Footer */}
      <footer className="land-footer">
        <div className="land-footer-inner">
          <span className="land-footer-logo">AFLIX</span>
          <div className="land-footer-links">
            <Link to="/browse">Browse</Link>
            <Link to="/studio">Studio</Link>
            <Link to="/upload">Upload</Link>
          </div>
          <span className="land-footer-copy">AI-Powered Video Platform</span>
        </div>
      </footer>
    </div>
  );
}
