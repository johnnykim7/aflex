// shared.js — Common utilities used across landing, browse, and watch pages.

const FALLBACK_THUMB = "/media/thumbs/default.jpg";
const LS_PREFIX = "aflix:progress:";

function escapeHtml(str) {
  const d = document.createElement("div");
  d.textContent = str;
  return d.innerHTML;
}

function getThumbnailUrl(video) {
  if (video && video.thumbnail) return video.thumbnail;
  if (video && video.filename) {
    const base = String(video.filename).replace(/\.[^.]+$/, "");
    if (base) return `/media/thumbs/${encodeURIComponent(base)}.jpg`;
  }
  return FALLBACK_THUMB;
}

function formatTime(seconds) {
  const total = Math.max(0, Math.floor(Number(seconds) || 0));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  return `${m}:${String(s).padStart(2, "0")}`;
}

function getDurationText(video) {
  return formatTime(video?.duration);
}

function shouldShowContinue(progress) {
  if (!progress) return false;
  const t = Number(progress.t) || 0;
  const d = Number(progress.d) || 0;
  if (t < 5) return false;
  if (d > 0 && (t / d) >= 0.95) return false;
  return true;
}

function readContinueWatching() {
  const items = [];
  for (let i = 0; i < localStorage.length; i += 1) {
    const key = localStorage.key(i);
    if (!key || !key.startsWith(LS_PREFIX)) continue;
    try {
      const raw = localStorage.getItem(key);
      const progress = raw ? JSON.parse(raw) : null;
      if (!shouldShowContinue(progress)) continue;
      items.push({
        filename: key.slice(LS_PREFIX.length),
        progress,
        updated: Number(progress.updated) || 0,
      });
    } catch (_) {}
  }
  items.sort((a, b) => b.updated - a.updated);
  return items;
}
