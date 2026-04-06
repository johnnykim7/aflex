import { useState } from 'react';
import type { Asset } from '../../lib/types';

interface TimelineProps {
  assets: Asset[];
  onExport?: () => void;
}

/* Mock timeline clips for MVP */
const MOCK_CLIPS = {
  video: [
    { id: 'v1', name: 'intro.mp4', start: 0, width: 120, duration: '0:08' },
    { id: 'v2', name: 'main_scene.mp4', start: 132, width: 180, duration: '0:12' },
  ],
  audio: [
    { id: 'a1', name: 'bgm.mp3', start: 0, width: 320, duration: '0:22' },
  ],
  image: [
    { id: 'i1', name: 'overlay.png', start: 60, width: 60, duration: '0:04' },
    { id: 'i2', name: 'title_card.png', start: 260, width: 80, duration: '0:05' },
  ],
};

const RULER_MARKS = ['0:00', '0:05', '0:10', '0:15', '0:20', '0:25', '0:30'];

export default function Timeline({ assets, onExport }: TimelineProps) {
  const [playheadPos] = useState(25); // percentage
  const [zoom] = useState(60); // 0-100

  const videoAssets = assets.filter((a) => a.type === 'video');
  const imageAssets = assets.filter((a) => a.type === 'image');
  const audioAssets = assets.filter((a) => a.type === 'audio');

  return (
    <div className="timeline-editor">
      {/* Title Bar */}
      <div className="timeline-titlebar">
        <div className="timeline-titlebar-dots">
          <span className="tl-dot tl-dot--red" />
          <span className="tl-dot tl-dot--yellow" />
          <span className="tl-dot tl-dot--green" />
        </div>
        <span className="timeline-titlebar-name">Timeline Editor</span>
        <div className="timeline-titlebar-actions">
          <button className="timeline-btn timeline-btn--run">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
              <polygon points="5 3 19 12 5 21 5 3" />
            </svg>
            Run
          </button>
          <button className="timeline-btn timeline-btn--export" onClick={onExport}>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" />
              <polyline points="7 10 12 15 17 10" />
              <line x1="12" y1="15" x2="12" y2="3" />
            </svg>
            Export
          </button>
        </div>
      </div>

      {/* Body: 2-column layout */}
      <div className="timeline-body">
        {/* Left Panel */}
        <div className="timeline-left">
          {/* Preview Player */}
          <div className="timeline-preview">
            <div className="timeline-preview-play">
              <svg width="32" height="32" viewBox="0 0 24 24" fill="rgba(255,255,255,.7)">
                <polygon points="5 3 19 12 5 21 5 3" />
              </svg>
            </div>
            <div className="timeline-preview-timecode">00:00:00</div>
          </div>

          {/* Clip Library */}
          <div className="timeline-clips-section">
            <div className="timeline-clips-header">Clips</div>
            <div className="timeline-clips-list">
              {videoAssets.map((a) => (
                <div key={a.id} className="timeline-clip-item">
                  <div className="timeline-clip-thumb tc-thumb-video" />
                  <div className="timeline-clip-info">
                    <span className="timeline-clip-name">{a.filename}</span>
                    <span className="timeline-clip-dur">video</span>
                  </div>
                </div>
              ))}
              {imageAssets.map((a) => (
                <div key={a.id} className="timeline-clip-item">
                  <div className="timeline-clip-thumb tc-thumb-image" />
                  <div className="timeline-clip-info">
                    <span className="timeline-clip-name">{a.filename}</span>
                    <span className="timeline-clip-dur">image</span>
                  </div>
                </div>
              ))}
              {audioAssets.map((a) => (
                <div key={a.id} className="timeline-clip-item">
                  <div className="timeline-clip-thumb tc-thumb-audio" />
                  <div className="timeline-clip-info">
                    <span className="timeline-clip-name">{a.filename}</span>
                    <span className="timeline-clip-dur">audio</span>
                  </div>
                </div>
              ))}
              {assets.length === 0 && (
                <div className="timeline-clips-empty">No assets yet</div>
              )}
            </div>
          </div>
        </div>

        {/* Right Panel */}
        <div className="timeline-right">
          {/* Ruler */}
          <div className="timeline-ruler">
            {RULER_MARKS.map((mark, i) => (
              <span
                key={mark}
                className="timeline-ruler-mark"
                style={{ left: `${(i / (RULER_MARKS.length - 1)) * 100}%` }}
              >
                {mark}
              </span>
            ))}
            <div
              className="timeline-playhead"
              style={{ left: `${playheadPos}%` }}
            >
              <div className="timeline-playhead-head" />
            </div>
          </div>

          {/* Tracks */}
          <div className="timeline-tracks-area">
            {/* VIDEO track */}
            <div className="timeline-track">
              <div className="timeline-track-label">VIDEO</div>
              <div className="timeline-track-body">
                {MOCK_CLIPS.video.map((clip, i) => (
                  <div key={clip.id}>
                    {i > 0 && <div className="tc-gap" />}
                    <div className="tc-clip tc-video" style={{ width: clip.width }}>
                      {clip.name}
                    </div>
                  </div>
                ))}
                {videoAssets.map((a) => (
                  <div key={a.id} className="tc-clip tc-video" style={{ minWidth: 80 }}>
                    {a.filename}
                  </div>
                ))}
              </div>
            </div>

            {/* AUDIO track */}
            <div className="timeline-track">
              <div className="timeline-track-label">AUDIO</div>
              <div className="timeline-track-body">
                {MOCK_CLIPS.audio.map((clip) => (
                  <div key={clip.id} className="tc-clip tc-audio" style={{ width: clip.width }}>
                    {clip.name}
                  </div>
                ))}
                {audioAssets.map((a) => (
                  <div key={a.id} className="tc-clip tc-audio" style={{ minWidth: 80 }}>
                    {a.filename}
                  </div>
                ))}
              </div>
            </div>

            {/* IMAGE track */}
            <div className="timeline-track">
              <div className="timeline-track-label">IMAGE</div>
              <div className="timeline-track-body">
                {MOCK_CLIPS.image.map((clip, i) => (
                  <div key={clip.id}>
                    {i > 0 && <div className="tc-gap" />}
                    <div className="tc-clip tc-image" style={{ width: clip.width }}>
                      {clip.name}
                    </div>
                  </div>
                ))}
                {imageAssets.map((a) => (
                  <div key={a.id} className="tc-clip tc-image" style={{ minWidth: 80 }}>
                    {a.filename}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Toolbar */}
      <div className="timeline-toolbar">
        <div className="timeline-toolbar-left">
          <div className="timeline-tool-btn" title="Cut">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,.5)" strokeWidth="2">
              <circle cx="6" cy="6" r="3" />
              <circle cx="6" cy="18" r="3" />
              <line x1="20" y1="4" x2="8.12" y2="15.88" />
              <line x1="14.47" y1="14.48" x2="20" y2="20" />
              <line x1="8.12" y1="8.12" x2="12" y2="12" />
            </svg>
          </div>
          <div className="timeline-tool-btn" title="Delete">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,.5)" strokeWidth="2">
              <polyline points="3 6 5 6 21 6" />
              <path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2" />
            </svg>
          </div>
          <div className="timeline-tool-btn" title="Undo">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,.5)" strokeWidth="2">
              <polyline points="1 4 1 10 7 10" />
              <path d="M3.51 15a9 9 0 102.13-9.36L1 10" />
            </svg>
          </div>
        </div>
        <div className="timeline-toolbar-right">
          <span className="timeline-zoom-label">Zoom</span>
          <div className="timeline-zoom-bar">
            <div className="timeline-zoom-fill" style={{ width: `${zoom}%` }} />
          </div>
        </div>
      </div>
    </div>
  );
}
