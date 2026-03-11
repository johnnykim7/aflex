// shared utilities — direct port of frontend/shared.js

export const FALLBACK_THUMB = '/media/thumbs/default.jpg';
export const LS_PREFIX = 'aflix:progress:';

export interface Video {
  id: number;
  filename: string;
  category: string;
  duration: number | null;
  created_at: string;
  url: string;
  thumbnail: string | null;
  hls_url: string | null;
}

export interface Progress {
  t: number;
  d: number | null;
  updated: number;
}

export function escapeHtml(str: string): string {
  const d = document.createElement('div');
  d.textContent = str;
  return d.innerHTML;
}

export function getThumbnailUrl(video: Video | null | undefined): string {
  if (video?.thumbnail) return video.thumbnail;
  if (video?.filename) {
    const base = String(video.filename).replace(/\.[^.]+$/, '');
    if (base) return `/media/thumbs/${encodeURIComponent(base)}.jpg`;
  }
  return FALLBACK_THUMB;
}

export function formatTime(seconds: number | null | undefined): string {
  const total = Math.max(0, Math.floor(Number(seconds) || 0));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function getDurationText(video: Video | null | undefined): string {
  return formatTime(video?.duration);
}

export function shouldShowContinue(progress: Progress | null): boolean {
  if (!progress) return false;
  const t = Number(progress.t) || 0;
  const d = Number(progress.d) || 0;
  if (t < 5) return false;
  if (d > 0 && t / d >= 0.95) return false;
  return true;
}

export interface ContinueItem {
  filename: string;
  progress: Progress;
  updated: number;
}

export function readContinueWatching(): ContinueItem[] {
  const items: ContinueItem[] = [];
  for (let i = 0; i < localStorage.length; i += 1) {
    const key = localStorage.key(i);
    if (!key || !key.startsWith(LS_PREFIX)) continue;
    try {
      const raw = localStorage.getItem(key);
      const progress: Progress | null = raw ? JSON.parse(raw) : null;
      if (!shouldShowContinue(progress)) continue;
      items.push({
        filename: key.slice(LS_PREFIX.length),
        progress: progress!,
        updated: Number(progress!.updated) || 0,
      });
    } catch {
      // ignore
    }
  }
  items.sort((a, b) => b.updated - a.updated);
  return items;
}

export function formatCategoryLabel(category: string): string {
  const map: Record<string, string> = {
    originals: 'ORIGINALS',
    awards: 'AWARDS',
    creative: 'CREATIVE',
  };
  return map[category] || 'ALL';
}

export function getWatchUrl(video: Video, startTime?: number): string {
  let url = `/watch?file=${encodeURIComponent(video.filename)}`;
  if (video.category) url += `&category=${encodeURIComponent(video.category)}`;
  if (startTime && startTime > 0) url += `&t=${Math.floor(startTime)}`;
  return url;
}
